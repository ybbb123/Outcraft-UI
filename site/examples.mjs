import muiInit from "./mui-init-generated.mjs";
import shadcnVueDemos, { preloads as vuePreloads } from "./shadcn-vue-demos.mjs";
import motionPrimitiveDemos from "./motion-primitive-demos.mjs";
import {isNativePreview} from "./native-preview.mjs";
import { originals } from "./demos/originals/catalogue.mjs";
import baseUiDemos from "./base-ui-demos.mjs";
import radixDemos from "./radix-demos.mjs";
import novaDemos, { novaPages } from "./nova-demos.mjs";
import materialDemos from "./material-demos.mjs";
import coreDemos from "./core-package-demos.mjs";
import { shoelaceExtras } from "./shoelace-extras.mjs";
import pinnedDemos from "./pinned-demos.mjs";
import { daisyExtras } from "./daisy-extras.mjs";
import demos, { html, radix } from "./demos.mjs";
import { localizePreview } from "./preview-fixtures.mjs";
// Preserve the existing default gallery/category order independently of Featured.
export const cataloguePriority = [
  "magic-ui/animated-beam",
  "magic-ui/retro-grid",
  "magic-ui/animated-circular-progress-bar",
  "magic-ui/rainbow-button",
  "magic-ui/orbiting-circles",
  "magic-ui/interactive-grid-pattern",
  "shoelace/color-picker",
  "magic-ui/sparkles-text",
  "magic-ui/animated-list",
  "magic-ui/hyper-text",
  "magic-ui/ripple-button",
  "magic-ui/morphing-text",
  "daisy-ui/swap",
  "shadcn/accordion", "shadcn/dialog", "shadcn/slider", "shadcn/tabs",
  "shadcn/switch", "shadcn/checkbox",
  "shoelace/split-panel",
  "shadcn/carousel",
  "shadcn/resizable",
  "shadcn/command",
  "react-bits/aurora",
  "react-bits/ballpit",
  "aceternity/3d-card",
  "motion-primitives/animated-group",
];
// Each choice must be a bundled demo worth opening, not a generic UI control.
export const featured = [
  "magic-ui/globe",
  "ybc-originals/depth-deck",
  "magic-ui/dither",
  "ybc-originals/field-lens",
  "mantine/sankey-chart",
  "magic-ui/animated-beam",
  "motion-primitives/morphing-popover",
  "mantine/floating-window",
  "magic-ui/video-text",
  "magic-ui/scroll-based-velocity",
  "ybc-originals/order-board",
  "ybc-originals/waypoint-story",
];
export const featuredOrder = new Map(featured.map((id, index) => [id, index]));
const reportHtmlReady = `<script>
window.addEventListener("load", async () => {
  const styles = [...document.querySelectorAll('link[rel="stylesheet"]')];
  if (styles.some(link => !link.sheet)) return;
  const elements = [...document.querySelectorAll("*")].filter(node => node.localName.startsWith("sl-"));
  await Promise.all([...new Set(elements.map(node => node.localName))].map(name => customElements.whenDefined(name)));
  await Promise.all(elements.map(node => node.updateComplete));
  // These components have an asynchronous inner resource even after Lit renders.
  const resources = elements.filter(node => node.localName === "sl-animated-image" || node.localName === "sl-include");
  for (const node of resources) {
    if (node.isLoaded || node.querySelector("[data-include-content]")) continue;
    const loaded = await Promise.race([
      new Promise(resolve => node.addEventListener("sl-load", () => resolve(true), {once:true})),
      new Promise(resolve => node.addEventListener("sl-error", () => resolve(false), {once:true})),
      new Promise(resolve => setTimeout(() => resolve(false), 2500)),
    ]);
    if (!loaded) return;
    await node.updateComplete;
  }
  if (document.body.children.length) parent.postMessage("ybc-preview-ready", "*");
}, {once:true});
</script>`;
// The five-item publisher example exceeds a phone-sized iframe. Use daisyUI's
// own vertical layout at narrow widths, including when Compare toggles width.
const responsiveTimeline = `<style>
.timeline { margin:0; padding:0 }
.timeline:not(.timeline-vertical) .timeline-box { padding:5px 8px }
.timeline-vertical { width:min(100%,248px) }
.timeline-vertical > li { --timeline-col-start:44px; --timeline-col-end:minmax(0,1fr) }
.timeline-vertical .timeline-box { padding:4px 8px; line-height:16px }
</style><script>
const narrow = matchMedia("(max-width: 470px)");
const orient = () => document.querySelector(".timeline")?.classList.toggle("timeline-vertical", narrow.matches);
orient();
narrow.addEventListener("change", orient);
</script>`;
const base = new URL("demos/", import.meta.url).href;
export function previewVariant(row) {
  return (novaDemos[row.id] || novaPages[row.id]) ? (row.library === "shadcn-base" ? "base-nova" : "radix-nova") : row.preview.variant;
}
export function hasLocalPreview(row) { return isNativePreview(row) || Boolean(example(row)); }
export function example(row) {
  if (row.id === "material-ui/init-color-scheme-script") {
    const script=muiInit.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main data-script="'+script+'"><strong>Theme before first paint</strong><p>Saved preference · simulated in this sandbox</p><div aria-label="Saved theme"><button type="button" data-mode="light">Light</button> <button type="button" data-mode="dark">Dark</button></div><iframe title="MUI startup theme result" sandbox="allow-scripts"></iframe></main><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;font:14px system-ui;background:#fff;color:#141621}main{width:min(84vw,330px)}p{margin:4px 0 9px;color:#56576a;font-size:12px}button{font:inherit;padding:5px 11px;border:1px solid #b6b9ca;border-radius:8px;background:#fff;color:#141621}button[aria-pressed=true]{background:#2346c4;color:white}button:focus-visible{outline:2px solid #315bff;outline-offset:2px}iframe{display:block;box-sizing:border-box;width:100%;height:69px;border:1px solid #b6b9ca;border-radius:10px;margin-top:8px}</style><script type="module" src="'+base+'mui-init-fixture.mjs"></script>';
  }
  const shadcnVue = shadcnVueDemos[row.id];
  if (shadcnVue) {
    const assets = base + "shadcn-vue/";
    return '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="' +
      assets + 'frame.css">' + vuePreloads.files.map((file,i) =>
        vuePreloads.hints[shadcnVue] & (1 << i) ? '<link rel="modulepreload" href="' + assets + file + '">' : '').join('') +
      '<div id="root"></div><script type="module" src="' +
      assets + shadcnVue + '.mjs"></script>';
  }
  if (row.library === "ybc-originals" && Object.hasOwn(originals,row.name)) {
    const root = base + "originals/";
    return '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="' +
      root + 'effects.css"><div id="root" data-effect="' + row.name +
      '"></div><script type="module" src="' + root + 'effects.mjs"></script>';
  }
  const baseUi = baseUiDemos[row.id];
  if (baseUi) {
    const assets = base + "base-ui/";
    return '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="' +
      assets + 'frame.css"><div id="root"></div><script type="module" src="' +
      assets + baseUi + '.mjs"></script>';
  }
  const page = novaPages[row.id];
  if (page) {
    return '<!doctype html><html class="style-nova"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="' +
      base + 'nova-pages/' + (/\/(login|signup)-/.test(row.id) ? 'frame.css' : row.id === 'shadcn/preview-03' ? 'showcase.css' : /\/preview(?:-02)?$/.test(row.id) ? 'boards.css' : 'pages.css') + '"><div id="root"></div><script type="module" src="' +
      base + 'nova-pages/' + page + '.mjs"></script>';
  }
  const nova = novaDemos[row.id];
  if (nova) {
    return '<!doctype html><html class="style-nova"><meta charset="utf-8"><link rel="stylesheet" href="' +
      base + 'nova/frame.css"><div id="root"></div><script type="module" src="' +
      base + 'nova/' + nova + '.mjs"></script>';
  }
  const core = coreDemos[row.id];
  if (core) {
    const root = base + "core/";
    return '<!doctype html><meta charset="utf-8">' +
      core.style.map(css => '<link rel="stylesheet" href="' + root + css + '">').join('') +
      '<div id="root"></div><script type="module" src="' + root + core.js + '"></script>';
  }
  const pinned = pinnedDemos[row.id] ?? materialDemos[row.id] ?? radixDemos[row.id] ?? motionPrimitiveDemos[row.id];
  if (pinned) {
    const root = base + "pinned/";
    return '<!doctype html><meta charset="utf-8">' +
      pinned.css.map(css => '<link rel="stylesheet" href="' + root + css + '">').join('') +
      (pinned.preload ?? []).map(file => '<link rel="modulepreload" href="' + root + file + '">').join('') +
      '<div id="root"></div><script type="module" src="' + root + pinned.js + '"></script>';
  }
  if (row.library === "shadcn" && radix.includes(row.name)) {
    return '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="' +
      base + 'shadcn.css"><div id="root"></div><script type="module" src="' +
      base + 'shadcn-' + row.name + '.mjs"></script>';
  }
  const markup = html[row.id] ?? daisyExtras[row.id] ?? shoelaceExtras[row.id];
  if (markup) {
    const assets =
      row.id === "shoelace/color-picker"
        ? '<link rel="stylesheet" href="' + base + 'sl/themes/light.css">' +
          '<script type="module" src="' + base + 'color-picker.mjs"></script>'
        : row.library === "shoelace"
        ? '<link rel="stylesheet" href="' +
          base +
          'sl/themes/light.css"><script type="module" data-shoelace="' +
          base +
          'sl/" src="' +
          base +
          'sl/shoelace-autoloader.js"></script>'
        : row.id === "daisy-ui/timeline"
        ? '<link rel="stylesheet" href="' + base + 'timeline.css">'
        : '<link rel="stylesheet" href="' +
          base +
          'utilities.css"><link rel="stylesheet" href="' +
          base +
          'daisy.css">' + (row.id === "daisy-ui/calendar" ? '<script type="module" src="' + base + 'cally.mjs"></script>' : "");
    return (
      '<!doctype html><meta charset="utf-8">' +
      assets +
      "<style>body{margin:0;min-height:100dvh;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:8px;align-items:center;font:14px system-ui;padding:16px;box-sizing:border-box}body>sl-color-picker{--grid-width:min(77vw,260px);--grid-height:clamp(64px,calc(100dvh - 152px),160px)}body>sl-divider,body>sl-progress-bar,body>sl-skeleton,body>sl-split-panel,body>sl-animated-image{width:100%}sl-animated-image::part(image){max-width:100%}img{max-width:100%}</style>" +
      (row.id === "shoelace/color-picker"
        ? '<sl-color-picker inline label="Choose a color" value="#5941CE"></sl-color-picker>'
        : localizePreview(row.id, markup)) +
      (row.id === "daisy-ui/timeline" ? responsiveTimeline : "") +
      reportHtmlReady
    );
  }
  if (row.library !== "magic-ui" || !demos.has(row.name)) return null;
  return (
    '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="' +
    base +
    'style.css">' +
    (row.id === "magic-ui/animated-beam"
      ? '<style>#root > div{height:100dvh;padding:clamp(18px,8vw,40px)}#root > div > div{gap:8px;max-height:min(76dvh,202px)}</style>'
      : row.id === "magic-ui/animated-list"
        ? '<style>#root > div{height:min(100dvh,500px);max-width:440px;padding:20px 12px}</style>'
        : row.id === "magic-ui/globe" || row.id === "magic-ui/dither"
          // The gallery already swaps from captured artwork after the draw signal.
          // A second fade inside the iframe briefly exposes an unlit background.
          ? '<style>#root canvas{transition:none}</style>'
          : "") +
    '<div id="root"></div><script type="module" src="' +
    base +
    row.name +
    '.mjs"></script>'
  );
}
