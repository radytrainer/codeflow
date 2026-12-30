// Self-hosts Pyodide and Monaco so classrooms do not depend on a public CDN.
import { cpSync, existsSync, mkdirSync } from "node:fs";
const copies = [
  ["node_modules/monaco-editor/min/vs", "public/monaco/vs"],
  ...["pyodide.js", "pyodide.asm.js", "pyodide.asm.mjs", "pyodide.asm.wasm", "pyodide.mjs", "python_stdlib.zip", "pyodide-lock.json"].map(
    (f) => [`node_modules/pyodide/${f}`, `public/pyodide/${f}`],
  ),
];
mkdirSync("public/pyodide", { recursive: true });
for (const [from, to] of copies) if (existsSync(from)) cpSync(from, to, { recursive: true });
console.log("Copied Monaco and Pyodide into public/");
