import { createSearch } from "./lib/search.mjs";

const byId = id => document.getElementById(id);
const searchInput = byId("query");
const cards = byId("cards");
const panel = byId("panel");
const panelContent = byId("panel-content");
const filters = ["library", "framework", "license", "kind"];
const mcpUrl = "https://ybc-ui-components.vercel.app/mcp";
const filterLabels = { library: "All libraries", framework: "All frameworks", license: "All licenses", kind: "All types" };

let registry;
let category = "";
let pageOffset = 0;
let activeId = "";
let timer;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function outbound(value, label, style = "text") {
  const url = safeUrl(value);
  if (!url) return null;
  const link = element("a", style, label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function append(parent, ...nodes) {
  parent.append(...nodes.filter(Boolean));
}

function sample(row) {
  const tile = element("div", "tile");
  tile.dataset.tone = String([...row.library].reduce((sum, char) => sum + char.charCodeAt(0), row.category.length) % 5);
  tile.setAttribute("aria-hidden", "true");
  if (safeUrl(row.preview.image)) {
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.src = row.preview.image;
    tile.append(image);
    image.addEventListener("error", () => { image.remove(); tile.append(sketch(row)); }, { once: true });
  } else {
    tile.append(sketch(row));
  }
  return tile;
}

function sketch(row) {
  const { family, category: kind, title } = row;
  const sample = element("div", "sample");
  const mini = element("div", "mini-window");
  const line = (short = false) => element("i", short ? "mini-line short" : "mini-line");
  const flags = text => element("span", "mini-badge", text);
  const mockRow = (left, right) => {
    const entry = element("div", "mini-row");
    entry.append(element("span", "", left), element("span", "", right));
    return entry;
  };

  if (family === "button" || kind === "Actions") {
    const flex = element("div", "mini-flex");
    flex.append(element("span", "mini-button", "Continue →"), element("span", "mini-button light", "Back"));
    sample.append(flex);
  } else if (family === "accordion" || family === "collapsible") {
    mini.append(mockRow("Getting started", "−"), line(), line(true), mockRow("Configuration", "+"), mockRow("Examples", "+"));
    sample.append(mini);
  } else if (family === "avatar") {
    const flex = element("div", "mini-flex");
    for (const initial of ["N", "J", "A"]) flex.append(element("i", "mini-avatar", initial));
    sample.append(flex);
  } else if (family === "calendar" || family === "date-picker") {
    const grid = element("div", "mini-cells");
    for (let index = 0; index < 21; index += 1) grid.append(element("i"));
    mini.append(mockRow("December", "‹  ›"), grid);
    sample.append(mini);
  } else if (family === "slider" || family === "progress") {
    sample.append(element("i", "mini-track"));
  } else if (family === "dialog" || family === "alert-dialog") {
    mini.append(mockRow("Save changes?", "×"), line(), line(true), flags("Save"));
    sample.append(mini);
  } else if (family === "command" || family === "dropdown-menu" || family === "select" || family === "combobox") {
    mini.append(mockRow(family === "command" ? "⌕  Type a command" : "Choose an option", "⌄"), mockRow("Overview", ""), mockRow("Settings", ""), mockRow("Preferences", ""));
    sample.append(mini);
  } else if (family.includes("chart") || row.kind === "block" || kind === "Marketing") {
    const bars = element("div", "mini-bars");
    for (let index = 0; index < 7; index += 1) bars.append(element("i"));
    mini.append(mockRow(family.includes("pricing") ? "Choose a plan" : "Overview", "↗"), bars);
    sample.append(mini);
  } else if (family.includes("table")) {
    mini.append(mockRow("Name", "Status"), mockRow("Design", "Active"), mockRow("Engineering", "Active"), mockRow("Research", "Draft"));
    sample.append(mini);
  } else if (kind === "Motion" && /beam|flow|grid/.test(family)) {
    const flow = element("div", "mini-flow");
    flow.append(element("i"), element("b"), element("i"), element("b"), element("i"));
    sample.append(flow);
  } else if (kind === "Motion") {
    sample.append(element("div", "mini-motion tilt"));
  } else if (kind === "Forms") {
    mini.append(mockRow("Label", ""), mockRow("Enter a value", "▯"), line(true));
    sample.append(mini);
  } else if (kind === "Navigation") {
    mini.append(mockRow("Home / Library", "→"), line(), line(true));
    sample.append(mini);
  } else {
    mini.append(element("div", "mini-heading", title.split(" ").slice(0, 2).join(" ")), line(), line(true));
    sample.append(mini);
  }
  return sample;
}

function card(hit) {
  const { row, variants } = hit;
  const library = registry.libraries.get(row.library)?.name;
  const result = element("article", "card");
  const detail = element("button", "card-main");
  detail.type = "button";
  detail.setAttribute("aria-label", `View ${row.title} from ${library}`);
  const copy = element("div", "card-copy");
  const description = row.description || `${row.category} · ${row.framework}`;
  copy.append(element("span", "card-name", row.title), element("span", "card-description", description));
  detail.append(sample(row), copy);
  detail.addEventListener("click", () => showComponent(row.id));
  const meta = element("div", "card-foot");
  const preview = outbound(row.preview.url, "Demo ↗", "");
  if (preview) preview.setAttribute("aria-label", `Open ${row.title} upstream demo`);
  append(meta, element("span", "pill", variants.length > 1 ? `${variants.length} implementations` : library), preview);
  result.append(detail, meta);
  return result;
}

function countLabel(count, label) {
  return `${count.toLocaleString("en")} ${label}${count === 1 ? "" : "s"}`;
}

function getFilters() {
  return Object.fromEntries(filters.map(key => [key, byId(key).value]));
}

function pushState() {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries({ ...getFilters(), q: searchInput.value.trim(), category, component: activeId })) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  history.replaceState(null, "", url);
}

function render(reset = true) {
  if (!registry) return;
  if (reset) pageOffset = 0;
  const selected = getFilters();
  const query = searchInput.value.trim();
  const found = registry.find({ query, category, ...selected, limit: 24, offset: pageOffset });
  if (reset) cards.replaceChildren();
  if (found.hits.length) cards.append(...found.hits.map(card));
  else if (reset) {
    const empty = element("div", "empty");
    empty.append(element("h3", "", "No matching components"), element("p", "", "Try a shorter query or clear a filter."));
    cards.append(empty);
  }
  byId("results-title").textContent = query ? "Search results" : category || "All components";
  byId("result-count").textContent = `${countLabel(found.total, "component family").replace("familys", "families")} · ${countLabel(found.implementations, "implementation")}`;
  byId("paging").hidden = found.nextOffset === null;
  byId("more").dataset.offset = found.nextOffset ?? "";
  byId("clear-search").hidden = !query;
  byId("reset-filters").hidden = !category && !Object.values(selected).some(Boolean);
  for (const button of document.querySelectorAll(".category")) button.setAttribute("aria-pressed", String(category === button.dataset.category));
  for (const button of document.querySelectorAll("[data-example]")) button.setAttribute("aria-pressed", String(query === button.dataset.example));
  cards.setAttribute("aria-busy", "false");
  pushState();
}

function codeBox(code) {
  const wrapper = element("div", "codebox");
  const button = element("button", "", "Copy");
  button.type = "button";
  button.setAttribute("aria-live", "polite");
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code);
      button.textContent = "Copied";
    } catch {
      const selection = getSelection();
      const range = document.createRange();
      range.selectNodeContents(wrapper.querySelector("code"));
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = "Selected";
    }
  });
  wrapper.append(element("code", "", code), button);
  return wrapper;
}

