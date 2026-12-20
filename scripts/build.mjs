// Full production build: registry + llms.txt from the Originals, then the static site, then dist/ for Vercel.
import { execFileSync } from "node:child_process";
import { cp, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: "inherit" });

run(process.execPath, ["scripts/registry.mjs"]);
run("npm", ["run", "build", "-w", "@outcraft/web"]);
await rm(join(root, "dist"), { recursive: true, force: true });
await cp(join(root, "apps/web/out"), join(root, "dist"), { recursive: true });
console.log("dist/ ready");
