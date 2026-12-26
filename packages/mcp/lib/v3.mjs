// MCP v3: one index over Sections, Originals, Kit, runtime and theme, plus the tools that
// turn a goal into code: suggest, get_item, get_theme, add and compose.
// Everything here is generated data (scripts/registry.mjs), so answers always
// match the registry the CLI installs from.
import itemsData from "../data/items.json" with { type: "json" };
import themeData from "../data/theme.json" with { type: "json" };
import { getOriginal, originals, site, suggestOriginals } from "./originals.mjs";
import { findKit, getKitComponent, kit } from "./kit.mjs";
import { findSections, getSection } from "./sections.mjs";

export const items = itemsData.items;
export const theme = themeData;
export const itemNames = Object.keys(items).sort();
const runtime = new Set(Object.values(items).filter(i => i.kind === "runtime").map(i => i.name));
const installCommand = names => `npx outcraft@latest add ${names.join(" ")}`;

// ── suggest ──────────────────────────────────────────────────────────────

/** Sections that fit one goal, then the best Originals and Kit components, side by side. */
export function suggest(intent, { kind = "any", limit = 3, maxCost } = {}) {
  const out = { intent };
  if (kind === "any" || kind === "section") out.sections = findSections(intent, limit);
  if (kind === "any" || kind === "original") out.originals = suggestOriginals(intent, { limit, maxCost });
  if (kind === "any" || kind === "kit") out.kit = findKit(intent, limit).map(k => ({ ...k, kind: "kit" }));
  return out;
}

// ── get_item ─────────────────────────────────────────────────────────────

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

/** Items to install for `names`, requirements first, each once. */
export function resolve(names) {
  const order = [], seen = new Set(), visiting = new Set();
  const visit = (name, from) => {
    if (seen.has(name)) return;
    if (visiting.has(name)) throw new Error(`Circular requirement: ${[...visiting, name].join(" → ")}`);
    const item = items[name];
    if (!item) throw new Error(from ? `${from} requires "${name}", which the registry does not have.` : unknown(name));
    visiting.add(name);
    for (const dep of item.requires ?? []) visit(dep, name);
    visiting.delete(name);
    seen.add(name);
    order.push(item);
  };
  for (const name of names) visit(canonical(name));
  return order;
}