function openPanel() {
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}

function addDependencies(parent, label, values) {
  if (!values?.length) return;
  const details = element("div", "dep-list");
  for (const dependency of values) details.append(element("code", "", dependency));
  parent.append(element("h3", "", label), details);
}

function showComponent(id) {
  const row = registry?.items.get(id) ?? [...registry?.items.values() ?? []].find(item => item.aliases?.some(alias => alias.id === id));
  if (!row) return;
  activeId = row.id;
  panelContent.replaceChildren();
  const title = element("h2", "", row.title);
  title.id = "panel-title";
  const tags = element("div", "panel-tags");
  for (const text of [registry.libraries.get(row.library)?.name, row.framework, row.category]) {
    if (text) tags.append(element("span", "pill", text));
  }
  panelContent.append(tags, title);
  if (row.description) panelContent.append(element("p", "", row.description));
  panelContent.append(sample(row));
  if (!row.preview.image) panelContent.append(element("p", "", "Illustrative thumbnail. Open the upstream demo to see the original component."));
  const actions = element("div", "panel-actions");
  append(actions, outbound(row.preview.url, "Open upstream demo ↗", "primary"),
    row.docs !== row.preview.url && outbound(row.docs, "Documentation ↗", "secondary"),
    outbound(row.source.url, row.source.manifest ? "Source manifest ↗" : "Source code ↗", "secondary"));
  if (safeUrl(row.preview.embed) && new URL(row.preview.embed).origin === "https://ui.shadcn.com") {
    const embed = element("button", "secondary", row.preview.variant ? "Preview New York style" : "Load live preview");
    embed.type = "button";
    embed.addEventListener("click", () => {
      const iframe = element("iframe");
      iframe.setAttribute("sandbox", "allow-scripts allow-same-origin");
      iframe.referrerPolicy = "no-referrer";
      iframe.title = `${row.title} upstream demo`;
      iframe.src = row.preview.embed;
      actions.after(iframe);
      embed.remove();
      iframe.focus();
    }, { once: true });
    actions.append(embed);
  }
  panelContent.append(actions, element("h3", "", "Installation"), codeBox(row.install.command));
  if (row.install.method === "recipe") append(panelContent, outbound(row.install.setup, "Follow the recipe after installing the primitives ↗"));
  const licence = element("p");
  const licenseText = row.license.id === "NOASSERTION" ? "License unverified" : row.license.id;
  append(licence, outbound(row.license.url, `${licenseText} ↗`) ?? element("span", "", licenseText));
  panelContent.append(licence);
  addDependencies(panelContent, "Package dependencies", row.dependencies);
  addDependencies(panelContent, "Development dependencies", row.devDependencies);
  addDependencies(panelContent, "Registry dependencies", row.registryDependencies);
  if (row.registryVariants?.length) {
    const links = element("div", "panel-actions");
    for (const variant of row.registryVariants) append(links, outbound(variant.manifest, variant.name, "secondary"));
    panelContent.append(element("h3", "", "Source variants"), links);
  }
  if (row.install.method === "shadcn") {
    panelContent.append(element("p", "", "The upstream manifest has the current file contents and complete installation metadata."));
  }
  const variants = [...registry.items.values()].filter(item => item.id !== row.id && item.kind === row.kind && item.family === row.family);
  if (variants.length) {
    const alternatives = element("div", "panel-actions");
    for (const option of variants) {
      const button = element("button", "variant", registry.libraries.get(option.library)?.name ?? option.library);
      button.type = "button";
      button.addEventListener("click", () => { showComponent(option.id); byId("panel-title").focus(); });
      alternatives.append(button);
    }
    panelContent.append(element("h3", "", "Other implementations"), alternatives);
  }
  title.tabIndex = -1;
  pushState();
  openPanel();
}

