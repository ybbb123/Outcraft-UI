#!/usr/bin/env node
// stdio entry for `npx outcraft-ui-mcp` (also installed as the legacy `ybc-ui-mcp` alias).
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createMcpServer } from "../lib/mcp.mjs";

const server = createMcpServer();
await server.connect(new StdioServerTransport());
