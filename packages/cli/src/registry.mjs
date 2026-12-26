// Reads the Outcraft registry over HTTP(S) or from a local folder, and resolves
// an install set: the requested items plus everything they require, in an order
// where requirements come first. Pictures and sound are fetched separately, and
// only accepted when their size and hash are the ones the registry promised.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Everyday names for Kit items, so "dropdown" finds select. */
export const SYNONYMS = {
  dropdown: "select", "drop-down": "select", picker: "select",
  "command-palette": "command", cmdk: "command", palette: "command",
  modal: "dialog", drawer: "sheet", "bottom-sheet": "sheet",
  toggle: "switch", notification: "toast", snackbar: "toast",
  autocomplete: "combobox", "context": "context-menu", "dropdown-menu": "menu",
  tag: "badge", chip: "badge", collapsible: "accordion", "radio-group": "radio",
  "chat-input": "prompt-input", composer: "prompt-input", chat: "message-thread",
};
export const canonical = name => SYNONYMS[String(name).toLowerCase()] ?? name;

export const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const BIGGEST = 50 * 1024 * 1024;

export const DEFAULT_REGISTRY = "https://outcraft-ui.vercel.app/r";

export function createRegistry(base = DEFAULT_REGISTRY, cwd = process.cwd()) {
  const remote = /^https?:\/\//.test(base);
  const local = remote ? null : base.startsWith("file:") ? fileURLToPath(base) : isAbsolute(base) ? base : resolve(cwd, base);
  const cache = new Map();

  async function json(name) {
    if (!/^[a-z0-9][a-z0-9.-]*$/.test(name)) throw new Error(`"${name}" is not a valid item name.`);
    if (cache.has(name)) return cache.get(name);
    const load = (async () => {
      if (local) {
        try { return JSON.parse(await readFile(join(local, `${name}.json`), "utf8")); }
        catch (error) { if (error?.code === "ENOENT") return null; throw error; }
      }
      const url = `${base.replace(/\/$/, "")}/${name}.json`;
      const response = await fetch(url, { headers: { accept: "application/json", "user-agent": "outcraft-cli" } });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`The registry answered ${response.status} for ${url}.`);
      return response.json();
    })();
    cache.set(name, load);
    return load;
  }

  /** One picture's bytes, checked. `asset.url` is relative to the registry folder. */
  async function bytes(asset) {
    if (!/^[0-9a-f]{64}$/.test(asset.sha256 ?? "") || !(asset.bytes > 0 && asset.bytes <= BIGGEST)) throw new Error(`The registry describes ${asset.path} badly, so it was not downloaded.`);
    let data;
    if (local) data = await readFile(resolve(local, asset.url));
    else {
      const root = new URL(`${base.replace(/\/$/, "")}/`), url = new URL(asset.url, root);
      if (url.origin !== root.origin) throw new Error(`${asset.path} points at another site (${url.origin}), so it was not downloaded.`);
      for (let attempt = 1; !data; attempt++) {
        try {
          const response = await fetch(url, { headers: { "user-agent": "outcraft-cli" }, signal: AbortSignal.timeout(120_000) });
          if (!response.ok) throw Object.assign(new Error(`the registry answered ${response.status}`), { final: response.status < 500 });
          data = Buffer.from(await response.arrayBuffer());
        } catch (error) {
          if (attempt < 3 && !error.final) continue;
          throw new Error(`Couldn’t download ${asset.path}: ${error.name === "TimeoutError" ? "it took too long" : error.cause?.code ?? error.message}. Nothing was written; run the command again.`);
        }
      }
    }
    if (data.length !== asset.bytes || sha256(data) !== asset.sha256) throw new Error(`${asset.path} arrived damaged or out of date. Nothing was written; run the command again in a few minutes.`);
    return data;
  }

  return {
    base: local ?? base,
    bytes,
    index: async () => {
      const index = await json("index");
      if (!index) throw new Error(`No index.json at ${local ?? base}. Is --registry right?`);
      return index;
    },
    item: json,
    /** Items to install for `names`, requirements first, each once. */
    async resolve(names) {
      const order = [], seen = new Set(), visiting = new Set();
      const visit = async (name, from) => {
        if (seen.has(name)) return;
        if (visiting.has(name)) throw new Error(`Circular requirement: ${[...visiting, name].join(" → ")}`);
        visiting.add(name);
        const item = await json(name);
        if (!Array.isArray(item?.files)) throw new Error(from ? `${from} requires "${name}", which the registry does not have.` : await unknown(name));
        for (const dep of item.requires ?? []) await visit(dep, name);
        visiting.delete(name);
        seen.add(name);
        order.push(item);
      };
      for (const name of names) await visit(canonical(name));
      return order;
    },
  };

  async function unknown(name) {
    const index = await json("index").catch(() => null);
    const names = index?.items?.filter(i => ["section", "original", "kit"].includes(i.kind)).map(i => i.name) ?? [];
    const near = names.map(n => [n, distance(n, name)]).filter(([, d]) => d <= Math.max(2, name.length / 3)).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([n]) => n);
    return `There is no "${name}" in the registry.${near.length ? ` Did you mean ${near.join(", ")}?` : ""} Run \`npx outcraft list\` to see everything.`;
  }
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}
