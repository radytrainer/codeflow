// Deploys CodeFlow to one AWS server. See DEPLOY.md.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

const HELP = `node scripts/aws.mjs <command> [--region ap-southeast-1] [--stack codeflow]
  up [--size t3.medium]        create or update the server (this costs money)
  release [--domain a.b.com]   send this version to the server and start it
  admin <email>                make a registered account administrator
  backup                       save the database now
  restore <file.dump>          put a backup back
  status                       show what is running
  pack <file.tgz>              only write the release file, without AWS`;
/** Only these are sent. .env, the local database and test files never leave this computer. */
const FILES = ["Dockerfile", ".dockerignore", "docker-compose.yml", "package.json", "package-lock.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs", "deploy", "prisma", "public", "scripts", "src"];
const { values: opt, positionals: [command, value] } = parseArgs({ allowPositionals: true, options: { region: { type: "string", default: process.env.AWS_REGION || "ap-southeast-1" }, stack: { type: "string", default: "codeflow" }, domain: { type: "string", default: "" }, size: { type: "string" } } });
const stop = (text) => { console.error(text); process.exit(1); };
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

function run(program, args, { show = false, allowFail = false } = {}) {
  const r = spawnSync(program, args, { encoding: "utf8", stdio: show ? "inherit" : "pipe", maxBuffer: 1e8 });
  if (r.error?.code === "ENOENT") stop(`"${program}" is not installed. See DEPLOY.md.`);
  if (r.status !== 0 && !allowFail) stop(show ? `${program} failed.` : r.stderr || r.stdout);
  return r;
}
const aws = (...args) => { const out = run("aws", [...args, "--region", opt.region, "--output", "json"]).stdout.trim(); return out ? JSON.parse(out) : null; };
function outputs() {
  const r = run("aws", ["cloudformation", "describe-stacks", "--stack-name", opt.stack, "--region", opt.region, "--output", "json"], { allowFail: true });
  if (r.status !== 0) { if (/does not exist/.test(r.stderr)) return null; stop(r.stderr); }
  return Object.fromEntries((JSON.parse(r.stdout).Stacks[0].Outputs ?? []).map((o) => [o.OutputKey, o.OutputValue]));
}
const server = () => { const o = outputs(); if (!o?.ServerId) stop(`There is no server named "${opt.stack}" in ${opt.region}. Run "node scripts/aws.mjs up" first.`); return o; };

function pack(file) {
  // Git Bash has another tar that reads "C:" as a computer name.
  const tar = process.platform === "win32" ? path.join(process.env.SystemRoot, "System32", "tar.exe") : "tar";
  run(tar, ["-czf", file, "--exclude", "public/monaco", "--exclude", "public/pyodide", ...FILES]);
}
/** Runs commands on the server through Systems Manager and shows the result. */
async function remote(id, commands) {
  for (let i = 0; ; i++) {
    if (aws("ssm", "describe-instance-information", "--filters", `Key=InstanceIds,Values=${id}`).InstanceInformationList[0]?.PingStatus === "Online") break;
    if (i > 40) stop("The server does not answer. Look at it in the EC2 console.");
    if (!i) console.log("Waiting for the server..."); await sleep(10);
  }
  const dir = mkdtempSync(path.join(tmpdir(), "codeflow-")), file = path.join(dir, "command.json");
  writeFileSync(file, JSON.stringify({ InstanceIds: [id], DocumentName: "AWS-RunShellScript", TimeoutSeconds: 600, Parameters: { commands: ["set -e", ...commands], executionTimeout: ["3600"] } }));
  const sent = aws("ssm", "send-command", "--cli-input-json", `file://${file}`).Command.CommandId;
  rmSync(dir, { recursive: true });
  for (let i = 0; ; i++) {
    await sleep(5);
    const r = run("aws", ["ssm", "get-command-invocation", "--command-id", sent, "--instance-id", id, "--region", opt.region, "--output", "json"], { allowFail: true });
    if (r.status !== 0) { if (/InvocationDoesNotExist/.test(r.stderr)) continue; stop(r.stderr); }
    const x = JSON.parse(r.stdout);
    if (["Pending", "InProgress", "Delayed"].includes(x.Status)) { if (i % 12 === 11) console.log(`Still working (${Math.round((i * 5) / 60)} min)...`); continue; }
    console.log(x.StandardOutputContent.trim());
    if (x.Status !== "Success") stop(`${x.StandardErrorContent.trim()}\nFailed on the server: ${x.Status}`);
    return;
  }
}
const manage = (args) => remote(server().ServerId, [`bash /opt/codeflow/current/deploy/aws/server.sh ${args}`]);

if (command === "up") {
  const who = aws("sts", "get-caller-identity"), exists = outputs();
  console.log(`Account ${who.Account}, region ${opt.region}, stack ${opt.stack}`);
  const set = opt.size ? [`InstanceType=${opt.size}`] : [];
  // Only for a new server. Another image later would replace the server.
  if (!exists) set.push(`ImageId=${aws("ssm", "get-parameter", "--name", "/aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id").Parameter.Value}`);
  run("aws", ["cloudformation", "deploy", "--stack-name", opt.stack, "--template-file", "deploy/aws/template.yaml", "--capabilities", "CAPABILITY_IAM", "--no-fail-on-empty-changeset", "--region", opt.region, ...(set.length ? ["--parameter-overrides", ...set] : [])], { show: true });
  console.log(`The server address is ${server().Address}. Point the DNS A record of your domain there, then run: node scripts/aws.mjs release --domain your-domain`);
} else if (command === "release") {
  if (opt.domain && !/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(opt.domain)) stop("Write the domain without https://, for example learn.example.com");
  const o = server(), dir = mkdtempSync(path.join(tmpdir(), "codeflow-")), name = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  try { pack(path.join(dir, "release.tgz")); run("aws", ["s3", "cp", path.join(dir, "release.tgz"), `s3://${o.BucketName}/releases/${name}.tgz`, "--region", opt.region, "--only-show-errors"]); } finally { rmSync(dir, { recursive: true }); }
  console.log("Sent. The server is building it now. The first time takes several minutes.");
  const to = `/opt/codeflow/releases/${name}`;
  await remote(o.ServerId, [
    "cloud-init status --wait > /dev/null || true", "test -e /opt/codeflow/ready || { tail -30 /var/log/cloud-init-output.log; echo 'The server was not set up correctly.'; exit 1; }",
    `mkdir -p ${to}`, `/snap/bin/aws s3 cp --only-show-errors s3://${o.BucketName}/releases/${name}.tgz /tmp/release.tgz`, `tar -xzf /tmp/release.tgz -C ${to} --no-same-owner`, "rm /tmp/release.tgz", `bash ${to}/deploy/aws/server.sh release ${opt.domain}`,
  ]);
} else if (command === "admin") {
  if (!/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(value ?? "")) stop("Give the email address of a registered account.");
  await manage(`admin ${value}`);
} else if (command === "restore") {
  if (!/^codeflow-[\d-]+\.dump$/.test(value ?? "")) stop("Give the name of a backup, for example codeflow-20261230-191700.dump");
  await manage(`restore ${value}`);
} else if (command === "backup" || command === "status") await manage(command);
else if (command === "pack" && value) pack(value);
else stop(HELP);