function showMcp() {
  activeId = "";
  pushState();
  const title = element("h2", "", "Connect a coding agent");
  title.id = "panel-title";
  const description = element("p", "", "Connect the MCP to search the catalogue, inspect upstream files and plan component installation from your editor.");
  const command = "npx --yes --package=github:ybbb123/ybc-ui-components ybc-ui-mcp";
  panelContent.replaceChildren(title, description, element("h3", "", "Codex CLI"), codeBox(`codex mcp add ybc-ui -- ${command}`),
    element("h3", "", "Claude Code"), codeBox(`claude mcp add ybc-ui -- ${command}`),
    element("h3", "", "Hosted endpoint when provisioned"), codeBox(mcpUrl));
  openPanel();
}

function fillSelect(name, pairs) {
  const select = byId(name);
  select.replaceChildren(new Option(filterLabels[name], ""));
  for (const [value, label] of pairs) select.add(new Option(label, value));
}

async function getJson(file) {
  const response = await fetch(new URL(`data/${file}`, import.meta.url));
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function start() {
  const data = await getJson("catalogue.json");
  if (!/^words-[a-f0-9]{12}\.json$/.test(data.wordfile)) throw new Error("Invalid semantic index");
  registry = createSearch(data);
  const query = new URLSearchParams(location.search);
  const stats = [new Set(data.components.map(row => `${row.kind}/${row.family}`)).size, data.components.length, data.libraries.length];
  byId("metrics").querySelectorAll("strong").forEach((node, index) => { node.textContent = stats[index].toLocaleString("en"); });
  fillSelect("library", data.libraries.map(row => [row.id, row.name]));
  fillSelect("framework", [...new Set(data.components.map(row => row.framework))].sort().map(value => [value, value]));
  fillSelect("license", [...new Set(data.components.map(row => row.license.id))].sort().map(value => [value, value === "NOASSERTION" ? "Unverified" : value]));
  for (const name of filters) byId(name).value = [...byId(name).options].some(option => option.value === query.get(name)) ? query.get(name) : "";
  category = registry.categories.includes(query.get("category")) ? query.get("category") : "";
  searchInput.value = query.get("q")?.slice(0, 240) ?? "";
  activeId = query.get("component") ?? "";
  const countByCategory = new Map();
  for (const row of data.components) {
    if (!countByCategory.has(row.category)) countByCategory.set(row.category, new Set());
    countByCategory.get(row.category).add(`${row.kind}/${row.family}`);
  }
  for (const name of ["", ...registry.categories]) {
    const button = element("button", "category");
    button.type = "button";
    button.dataset.category = name;
    button.append(element("span", "", name || "All components"), element("span", "", String(name ? countByCategory.get(name)?.size ?? 0 : stats[0])));
    button.addEventListener("click", () => { category = name; render(); });
    byId("categories").append(button);
  }
  const updated = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(data.syncedAt));
  byId("source-status").append(element("strong", "", "Latest upstream sync"), element("br"), document.createTextNode(updated));
  render();
  if (activeId) showComponent(activeId);
  try {
    const model = await getJson(data.wordfile);
    registry = createSearch(data, model);
    if (searchInput.value.trim()) render();
  } catch {
    byId("source-status").append(element("br"), document.createTextNode("Keyword search available"));
  }
}

