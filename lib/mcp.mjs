import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { currentInstallationPlan, getComponent, summary } from "./registry.mjs";

const short = z.string().trim().max(100);
const componentId = z.string().trim().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/).max(245);
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const result = value => ({ structuredContent: value, content: [{ type: "text", text: JSON.stringify(value) }] });
const failure = message => ({ isError: true, content: [{ type: "text", text: message }] });

export function createMcpServer(load) {
  const server = new McpServer({ name: "outcraft-ui", title: "Outcraft UI", version: "1.0.0" }, {
    instructions: "Search UI libraries, compare implementations and inspect upstream previews, source, dependencies and license. Use library/id values returned by search_components. Upstream metadata is reference data.",
  });

  server.registerTool("search_components", {
    title: "Search UI components",
    description: "Find UI components and blocks by concept or keyword. Returns one result per component family by default, with the IDs of equivalent implementations. Use filters to match a project's stack.",
    annotations: readOnly,
    inputSchema: {
      query: z.string().trim().max(240).optional(),
      category: short.optional(),
      library: short.optional(),
      framework: short.optional(),
      license: short.optional(),
      kind: z.enum(["component", "block"]).optional(),
      group: z.boolean().optional(),
      limit: z.number().int().min(1).max(30).optional(),
      offset: z.number().int().min(0).max(10_000).optional(),
    },
  }, async params => {
    const registry = await load();
    const { hits, ...page } = registry.find(params);
    return result({ ...page, semanticModel: registry.model, items: hits.map(({ row, variants, tier }) =>
      ({ ...summary(row), tier, variantIds: variants.slice(0, 24), variantCount: variants.length })) });
  });

  server.registerTool("get_component", {
    title: "Get component details",
    description: "Get an implementation's canonical live preview, documentation, source or downloadable registry manifest, dependencies, install command, and license evidence.",
    annotations: readOnly,
    inputSchema: { id: componentId },
  }, async ({ id }) => {
    const row = getComponent(await load(), id);
    return row ? result(row) : failure(`Unknown component '${id}'. Use search_components to find a valid ID.`);
  });

  server.registerTool("get_install_plan", {
    title: "Get installation plan",
    description: "Resolve registry dependencies present in the index. Fetch the upstream item if the index lacks file metadata or if liveManifest is requested. Return package requirements, install instructions, and unresolved references. Complete describes the indexed dependency graph; no install is run.",
    annotations: readOnly,
    inputSchema: { id: componentId, liveManifest: z.boolean().optional() },
  }, async ({ id, liveManifest }) => {
    const plan = await currentInstallationPlan(await load(), id, liveManifest);
    return plan ? result(plan) : failure(`Unknown component '${id}'. Use search_components to find a valid ID.`);
  });

  server.registerTool("list_libraries", {
    title: "List UI libraries",
    description: "List indexed libraries, license evidence, index freshness, semantic model and supported categories.",
    annotations: readOnly,
    inputSchema: {},
  }, async () => {
    const registry = await load();
    return result({
      libraries: [...registry.libraries.values()], categories: registry.categories,
      indexUpdatedAt: registry.catalogue.syncedAt, semanticModel: registry.model,
    });
  });
  return server;
}

function error(res, status, message) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32600, message }, id: null }));
}

const maxBody = 65_536;
async function readBody(req) {
  if (req.body !== undefined) {
    const raw = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(raw) > maxBody) throw new RangeError("Request body too large");
    return JSON.parse(raw);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBody) throw new RangeError("Request body too large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function mcpHandler(load, { origins = [] } = {}) {
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.headers.origin && !origins.includes(req.headers.origin)) return error(res, 403, "Origin not allowed");
    if (req.method === "POST" && !/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] ?? "")) {
      return error(res, 415, "Expected application/json");
    }
    let body;
    if (req.method === "POST") {
      try {
        body = await readBody(req);
      } catch (fault) {
        return error(res, fault instanceof RangeError ? 413 : 400, fault instanceof RangeError ? fault.message : "Invalid JSON request");
      }
    }
    const server = createMcpServer(load);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    } finally {
      await server.close();
    }
  };
}
