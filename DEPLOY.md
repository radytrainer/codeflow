# Deploy CodeFlow on AWS, step by step

At the end, CodeFlow runs at your own address, such as `https://learn.example.com`, with HTTPS and a backup every night.

**You type the commands on your computer.** They create one server on AWS and install the app there. You do not need Docker on your computer.

> **First time? Do a trial before students use it.** The commands were checked without an AWS account, but have not run on a real AWS server yet.

## Before you start

| You need | Notes |
| --- | --- |
| An AWS account with a payment card | [Create one](https://aws.amazon.com/) |
| A domain name | From any domain seller. For a trial you can skip it, see step 6. |
| Node.js 20.9 or newer | Check with `node --version` |
| This project folder | Run every command inside it |
| About an hour | Most of it is waiting |

**Cost:** the server is about 39 US dollars a month in Singapore (December 2026, from a price comparison site). The disk, the public address, backups and traffic are extra. You pay until you remove everything (last section). Check the [AWS Pricing Calculator](https://calculator.aws/) for your own case.

## Step 1: Make your AWS account safe

1. Sign in at [console.aws.amazon.com](https://console.aws.amazon.com/).
2. Turn on two-step login (MFA): your name at the top right > **Security credentials**.
3. Search for **Budgets** and create a monthly budget with an email alert, for example 60 US dollars. An alert only warns you. It does not stop the cost.
4. Search for **IAM** and create a user for yourself with the policy `AdministratorAccess` and access to the console. Turn on MFA for it too. From now on, sign in with this user.

Never put AWS keys or passwords in the project folder.

## Step 2: Install the AWS tool

On Windows, open PowerShell:

```
winget install Amazon.AWSCLI
```

On Mac or Linux, follow the [AWS instructions](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html).

**Close the terminal and open a new one.** Then check:

```
aws --version
```

You should see `aws-cli/2.32` or a higher number.

## Step 3: Sign in

```
aws login --region ap-southeast-1
```

Your browser opens. Sign in with the user from step 1. Then check:

```
aws sts get-caller-identity
```

You should see your account number. If a later command says that the login has expired, run `aws login` again.

## Step 4: Create the server

Go to the project folder and run:

```
node scripts/aws.mjs up
```

**This starts the cost.** It takes a few minutes. At the end you see:

```
The server address is 13.250.xx.xx.
```

Write this address down.

The server is in Singapore. To use another region, add `--region` and its name to **every** command in this guide.

## Step 5: Connect your domain

1. Sign in where you bought the domain and open its **DNS** settings.
2. Add a record:

   | Type | Name | Value |
   | --- | --- | --- |
   | `A` | `learn` | the address from step 4 |

   This makes `learn.example.com`, if your domain is `example.com`.
3. Wait some minutes, then check:

   ```
   nslookup learn.example.com
   ```

**Do not continue until you see the address from step 4.** Otherwise the HTTPS certificate fails.

## Step 6: Install CodeFlow

Use your own domain, without `https://`:

```
node scripts/aws.mjs release --domain learn.example.com
```

The server builds the app, creates the database and the course, and gets the certificate. This takes several minutes the first time. Leave the terminal open. At the end you see:

```
Running at https://learn.example.com
```

Open that address in your browser. If the browser shows a certificate warning, wait two minutes and reload.

**Trial without a domain:** skip step 5 and leave out `--domain`. You get an address that ends in `sslip.io`, a free public service. Its certificate sometimes fails, because many people share that name. Do not use it with students.

## Step 7: Become the administrator

1. Open `https://learn.example.com/register` and create your account.
2. Run this with the same email address:

   ```
   node scripts/aws.mjs admin you@example.com
   ```
3. Reload the page. You now see the administrator menu.

Teachers register in the same way. Then give them the Teacher role under **Users and roles**.

## Step 8: Check that everything works

- [ ] The address starts with `https://` and shows no warning
- [ ] `node scripts/aws.mjs status` shows `postgres`, `app` and `caddy` as running. `migrate` shows "Exited (0)", which is correct.
- [ ] A test student can pass one flowchart mission and one Python mission
- [ ] The language button changes between Khmer and English
- [ ] `node scripts/aws.mjs backup` says "Backup saved"

**CodeFlow is ready.**

## Everyday tasks

| I want to | Command |
| --- | --- |
| Publish my changes | `node scripts/aws.mjs release` |
| See if it is running | `node scripts/aws.mjs status` |
| Make a backup now | `node scripts/aws.mjs backup` |
| Put a backup back | `node scripts/aws.mjs restore codeflow-20261230-191700.dump` |
| Use a bigger server | `node scripts/aws.mjs up --size t3.large` |

- **Publishing** makes a backup first, and the site is away for a short time while it restarts. If the build fails, the old version keeps running.
- **Backups** are also made every night at 02:17 Cambodia time and kept for 30 days. To see their names, open **S3** in the AWS console, then the bucket that starts with `codeflow`, then `backups`.
- **Putting a backup back** replaces the current data. It saves the current data as a new backup first. Try it once during your trial.

## Working on the server

You need this only for the tasks below. In the AWS console, open **EC2 > Instances**, select `codeflow`, then **Connect > Session Manager > Connect**. Type `sudo -i` first.

**A student forgot the password.** The app does not send email. After the student uses "Forgot your password?", find the link with the command below. Make sure that the student really asked, then send the link. It works for one hour.

```
docker logs codeflow-app-1 2>&1 | grep "Password reset link" | tail -5
```

**Turn on the AI tutor or Firebase login.** Open the settings with `nano /opt/codeflow/.env` and add the lines explained in [docs/deployment.md](docs/deployment.md). Do not change `POSTGRES_PASSWORD`. Then publish again from your computer.

**Go back to an older version.** The last three are kept. List them, then start one:

```
ls /opt/codeflow/releases
bash /opt/codeflow/releases/NAME/deploy/aws/server.sh release
```

## When something goes wrong

| What you see | What to do |
| --- | --- |
| `"aws" is not installed` | Do step 2 again and open a new terminal. |
| `ExpiredToken`, or a message about credentials | Run `aws login --region ap-southeast-1`. |
| `AccessDenied` or `not authorized` | Your AWS user needs `AdministratorAccess` (step 1). |
| `There is no server named "codeflow"` | Do step 4, or add the same `--region` that you used there. |
| `The server does not answer` | Wait five minutes and try again. Then restart it under **EC2 > Instances**. |
| Certificate warning, or the site does not open | Check the domain (step 5). Then, on the server: `docker logs --tail 30 codeflow-caddy-1` |
| `The build failed` | The reason is above that line. The full text is on the server in `/opt/codeflow/build.log`. |
| `The app did not become healthy` | Read the text above that line. Then, on the server: `docker logs --tail 50 codeflow-app-1` |

## Remove everything and stop the cost

**This deletes all student work.**

1. Run `node scripts/aws.mjs backup`, then download the newest file from the bucket's `backups` folder in S3.
2. **EC2 > Instances** > `codeflow` > **Actions > Instance settings > Change termination protection**: turn it off.
3. **CloudFormation** > `codeflow` > **Delete**. Wait until it is gone.
4. The disk and the bucket are kept to protect your data, and they still cost money. When you are sure, delete the disk under **EC2 > Volumes** and the bucket under **S3**.

## What was installed

One server (`t3.medium`, Ubuntu 24.04) runs three programs: CodeFlow, its PostgreSQL database, and Caddy, which provides HTTPS. Only web traffic can reach it, and there is no SSH port. A private S3 bucket keeps releases and backups. The passwords are created on the server and stay there. Your own `.env` file is never sent.

To use another company's server instead of AWS, see [docs/deployment.md](docs/deployment.md).