byId("search-form").addEventListener("submit", event => { event.preventDefault(); clearTimeout(timer); render(); });
searchInput.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(render, 130); });
byId("clear-search").addEventListener("click", () => { searchInput.value = ""; searchInput.focus(); render(); });
for (const filter of filters) byId(filter).addEventListener("change", () => render());
byId("reset-filters").addEventListener("click", () => {
  category = "";
  for (const filter of filters) byId(filter).value = "";
  render();
});
for (const button of document.querySelectorAll("[data-example]")) {
  button.addEventListener("click", () => { searchInput.value = button.dataset.example; searchInput.focus(); render(); });
}
byId("more").addEventListener("click", () => {
  const previousCount = cards.children.length;
  pageOffset = Number(byId("more").dataset.offset);
  render(false);
  cards.children[previousCount]?.querySelector("button")?.focus();
});
byId("mcp-button").addEventListener("click", showMcp);
panel.querySelector(".close").addEventListener("click", () => panel.close());
panel.addEventListener("close", () => { activeId = ""; pushState(); panelContent.replaceChildren(); });
panel.addEventListener("click", event => { if (event.target === panel) panel.close(); });
document.addEventListener("keydown", event => {
  if (event.key === "/" && !panel.open && !event.target.closest?.("input,textarea,select,[contenteditable]")) {
    event.preventDefault();
    searchInput.focus();
  }
});
start().catch(() => {
  cards.setAttribute("aria-busy", "false");
  byId("result-count").textContent = "The catalogue could not load.";
  const box = element("div", "empty");
  const retry = element("button", "secondary", "Reload catalogue");
  retry.addEventListener("click", () => location.reload());
  box.append(retry);
  cards.replaceChildren(box);
});