function unknown(name) {
  const near = itemNames.filter(n => ["section", "original", "kit"].includes(items[n].kind))
    .map(n => [n, distance(n, name)]).filter(([, d]) => d <= Math.max(2, name.length / 3))
    .sort((a, b) => a[1] - b[1]).slice(0, 3).map(([n]) => n);
  return `There is no "${name}" in the registry.${near.length ? ` Did you mean ${near.join(", ")}?` : ""} Call suggest or list_sections / list_originals / list_kit.`;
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

/** A section's pictures: where each comes from, where it goes, and what it shows. */
function pictures(item, folder) {
  const about = new Map((getSection(item.name)?.pictures ?? []).map(p => [p.file, p]));
  return (item.assets ?? []).map(a => ({ path: posixJoin(folder, a.path), url: new URL(a.url, `${site}/r/`).href, bytes: a.bytes, sha256: a.sha256, ...about.get(a.path.split("/").pop()) }))
    .map(({ file, ...rest }) => rest);
}

/** One item of any kind, with what installing it brings along. */
export function getItem(name) {
  name = canonical(name);
  const item = items[name];
  if (!item) return { error: unknown(name) };
  const plan = resolve([name]);
  const base = {
    name, kind: item.kind, title: item.title, description: item.description, install: installCommand([name]),
    installs: plan.map(i => i.name), files: plan.flatMap(i => i.files.map(f => `${f.root}/${f.path}`)),
  };
  if (item.kind === "section") return { ...base, ...getSection(name), pictures: pictures(item, "public") };
  if (item.kind === "original") return { ...base, ...getOriginal(name) };
  if (item.kind === "kit" && getKitComponent(name)) return { ...base, ...getKitComponent(name) };
  return { ...base, meta: item.meta };
}

// ── get_theme ────────────────────────────────────────────────────────────

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
function hexToRgb(hex) {
  const h = hex.length === 4 ? [...hex.slice(1)].map(c => c + c).join("") : hex.slice(1);
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
const toHex = rgb => `#${rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const luminance = rgb => {
  const [r, g, b] = rgb.map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

/**
 * The Kit's tokens, optionally rebranded from an accent colour (and radius),
 * as JSON plus a ready-to-paste CSS block. Derived tints keep text contrast.
 */
export function getTheme({ accent, radius, mode = "both" } = {}) {
  const light = { ...theme.light }, dark = { ...theme.dark }, scale = { ...theme.scale };
  const warnings = [];
  if (accent) {
    if (!HEX.test(accent)) return { error: `accent must be a hex colour such as #315bff, not "${accent}".` };
    const rgb = hexToRgb(accent);
    const white = [255, 255, 255], black = [0, 0, 0];
    // Light: the accent itself, a deeper ink for text-on-paper, a pale tint for selected rows.
    let ink = rgb;
    for (let t = 0; t < 1 && contrast(ink, white) < 4.5; t += 0.05) ink = mix(rgb, black, t);
    light["--oc-accent"] = toHex(rgb);
    light["--oc-accent-ink"] = toHex(ink);
    light["--oc-accent-tint"] = toHex(mix(rgb, white, 0.9));
    light["--oc-on-accent"] = contrast(rgb, white) >= contrast(rgb, [16, 16, 16]) ? "#ffffff" : "#101010";
    // Dark: lift the accent until it reads on near-black.
    let lifted = rgb;
    for (let t = 0; t < 1 && contrast(lifted, [11, 11, 12]) < 4.5; t += 0.05) lifted = mix(rgb, white, t);
    dark["--oc-accent"] = toHex(lifted);
    dark["--oc-accent-ink"] = toHex(mix(lifted, white, 0.3));
    dark["--oc-accent-tint"] = `rgb(${lifted.map(Math.round).join(" ")} / 0.16)`;
    dark["--oc-on-accent"] = contrast(lifted, white) >= contrast(lifted, [16, 16, 16]) ? "#ffffff" : "#101010";
    if (contrast(rgb, white) < 3) warnings.push("This accent is light: primary buttons use dark text, and focus rings may be faint on white. Consider a deeper shade.");
  }
  if (radius !== undefined) {
    const r = Math.max(0, Math.min(24, Number(radius)));
    scale["--oc-radius-sm"] = `${Math.round(r * 0.7)}px`;
    scale["--oc-radius"] = `${r}px`;
    scale["--oc-radius-lg"] = `${Math.round(r * 1.6)}px`;
  }
  const block = (selector, tokens) => `${selector} {\n${Object.entries(tokens).map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}`;
  const css = [
    mode !== "dark" && block(':root, [data-oc-theme="light"]', light),
    mode !== "light" && block('[data-oc-theme="dark"]', dark),
    block(":root", scale),
  ].filter(Boolean).join("\n\n");
  return {
    attribute: theme.attribute, modes: theme.modes, notes: theme.notes, warnings,
    tokens: { ...(mode !== "dark" ? { light } : {}), ...(mode !== "light" ? { dark } : {}), scale },
    css, usage: "Paste the CSS after the Kit's base.css (or replace its token blocks). Remix it live at " + `${site}/kit/remix`,
  };
}

// ── add ──────────────────────────────────────────────────────────────────

const FRAMEWORKS = ["next", "vite", "react-router", "react"];

/** outcraft.json for a project, matching what `npx outcraft init` writes. */
export function projectConfig({ framework = "next", src = true, alias = "@" } = {}) {
  const at = p => (src ? `${framework === "react-router" ? "app" : "src"}/${p}` : p);
  return {
    $schema: `${site}/r/config.schema.json`,
    framework,
    paths: { components: at("components/outcraft"), lib: at("lib/outcraft"), public: "public" },
    aliases: alias ? { lib: `${alias}/lib/outcraft`, components: `${alias}/components/outcraft` } : {},
    ...(framework === "next" ? { rsc: true } : {}),
  };
}

