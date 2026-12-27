// The built site on this machine, with its server functions: npm run build, then npm run serve.
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import handler from "serve-handler";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), port = Number(process.env.PORT ?? 4311);
// With both Cloudflare keys in .env.local, pictures come from the real thing; without, from Playwright's Chromium.
const keys = join(root, ".env.local");
if (existsSync(keys)) process.loadEnvFile(keys);
const cloudflare = Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_BROWSER_TOKEN);
if (!cloudflare) process.env.OUTCRAFT_BROWSER ??= (await import("@playwright/test")).chromium.executablePath();
const [capture, mcp] = (await Promise.all([import("../api/capture.js"), import("../api/mcp.js")])).map(m => m.default);

createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/api/capture") return capture(req, res);
  if (path === "/mcp" || path === "/api/mcp") return mcp(req, res);
  return handler(req, res, { public: join(root, "dist"), cleanUrls: true });
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}, pictures by ${cloudflare ? "Cloudflare" : "Chromium on this machine"}`));
