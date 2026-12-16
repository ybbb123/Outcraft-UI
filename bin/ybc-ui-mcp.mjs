#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createMcpServer } from "../lib/mcp.mjs";
import { remoteRegistry } from "../lib/registry.mjs";

const server = createMcpServer(remoteRegistry());
await server.connect(new StdioServerTransport());
