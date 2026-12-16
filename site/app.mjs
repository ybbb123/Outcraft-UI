import { createSearch } from "./lib/search.mjs";

const byId = (id) => document.getElementById(id);
const searchInput = byId("query");
const cards = byId("cards");
const panel = byId("panel");
const panelContent = byId("panel-content");
const filters = ["library", "framework", "license", "kind"];
const mcpUrl = "https://ybc-ui-components.vercel.app/mcp";
const filterLabels = {
  library: "All libraries",
  framework: "All frameworks",
  license: "All licenses",
  kind: "All types",
};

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
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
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

import { icons } from "./icons.mjs";
import { example, featured } from "./examples.mjs";
const icon = (name) => {
  const span = element("span", "icon");
  span.innerHTML = `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  return span;
};
for (const node of document.querySelectorAll("[data-icon]"))
  node.append(icon(node.dataset.icon));
let savedOnly = false;
let saved = new Set();
try {
  saved = new Set(JSON.parse(localStorage.getItem("saved") || "[]"));
} catch {}
const categoryIcons = [
  "mouse-pointer-click",
  "text-cursor-input",
  "compass",
  "panels-top-left",
  "message-circle",
  "table-2",
  "layout-dashboard",
  "megaphone",
  "sparkles",
  "shapes",
];
function button(label, action, name) {
  const control = element("button");
  control.type = "button";
  if (name) control.append(icon(name));
  control.append(label);
  control.onclick = action;
  return control;
}
function frame(row, source) {
  const view = element("iframe");
  view.title = row.title + " interactive example";
  view.referrerPolicy = "no-referrer";
  view.setAttribute("sandbox", "allow-scripts");
  if (source) view.srcdoc = source;
  else if (
    safeUrl(row.preview.embed) &&
    new URL(row.preview.embed).origin === "https://ui.shadcn.com"
  ) {
    view.setAttribute("sandbox", "allow-scripts allow-same-origin");
    view.src = row.preview.embed;
  }
  return view;
}
function stage(row, detail = false) {
  const area = element("div", "stage");
  const sample = example(row);
  if (sample) area.append(frame(row, sample));
  else if (row.preview.embed) {
    const load = button(
      "Load New York demo",
      () => area.replaceChildren(frame(row)),
      "expand",
    );
    area.append(load);
    if (detail) load.click();
  } else {
    const link = outbound(
      row.preview.url || row.docs || row.source.url,
      row.preview.url ? "Open publisher demo" : "Open source",
      "external",
    );
    link?.prepend(icon("arrow-up-right"));
    append(area, link);
  }
  return area;
}
function card({ row, variants }) {
  const item = element("article");
  const title = button(row.title, () => showComponent(row.id));
  title.className = "title";
  title.title = row.title;
  const info = element("div", "info");
  const text = element("div", "label");
  const library = registry.libraries.get(row.library).name;
  const subtitle = element("div", "sub", library);
  if (variants.length > 1)
    subtitle.append(element("span", "extra", "+" + (variants.length - 1)));
  text.append(title, subtitle);
  const save = button(
    "",
    () => {
      if (saved.has(row.id)) saved.delete(row.id);
      else saved.add(row.id);
      try {
        localStorage.setItem("saved", JSON.stringify([...saved]));
      } catch {}
      save.setAttribute("aria-pressed", saved.has(row.id));
      byId("savedCount").textContent = saved.size;
      if (savedOnly) render();
    },
    "bookmark",
  );
  save.setAttribute("aria-label", "Save " + row.title);
  save.setAttribute("aria-pressed", saved.has(row.id));
  const expand = button("", () => showComponent(row.id), "expand");
  expand.setAttribute("aria-label", "Inspect " + row.title);
  info.append(text, save, expand);
  if (example(row)) item.append(stage(row));
  else {
    item.className = "reference";
    const description = element(
      "p",
      "description",
      row.description || row.category + " · " + row.framework,
    );
    const open = button(
      row.preview.embed ? "Preview" : "Code & details",
      () => showComponent(row.id),
      "code-xml",
    );
    const demo = outbound(row.preview.url, "Demo", "publisher");
    demo?.append(icon("arrow-up-right"));
    const links = element("div", "links");
    append(links, open, demo);
    item.append(info, description, links);
    return item;
  }
  item.append(info);
  return item;
}
function countLabel(count, label) {
  return `${count.toLocaleString("en")} ${label}${count === 1 ? "" : "s"}`;
}

function getFilters() {
  return Object.fromEntries(filters.map((key) => [key, byId(key).value]));
}

function pushState() {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries({
    ...getFilters(),
    q: searchInput.value.trim(),
    category,
    component: activeId,
    saved: savedOnly ? "1" : "",
  })) {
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
  const found = registry.find({
    query,
    category,
    ...selected,
    limit: 24,
    offset: pageOffset,
    saved: savedOnly ? saved : null,
    group: !savedOnly,
  });
  byId("savedCount").textContent = saved.size;
  byId("saved").classList.toggle("active", savedOnly);
  document
    .querySelector(".all")
    .classList.toggle("active", !category && !savedOnly && !selected.library);
  for (const b of byId("libraries").children)
    b.classList.toggle("active", b.dataset.id === selected.library);
  byId("filter").classList.toggle("on", Object.values(selected).some(Boolean));
  document.querySelector("kbd").hidden = !!query;
  if (reset) cards.replaceChildren();
  if (found.hits.length) cards.append(...found.hits.map(card));
  else if (reset) {
    const empty = element("div", "empty");
    empty.append(
      element("h3", "", "No matching components"),
      element(
        "p",
        "",
        savedOnly && !saved.size
          ? "Use the bookmark on a component to save it here."
          : "Try a shorter query or clear a filter.",
      ),
    );
    cards.append(empty);
  }
  byId("results-title").textContent = savedOnly
    ? "Saved"
    : query
      ? "Search results"
      : category ||
        registry.libraries.get(selected.library)?.name ||
        "All components";
  byId("result-count").textContent =
    `${countLabel(found.total, "component family").replace("familys", "families")} · ${countLabel(found.implementations, "implementation")}`;
  byId("paging").hidden = found.nextOffset === null;
  byId("more").dataset.offset = found.nextOffset ?? "";
  byId("clear-search").hidden = !query;

  for (const button of document.querySelectorAll(".category"))
    button.setAttribute(
      "aria-pressed",
      String(category === button.dataset.category),
    );
  for (const button of document.querySelectorAll("[data-example]"))
    button.setAttribute(
      "aria-pressed",
      String(query === button.dataset.example),
    );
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
      setTimeout(() => (button.textContent = "Copy"), 1600);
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

// Keep the original string for the clipboard. Only text nodes enter the code view.
function sourceBox(source) {
  const box = codeBox(source);
  if (source.length > 120000) return box;
  const tokens =
    /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(?<keyword>\b(?:export|import|from|as|function|async|await|const|let|return|default|if|else|type|interface|class|new|extends|true|false|null|undefined)\b)|(?<symbol>\b[A-Z][\w$]*\b)/g;
  const fragment = document.createDocumentFragment();
  let offset = 0;
  for (const match of source.matchAll(tokens)) {
    const kind = Object.keys(match.groups).find(
      (key) => match.groups[key] !== undefined,
    );
    fragment.append(
      source.slice(offset, match.index),
      element("span", kind, match[0]),
    );
    offset = match.index + match[0].length;
  }
  fragment.append(source.slice(offset));
  box.querySelector("code").replaceChildren(fragment);
  return box;
}

function openPanel() {
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}

function addDependencies(parent, label, values) {
  if (!values?.length) return;
  const details = element("div", "dep-list");
  for (const dependency of values)
    details.append(element("code", "", dependency));
  parent.append(element("h3", "", label), details);
}

function showComponent(id) {
  const row =
    registry?.items.get(id) ??
    [...(registry?.items.values() ?? [])].find((item) =>
      item.aliases?.some((alias) => alias.id === id),
    );
  if (!row) return;
  activeId = row.id;
  panelContent.replaceChildren();
  const title = element("h2", "", row.title);
  title.id = "panel-title";
  const tags = element("div", "panel-tags");
  for (const text of [
    registry.libraries.get(row.library)?.name,
    row.framework,
    row.category,
  ]) {
    if (text) tags.append(element("span", "pill", text));
  }
  panelContent.append(tags, title);
  if (row.description) panelContent.append(element("p", "", row.description));
  const tabs = element("div", "tabs");
  const surface = element("div", "surface");
  let active;
  const preview = stage(row, true);
  if (example(row))
    panelContent.append(
      element(
        "p",
        "note",
        "Interactive example by YBC UI. See Code for the example and available publisher files.",
      ),
    );
  function switchTo(control, view) {
    active?.setAttribute("aria-pressed", false);
    control.setAttribute("aria-pressed", true);
    active = control;
    surface.replaceChildren(view);
  }
  const show = button(
    "Preview",
    () => switchTo(show, preview),
    "panels-top-left",
  );
  const code = button(
    "Code",
    async () => {
      const holder = element("div", "files");
      switchTo(code, holder);
      const pick = element("select");
      pick.setAttribute("aria-label", "Source file");
      const display = element("div");
      const status = element("p", "", "Loading upstream source…");
      holder.append(pick, display, status);
      const files = [];
      function addFile(name, content) {
        files.push(content);
        pick.add(new Option(name, files.length - 1));
        if (files.length === 1) pick.onchange();
      }
      pick.onchange = () =>
        display.replaceChildren(sourceBox(files[pick.selectedIndex]));
      const html = example(row);
      if (html) addFile("Interactive example · HTML", html);
      try {
        const url = row.source.manifest || row.source.raw;
        if (url && safeUrl(url)) {
          const response = await fetch(url, {
            credentials: "omit",
            signal: AbortSignal.timeout(7000),
          });
          if (!response.ok) throw Error();
          if (row.source.manifest) {
            const manifest = await response.json();
            for (const file of manifest.files || [])
              if (typeof file.content === "string")
                addFile(file.path, file.content);
          } else addFile(url.split("/").at(-1), await response.text());
        }
      } catch {}
      pick.hidden = !files.length;
      status.textContent =
        files.length > (html ? 1 : 0)
          ? ""
          : "Open the publisher’s source for the implementation.";
    },
    "code-xml",
  );
  tabs.append(show, code);
  const live = row.preview.embed;
  if (example(row) && live) {
    const original = button("New York demo", () =>
      switchTo(original, frame(row)),
    );
    tabs.append(original);
  }
  panelContent.append(tabs, surface);
  if (example(row) || row.preview.embed) show.click();
  else code.click();
  const actions = element("div", "panel-actions");
  append(
    actions,
    outbound(row.preview.url, "Publisher demo ↗"),
    row.docs !== row.preview.url && outbound(row.docs, "Documentation ↗"),
    outbound(row.source.url, "Original source ↗"),
  );
  panelContent.append(
    actions,
    element("h3", "", "Installation"),
    codeBox(row.install.command),
  );
  if (row.install.method === "recipe")
    append(
      panelContent,
      outbound(
        row.install.setup,
        "Follow the recipe after installing the primitives ↗",
      ),
    );
  const licence = element("p");
  const licenseText =
    row.license.id === "NOASSERTION" ? "License unverified" : row.license.id;
  append(
    licence,
    outbound(row.license.url, `${licenseText} ↗`) ??
      element("span", "", licenseText),
  );
  panelContent.append(licence);
  addDependencies(panelContent, "Package dependencies", row.dependencies);
  addDependencies(
    panelContent,
    "Development dependencies",
    row.devDependencies,
  );
  addDependencies(
    panelContent,
    "Registry dependencies",
    row.registryDependencies,
  );
  if (row.registryVariants?.length) {
    const links = element("div", "panel-actions");
    for (const variant of row.registryVariants)
      append(links, outbound(variant.manifest, variant.name, "secondary"));
    panelContent.append(element("h3", "", "Source variants"), links);
  }
  if (row.install.method === "shadcn") {
    panelContent.append(
      element(
        "p",
        "",
        "The upstream manifest has the current file contents and complete installation metadata.",
      ),
    );
  }
  const variants = [...registry.items.values()].filter(
    (item) =>
      item.id !== row.id &&
      item.kind === row.kind &&
      item.family === row.family,
  );
  if (variants.length) {
    const alternatives = element("div", "panel-actions");
    for (const option of variants) {
      const button = element(
        "button",
        "variant",
        registry.libraries.get(option.library)?.name ?? option.library,
      );
      button.type = "button";
      button.addEventListener("click", () => {
        showComponent(option.id);
        byId("panel-title").focus();
      });
      alternatives.append(button);
    }
    panelContent.append(
      element("h3", "", "Other implementations"),
      alternatives,
    );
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
  const description = element(
    "p",
    "",
    "Connect the MCP to search the catalogue, inspect upstream files and plan component installation from your editor.",
  );
  const command =
    "npx --yes --package=github:ybbb123/ybc-ui-components ybc-ui-mcp";
  panelContent.replaceChildren(
    title,
    description,
    element("h3", "", "Codex CLI"),
    codeBox(`codex mcp add ybc-ui --url ${mcpUrl}`),
    element("h3", "", "Claude Code"),
    codeBox(`claude mcp add --transport http ybc-ui ${mcpUrl}`),
    element("h3", "", "Remote MCP endpoint"),
    codeBox(mcpUrl),
    element("h3", "", "Local stdio bridge"),
    codeBox(command),
  );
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
  if (!/^words-[a-f0-9]{12}\.json$/.test(data.wordfile))
    throw new Error("Invalid semantic index");
  const order = new Map(featured.map((id, index) => [id, index]));
  data.components.sort(
    (a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999),
  );
  registry = createSearch(data);
  const query = new URLSearchParams(location.search);
  savedOnly = query.get("saved") === "1";
  for (const lib of data.libraries) {
    const option = button(lib.name, () => {
      category = "";
      savedOnly = false;
      byId("library").value = byId("library").value === lib.id ? "" : lib.id;
      render();
    });
    option.dataset.id = lib.id;
    option.prepend(element("i", "logo", lib.name.slice(0, 1)));
    byId("libraries").append(option);
  }
  fillSelect(
    "library",
    data.libraries.map((row) => [row.id, row.name]),
  );
  fillSelect(
    "framework",
    [...new Set(data.components.map((row) => row.framework))]
      .sort()
      .map((value) => [value, value]),
  );
  fillSelect(
    "license",
    [...new Set(data.components.map((row) => row.license.id))]
      .sort()
      .map((value) => [value, value === "NOASSERTION" ? "Unverified" : value]),
  );
  for (const name of filters)
    byId(name).value = [...byId(name).options].some(
      (option) => option.value === query.get(name),
    )
      ? query.get(name)
      : "";
  if (Object.values(getFilters()).some(Boolean)) byId("filter").click();
  category = registry.categories.includes(query.get("category"))
    ? query.get("category")
    : "";
  searchInput.value = query.get("q")?.slice(0, 240) ?? "";
  activeId = query.get("component") ?? "";
  const countByCategory = new Map();
  for (const row of data.components) {
    if (!countByCategory.has(row.category))
      countByCategory.set(row.category, new Set());
    countByCategory.get(row.category).add(`${row.kind}/${row.family}`);
  }
  for (const name of registry.categories) {
    const button = element("button", "category");
    button.type = "button";
    button.dataset.category = name;
    button.append(
      icon(categoryIcons[registry.categories.indexOf(name)]),
      element("span", "", name || "All components"),
      element(
        "span",
        "",
        String(name ? (countByCategory.get(name)?.size ?? 0) : stats[0]),
      ),
    );
    button.addEventListener("click", () => {
      category = category === name ? "" : name;
      savedOnly = false;
      render();
    });
    byId("categories").append(button);
  }
  const updated = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(data.syncedAt));
  byId("source-status").append(
    element("strong", "", "Latest upstream sync"),
    element("br"),
    document.createTextNode(updated),
  );
  render();
  if (activeId) showComponent(activeId);
  try {
    const model = await getJson(data.wordfile);
    registry = createSearch(data, model);
    if (searchInput.value.trim()) render();
  } catch {
    byId("source-status").append(
      element("br"),
      document.createTextNode("Keyword search available"),
    );
  }
}

byId("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(timer);
  render();
});
searchInput.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(render, 130);
});
byId("clear-search").addEventListener("click", () => {
  searchInput.value = "";
  searchInput.focus();
  render();
});
for (const filter of filters)
  byId(filter).addEventListener("change", () => render());
byId("reset-filters").addEventListener("click", () => {
  category = "";
  for (const filter of filters) byId(filter).value = "";
  render();
});
for (const button of document.querySelectorAll("[data-example]")) {
  button.addEventListener("click", () => {
    searchInput.value = button.dataset.example;
    searchInput.focus();
    render();
  });
}
byId("more").addEventListener("click", () => {
  const previousCount = cards.children.length;
  pageOffset = Number(byId("more").dataset.offset);
  render(false);
  cards.children[previousCount]?.querySelector("button")?.focus();
});
byId("filter").onclick = () => {
  const section = byId("filters");
  section.hidden = !section.hidden;
  byId("filter").setAttribute("aria-expanded", !section.hidden);
};
document.querySelector(".all").onclick = () => {
  savedOnly = false;
  searchInput.value = "";
  byId("reset-filters").click();
};
byId("saved").onclick = () => {
  savedOnly = true;
  searchInput.value = "";
  byId("reset-filters").click();
};
for (const view of ["grid", "list"])
  byId(view).onclick = () => {
    cards.classList.toggle("list", view === "list");
    for (const id of ["grid", "list"])
      byId(id).setAttribute("aria-pressed", id === view);
  };
document.addEventListener("keydown", () =>
  document.body.classList.add("keyboard"),
);
document.addEventListener("pointerdown", () =>
  document.body.classList.remove("keyboard"),
);
byId("mcp-button").addEventListener("click", showMcp);
panel.querySelector(".close").addEventListener("click", () => panel.close());
panel.addEventListener("close", () => {
  activeId = "";
  pushState();
  panelContent.replaceChildren();
});
panel.addEventListener("click", (event) => {
  if (event.target === panel) panel.close();
});
document.addEventListener("keydown", (event) => {
  if (
    event.key === "/" &&
    !panel.open &&
    !event.target.closest?.("input,textarea,select,[contenteditable]")
  ) {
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
