import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, sep, extname } from "node:path";
import { createLoader } from "../lib/registry.mjs";
import { mcpHandler } from "../lib/mcp.mjs";

const root = fileURLToPath(new URL("../dist", import.meta.url));
const load = createLoader(async name => JSON.parse(await readFile(resolve(root, "data", name), "utf8")));
const port = Number(process.env.PORT ?? 4173);
const host = "127.0.0.1";
const mcp = mcpHandler(load, { origins: [`http://${host}:${port}`, `http://localhost:${port}`] });
const types = { ".js":"text/javascript", ".svg":"image/svg+xml", ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png", ".ico": "image/vnd.microsoft.icon", ".woff2": "font/woff2", ".gif": "image/gif" };

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, `http://${host}`);
    if (pathname === "/mcp" || pathname === "/api/mcp") return await mcp(req, res);
    const path = resolve(root, `.${decodeURIComponent(pathname.endsWith("/") ? pathname + "index.html" : pathname)}`);
    if (!path.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    const payload = await readFile(path);
    res.writeHead(200, { ...(pathname.startsWith("/demos/") ? {"Access-Control-Allow-Origin":"*"} : {}), "content-type": types[extname(path)] ?? "application/octet-stream" }).end(payload);
  } catch (error) {
    if (!res.headersSent) res.writeHead(error.code === "ENOENT" ? 404 : 500);
    res.end(error.code === "ENOENT" ? "Not found" : "Unable to serve request");
  }
}).listen(port, host, () => console.log(`Catalogue http://${host}:${port}/ • MCP http://${host}:${port}/mcp`));
