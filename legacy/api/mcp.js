import { mcpHandler } from "../lib/mcp.mjs";
import { remoteRegistry } from "../lib/registry.mjs";

const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const mirror = production && /^[-a-z0-9.]+$/i.test(production) ? `https://${production}/` : undefined;

export default mcpHandler(remoteRegistry(undefined, mirror));