const posixJoin = (...parts) => parts.join("/").replace(/\/+/g, "/").replace(/\/\.\//g, "/");
function relativePath(fromDir, to) {
  const a = fromDir.split("/").filter(Boolean), b = to.split("/").filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const rel = [...Array(a.length - i).fill(".."), ...b.slice(i)].join("/");
  return rel.startsWith(".") ? rel : `./${rel}`;
}

/** Same rewrite the CLI performs: runtime imports point at the project's lib folder. */
function transform(content, file, dest, config) {
  const toLib = name => config.aliases?.lib ? `${config.aliases.lib}/${name}` : relativePath(dest.slice(0, dest.lastIndexOf("/")), posixJoin(config.paths.lib, name));
  let out = content.replace(/((?:from|import)\s*\(?\s*)(["'])@outcraft\/([a-z-]+)(\/[^"']*)?\2/g, (match, lead, quote, name, rest) =>
    runtime.has(name) ? `${lead}${quote}${toLib(name)}${rest ?? ""}${quote}` : match);
  if (!config.rsc) out = out.replace(/^["']use client["'];?\r?\n/, "");
  return out;
}

/**
 * The files `npx outcraft add <names>` would write, with their project paths
 * and rewritten imports, so an agent without a shell can install by writing files.
 */
export function add(names, { framework = "next", src = true, alias = "@", skip = [] } = {}) {
  if (!FRAMEWORKS.includes(framework)) return { error: `framework must be one of ${FRAMEWORKS.join(", ")}.` };
  let plan;
  names = names.map(canonical);
  try { plan = resolve(names); } catch (error) { return { error: error.message }; }
  const config = projectConfig({ framework, src, alias });
  const skipped = new Set(skip);
  const files = [];
  const written = new Set();
  for (const item of plan) {
    if (skipped.has(item.name)) continue;
    for (const file of item.files) {
      const base = file.root === "lib" ? config.paths.lib : config.paths.components;
      const dest = posixJoin(base, file.path);
      if (written.has(dest)) continue; // shared helpers ship with several items
      written.add(dest);
      files.push({ path: dest, item: item.name, content: transform(file.content, file, dest, config) });
    }
  }
  const top = names.map(n => items[n]).filter(Boolean);
  const downloads = plan.filter(i => !skipped.has(i.name)).flatMap(i => pictures(i, config.paths.public).map(({ size, shows, ...p }) => ({ ...p, item: i.name })));
  return {
    command: installCommand(names),
    config: { path: "outcraft.json", content: JSON.stringify(config, null, 2) },
    installs: plan.map(i => i.name),
    skipped: [...skipped].filter(n => plan.some(i => i.name === n)),
    npmDependencies: {},
    files,
    ...(downloads.length ? { downloads } : {}),
    usage: top.map(i => i.kind === "section" ? getSection(i.name)?.usage : i.kind === "original" ? getOriginal(i.name)?.usage : getKitComponent(i.name)?.example).filter(Boolean),
    notes: [
      ...(downloads.length ? ["`downloads` are pictures, film and sound this answer can't carry. Fetch each url and save the bytes at its path, or the section will be blank. For example: curl --create-dirs -fo <path> <url>"] : []),
      ...(top.some(i => i.kind === "section") ? ["A section is a finished design: render it across the full page width and don't wrap it in a card. Its README.md says how to change the words and make your own pictures."] : []),
      `Writing these files${downloads.length ? " and saving the downloads" : ""} is exactly what the CLI does; nothing else needs installing (Outcraft items have no npm dependencies besides react).`,
      ...(top.some(i => i.kind === "kit") ? [`Import ${config.paths.components}/kit/base.css once (for example in your root layout) for the Kit tokens.`] : []),
      ...(top.some(i => i.kind === "original") ? ["Originals fill their parent: give the parent a size and position: relative. Keep real text in the DOM."] : []),
      "Pass skip: [names] for runtime items the project already has (core, gl, motion, react, kit-core, kit-base) to get only new files.",
    ],
  };
}

// ── compose ──────────────────────────────────────────────────────────────

// Section roles a page brief can ask for, what each is for, which Originals suit
// it (best first) and which Kit components it is built from.
const ROLES = {
  nav: { words: ["nav", "navigation", "header", "menu", "search"], purpose: "Wayfinding and the ⌘K command palette.", originals: [], kit: ["menu", "command", "kbd", "button"] },
  hero: { words: ["hero", "headline", "landing", "intro", "launch"], purpose: "First impression: the product's promise, one call to action.", originals: ["dot-matrix-reveal", "particle-morph", "liquid-cursor-reveal", "agentic-build", "fluid-canvas", "warped-grid", "ink-bleed-type", "thermal-lens", "optical-glass", "elastic-type"], kit: ["button", "badge"] },
  features: { words: ["features", "feature", "benefits", "capabilities", "how", "works", "steps", "process", "integrations"], purpose: "What it does, in three to six scannable points.", originals: ["page-flythrough", "paper-fold", "agentic-build"], kit: ["card", "tabs", "badge"] },
  showcase: { words: ["gallery", "portfolio", "work", "showcase", "photos", "images", "projects", "collection", "lookbook", "case"], purpose: "Let the work speak; images first, chrome recedes.", originals: ["spiral-gallery", "shatter", "page-flythrough"], kit: ["segmented", "dialog"] },
  proof: { words: ["testimonials", "testimonial", "reviews", "customers", "logos", "proof", "trusted", "quotes"], purpose: "Evidence from real customers.", originals: ["paper-fold"], kit: ["card", "avatar"] },
  pricing: { words: ["pricing", "plans", "price", "tiers", "billing"], purpose: "Plans side by side; the recommended one stands out.", originals: [], kit: ["card", "segmented", "badge", "button", "tooltip"] },
  faq: { words: ["faq", "questions", "answers"], purpose: "Objections answered before they are asked.", originals: [], kit: ["accordion"] },
  chat: { words: ["chat", "chatbot", "assistant", "copilot", "conversation", "prompt"], purpose: "The AI conversation surface: input, streamed answers, tools and sources.", originals: [], kit: ["prompt-input", "message-thread", "streaming-text", "reasoning", "tool-call", "citation", "model-picker", "suggestions"] },
  voice: { words: ["voice", "speech", "speak"], purpose: "Voice mode with a live, audio-reactive presence.", originals: [], kit: ["voice-orb", "button"] },
  dashboard: { words: ["dashboard", "settings", "admin", "console", "workspace", "usage"], purpose: "Daily work: dense, scannable, predictable.", originals: [], kit: ["tabs", "select", "menu", "switch", "tooltip", "token-meter", "toast"] },
  signup: { words: ["signup", "sign", "waitlist", "newsletter", "subscribe", "contact", "form", "demo", "book"], purpose: "Capture intent with as few fields as possible.", originals: ["liquid-distortion", "ferrofluid"], kit: ["field", "select", "checkbox", "button", "toast"] },
  cta: { words: ["cta", "closing", "download"], purpose: "One last, confident push to act.", originals: ["cloth-banner", "liquid-distortion", "ferrofluid", "shatter", "optical-glass"], kit: ["button"] },
  transition: { words: ["transition", "route", "routes", "between", "navigate"], purpose: "Carry the visitor between pages without a hard cut.", originals: ["portal-transition", "shatter"], kit: [] },
  error: { words: ["404", "error", "notfound", "missing", "lost"], purpose: "Turn a dead end into a moment, with a way back.", originals: ["shatter", "ferrofluid", "elastic-type"], kit: ["button"] },
  footer: { words: ["footer", "sitemap", "legal"], purpose: "Links, legal, a quiet sign-off.", originals: ["warped-grid", "optical-glass"], kit: [] },
};
const DEFAULTS = {
  landing: ["nav", "hero", "features", "proof", "pricing", "faq", "cta", "footer"],
  app: ["nav", "chat", "dashboard"],
  portfolio: ["nav", "hero", "showcase", "proof", "signup", "footer"],
  error: ["nav", "error"],
};
const words = text => new Set(String(text).toLowerCase().match(/[a-z0-9]+/g) ?? []);
const COST = { low: 0, medium: 1, high: 2 };

/**
 * A page brief ("landing page for an AI code-review tool: calm, premium, dark")
 * becomes a section plan: each section's job, the Original that suits it (or
 * none, on purpose), the Kit components it needs, and one install command.
 */
export function compose(brief, { sections, maxOriginals = 3, maxCost = "high" } = {}) {
  const want = words(brief);
  let roles = sections?.length ? sections.filter(r => ROLES[r]) : Object.keys(ROLES).filter(r => ROLES[r].words.some(w => want.has(w)));
  const appLike = ["app", "dashboard", "assistant", "chat", "copilot", "tool", "workspace"].some(w => want.has(w))
    && !["landing", "page", "site", "website", "launch", "marketing", "homepage"].some(w => want.has(w));
  const galleryLike = ["portfolio", "gallery", "studio", "photography", "photographer", "agency", "lookbook"].some(w => want.has(w));
  if (!sections?.length) {
    const fallback = roles.includes("error") ? DEFAULTS.error : appLike ? DEFAULTS.app : galleryLike ? DEFAULTS.portfolio : DEFAULTS.landing;
    // Sections the brief names are added to a complete page of its type.
    roles = [...new Set([...fallback, ...roles])];
    const order = Object.keys(ROLES);
    roles.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }

  // Rank every Original once against the whole brief (mood, industry), then per section by role fit.
  const ranked = new Map(suggestOriginals(brief, { limit: originals.length }).map(s => [s.slug, s]));
  const used = new Set();
  let heavy = 0;
  const plan = roles.map(role => {
    const r = ROLES[role];
    const section = { role, purpose: r.purpose, kit: r.kit.slice(), original: null };
    if (used.size >= maxOriginals || !r.originals.length) return section;
    const choices = r.originals
      .map((slug, i) => ({ slug, s: ranked.get(slug), affinity: r.originals.length - i }))
      .filter(c => c.s && !used.has(c.slug) && COST[c.s.cost] <= COST[maxCost] && !(c.s.cost === "high" && heavy >= 1))
      .map(c => ({ ...c, score: c.s.score + c.affinity * 1.5 }))
      .sort((a, b) => b.score - a.score);
    const pick = choices[0];
    // Quiet sections stay quiet unless the brief clearly asks for spectacle there.
    if (!pick || (["proof", "footer", "signup", "features"].includes(role) && pick.s.score < 2)) return section;
    used.add(pick.slug);
    if (pick.s.cost === "high") heavy++;
    section.original = {
      slug: pick.slug, name: pick.s.name, preset: pick.s.preset, cost: pick.s.cost, why: pick.s.summary,
      reasons: pick.s.reasons, avoid: pick.s.avoid, usage: pick.s.usage, studio: pick.s.studio,
    };
    return section;
  });

  const install = [...new Set(plan.flatMap(s => [s.original?.slug, ...s.kit].filter(Boolean)))];
  return {
    brief,
    sections: plan,
    install: installCommand(install),
    items: install,
    finishedSections: findSections(brief, 2),
    theme: "Call get_theme with the brand's accent colour for a matching Kit theme.",
    rules: [
      "finishedSections are whole designs that suit this brief, if any do. Read `avoid` first; if one fits, use it as that section instead of building one, leave out that section's own Original, and give it the full page width. Use at most one per page.",
      "At most one high-cost Original on screen at a time; the others pause off-screen automatically.",
      "Originals are decorative and aria-hidden: every headline, label and link stays real DOM text.",
      "Every Original has a reduced-motion state and a static fallback; nothing extra is needed for accessibility or no-WebGL devices.",
      "Sections without an Original are deliberate: restraint makes the moving ones land.",
    ],
  };
}

export const roles = Object.keys(ROLES);
export { kit };
