import previewAssets from "./preview-assets.mjs";
import { hasExactInspectorArt, posterFor, warmCategoryPosters } from "./poster-frame.mjs";
import { createSearch, unpackGalleryBrowse } from "./lib/search.mjs";
import { readCompareLink, resolveCompareLink, compareLinkParams } from "./lib/compare-link.mjs";
import { previewDock, pinPreview } from "./preview-dock.mjs";

const byId = (id) => document.getElementById(id);
const searchInput = byId("query");
const cards = byId("cards");
const defaultPanel = byId("panel");
const defaultPanelContent = byId("panel-content");
let panel = defaultPanel;
let panelContent = defaultPanelContent;
let activeDock, deferredGalleryRender;
const galleryDocks = new WeakMap();
const filters = ["library", "framework", "license", "kind"];
import { browseOrder } from "./browse-order.mjs";
import { responsiveArt } from "./preview-art.mjs";
const mcpUrl = "https://ybc-ui-components.vercel.app/mcp";
const filterLabels = {
  library: "All libraries",
  framework: "All frameworks",
  license: "All licenses",
  kind: "All types",
};

let registry;
let indexed;
let indexedCount;
let indexedLibraries;
let detailFiles;
const detailRequests = new Map();
const compareTipKey = "outcraft.compare-spotlight.v2";
let compareTipSeen = false;
let disposeCompareTip;
let alternativeDetailsObserver;
try { compareTipSeen = localStorage.getItem(compareTipKey) === "seen"; } catch {}

let category = "";
let pageOffset = 0;
let useSemanticForResults = false;
let activeId = "";
let activeComparison = null;
let wordfile;
let modelLoad;
let timer;
let galleryScroll;
let wheelModuleLoading = false;
const smoothWheelMedia = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");

function refreshGalleryScroll() {
  const enabled = smoothWheelMedia.matches && !navigator.connection?.saveData &&
    new URLSearchParams(location.search).get("scroll") !== "native";
  if (!enabled) {
    galleryScroll?.destroy();
    galleryScroll = undefined;
    return;
  }
  if (galleryScroll || wheelModuleLoading) return;
  wheelModuleLoading = true;
  import("./gallery-scroll.mjs").then(({ connectGalleryScroll }) => {
    if (smoothWheelMedia.matches && !navigator.connection?.saveData)
      galleryScroll = connectGalleryScroll({ get open() { return panel.open; } });
  }).catch(() => { /* Native scrolling remains fully usable. */ }).finally(() => {
    wheelModuleLoading = false;
  });
}

function startGalleryScroll() {
  smoothWheelMedia.addEventListener("change", refreshGalleryScroll);
  navigator.connection?.addEventListener("change", refreshGalleryScroll);
  // Keep the rendering of the first cards and live demos on the fast path.
  if ("requestIdleCallback" in window) requestIdleCallback(refreshGalleryScroll, { timeout: 900 });
  else setTimeout(refreshGalleryScroll, 200);
}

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

function outbound(value, label, style = "text", iconName) {
  const url = safeUrl(value);
  if (!url) return null;
  const link = element("a", style, label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  if (iconName) link.append(icon(iconName));
  return link;
}

function append(parent, ...nodes) {
  parent.append(...nodes.filter(Boolean));
}

import { icons } from "./icons.mjs";
import { cataloguePriority, example, featured, featuredOrder, previewVariant } from "./examples.mjs";
import { createNativePreview, isNativePreview } from "./native-preview.mjs";
import thumbnailManifest, { galleryCanvasStills } from "./thumbnail-manifest.mjs";
const icon = (name) => {
  const span = element("span", "icon");
  span.innerHTML = `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  return span;
};
for (const node of document.querySelectorAll("[data-icon]"))
  node.append(icon(node.dataset.icon));
const browseRail = byId("browse-navigation");
const categoryRail = byId("categories");
const railBack = document.querySelector(".rail-back");
const railNext = document.querySelector(".rail-next");
const railMedia = matchMedia("(max-width: 940px)");
function updateBrowseRail() {
  const active = railMedia.matches;
  const left = browseRail.scrollLeft;
  const end = browseRail.scrollWidth - browseRail.clientWidth;
  for (const [arrow, hidden] of [[railBack, !active || left < 2], [railNext, !active || left > end - 2]]) {
    if (hidden && !arrow.hidden && document.activeElement === arrow) {
      const options = [...browseRail.querySelectorAll("nav button")].filter(button => button.getClientRects().length);
      const index = arrow === railBack ? 0 : options.length - 1;
      options[index]?.focus({ preventScroll: true });
    }
    arrow.hidden = hidden;
  }
}
browseRail.addEventListener("scroll", updateBrowseRail, { passive: true });
const railLayout = new ResizeObserver(updateBrowseRail);
railLayout.observe(browseRail);
railLayout.observe(categoryRail);
railMedia.addEventListener("change", updateBrowseRail);
for (const [arrow, dir] of [[railBack, -1], [railNext, 1]]) {
  arrow.addEventListener("click", () => browseRail.scrollBy({
    left: dir * Math.max(150, browseRail.clientWidth - 88),
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  }));
}


// One local-only, non-modal invitation after 10 seconds of foreground browsing.
const starStorage = "outcraft.star-support.v1.";
function starRead(key) { try { return localStorage.getItem(starStorage + key) === "1"; } catch { return false; } }
function starWrite(key) { try { localStorage.setItem(starStorage + key, "1"); } catch {} }
let starPromptSeen = starRead("prompt") || starRead("banner"), starLinkClicked = starRead("clicked");
let starCopyShown = false, starPromptTimer, starVisibleSince = null, starDelayRemaining = 10000;
const starPrompt = byId("star-prompt");
function dismissStarPrompt() { starPrompt.hidden = true; }
byId("star-prompt-close").addEventListener("click", dismissStarPrompt);
function pauseStarPrompt() {
  clearTimeout(starPromptTimer);
  if (starVisibleSince !== null) {
    starDelayRemaining = Math.max(0, starDelayRemaining - (performance.now() - starVisibleSince));
    starVisibleSince = null;
  }
}
function scheduleStarPrompt() {
  pauseStarPrompt();
  if (starPromptSeen || starLinkClicked || document.hidden) return;
  const delay = starDelayRemaining > 0 ? starDelayRemaining : 1500;
  starVisibleSince = performance.now();
  starPromptTimer = setTimeout(() => {
    pauseStarPrompt();
    if (document.hidden || starPromptSeen || starLinkClicked) return;
    if (starRead("prompt") || starRead("banner") || starRead("clicked")) {
      starPromptSeen = true;
      return;
    }
    // Do not interrupt a preview, filter selection, or active text entry.
    if (starDelayRemaining > 0 || panel.open || !byId("filters").hidden ||
        document.activeElement?.matches("input,textarea,select,[contenteditable='true']")) {
      scheduleStarPrompt();
      return;
    }
    starPromptSeen = true;
    starWrite("prompt");
    starPrompt.hidden = false;
  }, delay);
}
document.addEventListener("visibilitychange", scheduleStarPrompt);
scheduleStarPrompt();
document.addEventListener("click", event => {
  if (!event.target.closest?.("[data-star-link]")) return;
  starLinkClicked = true;
  starWrite("clicked");
  pauseStarPrompt();
  dismissStarPrompt();
  document.querySelectorAll(".star-copy-note").forEach(node => node.remove());
});
function starAfterCopy(wrapper) {
  if (!activeId || starLinkClicked || starCopyShown || !wrapper.isConnected) return;
  starCopyShown = true;
  const note = element("div", "star-copy-note");
  note.append(element("span", "", "Saved you some time?"));
  const link = outbound("https://github.com/ybbb123/Outcraft-UI", "Please drop us a star! 🥺", "star-inline-link");
  link.dataset.starLink = "";
  note.append(link);
  wrapper.after(note);
}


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
// Publisher names remain visible; these are local catalogue marks, not replicas
// of brand logos. Avoid third-party requests before a preview has even loaded.
const libraryMarks = new Map([
  ["shadcn",["UI","neutral"]], ["shadcn-base",["B","neutral"]], ["shadcn-vue",["V","green"]],
  ["shadcn-svelte",["S","orange"]], ["radix",["R","purple"]], ["radix-themes",["RT","purple"]],
  ["magic-ui",["M","purple"]], ["react-bits",["RB","orange"]], ["motion-primitives",["MP","purple"]],
  ["chakra",["C","green"]], ["mantine",["M","blue"]], ["material-ui",["MU","blue"]],
  ["base-ui",["BU","neutral"]], ["headless-ui",["H","blue"]], ["shoelace",["SL","blue"]],
  ["daisy-ui",["D","green"]], ["nuxt-ui",["N","green"]], ["react-aria",["RA","orange"]],
  ["animate-ui",["A","purple"]], ["kibo-ui",["K","neutral"]], ["cult-ui",["CU","neutral"]],
  ["coss-ui",["CO","orange"]], ["animata",["AN","purple"]],
]);
function logo(lib) {
  if (lib.id === "ybc-originals") {
    const img = element("img", "logo");
    img.alt = "";
    img.src = new URL("favicon.svg", import.meta.url);
    return img;
  }
  const [label, tone] = libraryMarks.get(lib.id) ?? [
    lib.name.match(/[A-Za-z0-9]/)?.[0]?.toUpperCase() || "•", "neutral",
  ];
  const badge = element("span", "logo library-mark", label);
  badge.dataset.tone = tone;
  badge.setAttribute("aria-hidden", "true");
  return badge;
}
// Paint the exact reviewed publisher marks from one lossless, local sheet.
// Order is filenames in scripts/pack-library-logos.py.
const sidebarAtlasLabels = [
  "animata","base-ui","chakra","coss-ui","cult-ui","daisy-ui","headless-ui",
  "kibo-ui","magic-ui","mantine","material-ui","motion-primitives","nuxt-ui",
  "radix","react-aria","shadcn-svelte","shadcn-vue","shadcn","shoelace",
];
const sidebarAtlasAliases = { "radix-themes": "radix", "shadcn-base": "shadcn" };
function librarySidebarLogo(lib) {
  if (lib.id === "ybc-originals") {
    const image = logo(lib);
    image.classList.add("library-publisher-logo");
    image.loading = "lazy";
    image.fetchPriority = "low";
    return image;
  }
  const tile = sidebarAtlasLabels.indexOf(sidebarAtlasAliases[lib.id] ?? lib.id);
  if (tile < 0) return logo(lib);
  const mark = element("span", "logo library-publisher-logo library-logo-atlas");
  mark.setAttribute("aria-hidden", "true");
  mark.style.backgroundPosition = `-${(tile % 5) * 17}px -${Math.floor(tile / 5) * 17}px`;
  return mark;
}
const demoRoot = new URL("demos/", import.meta.url).href;
function seedRuntimeRequests(sample) {
  const entry = sample.match(/<script type="module"[^>]* src="([^"]+\.mjs)"/)?.[1];
  if (!entry?.startsWith(demoRoot) || !Array.isArray(previewAssets)) return sample;
  const files = previewAssets[1][previewAssets[0][entry.slice(demoRoot.length)]];
  if (!files?.length) return sample;
  const links = files.map(file => '<link rel="modulepreload" href="' + demoRoot + file + '">').join("");
  return sample.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + links);
}
function frame(row, sample) {
  const view = element("iframe");
  view.title = row.title + " · " + registry.libraries.get(row.library).name;
  view.referrerPolicy = "no-referrer";
  view.setAttribute("sandbox", "allow-scripts");
  view.srcdoc = seedRuntimeRequests(sample);
  if (row.library === "magic-ui") view.className = "magic";
  return view;
}

const localPreviews = new WeakMap();
window.addEventListener("message", (event) => {
  if (event.origin === "null" && event.data === "ybc-preview-ready")
    localPreviews.get(event.source)?.();
});

// Visible previews win. After the visitor actually scrolls, keep a small
// runway in the current direction and retain recent frames across reversals.
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const compactPreviewBudget = matchMedia("(max-width: 635px)");
const visibleStages = new Map();
const nearbyStages = new Set();
const automaticStages = new Set();
let scheduledPreviews = false;
let scrollFrame = 0;
let lastScrollY = scrollY;
let travel = 0;
let scrollDirection = 0;
let pauseTimer;
let pauseReady = false;
let gentleAdvance = false;
let rapidScroll = false;
let settleFrame = 0;
let scrollGeneration = 0;

function categoryOverview() {
  return Boolean(category && !searchInput.value.trim() && !savedOnly);
}

function scheduleVisiblePreviews() {
  if (scheduledPreviews) return;
  scheduledPreviews = true;
  queueMicrotask(() => {
    scheduledPreviews = false;
    if (cards.classList.contains("list") || document.hidden || panel.open) return;
    const compact = compactPreviewBudget.matches;
    const connection = navigator.connection;
    const constrained = connection?.saveData || /^(?:slow-)?2g$|^3g$/.test(connection?.effectiveType ?? "") ||
      (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4);
    const capacity = constrained ? (compact ? 2 : 4) : (compact ? 4 : 8);
    const visible = [...visibleStages].sort((a, b) => b[1] - a[1]);
    // Still artwork is cheap enough to keep flowing during a flick. Heavy
    // script-only frames wait for the landing; preload only the nearest
    // small strip of exact artwork ahead of the current viewport.
    for (const [preview] of visible) preview.requestArt?.(true);
    if (rapidScroll) {
      if (!navigator.connection?.saveData) {
        const art = [];
        for (const preview of nearbyStages) {
          if (!preview.requestArt || visibleStages.has(preview)) continue;
          const rect = preview.getBoundingClientRect();
          const distance = scrollDirection > 0 ? rect.top - innerHeight : -rect.bottom;
          if (distance >= 0 && distance <= 1150) art.push({preview, distance});
        }
        art.sort((a,b) => a.distance - b.distance);
        for (const {preview} of art.slice(0, compact ? 2 : 4)) preview.requestArt();
      }
      return;
    }
    const ahead = [];
    if (scrollDirection) {
      for (const preview of nearbyStages) {
        if (visibleStages.has(preview) || (!pauseReady && !gentleAdvance && !preview.requestArt)) continue;
        const rect = preview.getBoundingClientRect();
        const distance = scrollDirection > 0 ? rect.top - innerHeight : -rect.bottom;
        if (distance >= -16 && distance <= innerHeight * 1.3) ahead.push({ preview, distance });
      }
      ahead.sort((a, b) => a.distance - b.distance);
      if (!navigator.connection?.saveData)
        for (const { preview } of ahead.slice(0, compact ? 2 : 5)) preview.requestArt?.();
    }

    let pending = [...automaticStages].filter(stage => stage.classList.contains("loading-preview")).length;
    // Coalesce boots on all entry points. A wide screen can keep more
    // residents warm, but shouldn't boot eight independent runtimes at once.
    const maxPending = constrained ? 1 : compact ? 2 : 3;
    for (const [preview] of visible) {
      if (!preview.canAutoMount()) continue;
      if (pending >= maxPending) {
        const trailing = [...automaticStages].find(stage => !visibleStages.has(stage) &&
          stage.classList.contains("loading-preview") && !stage.contains(document.activeElement));
        if (!trailing) break;
        trailing.unmount();
        pending--;
      }
      if (automaticStages.size >= capacity) {
        // Retain nearby frames for quick reversals unless they would starve a
        // visible card. Never steal focus from a sandbox the visitor is using.
        const idle = [...automaticStages].find(stage =>
          !visibleStages.has(stage) && !stage.contains(document.activeElement),
        );
        idle?.unmount();
      }
      if (automaticStages.size < capacity) {
        preview.mount(true);
        pending++;
      }
    }

    if (!scrollDirection || !(pauseReady || gentleAdvance) || motionPreference.matches ||
        constrained || automaticStages.size >= capacity ||
        [...automaticStages].some(stage => stage.classList.contains("loading-preview"))) return;
    const warmed = ahead.filter(({ preview }) => automaticStages.has(preview)).length;
    if (warmed >= 1) return;
    // One upcoming frame can start during steady scrolling, not just when
    // the visitor has already stopped. Never compete with a visible load.
    const next = ahead.find(({ preview }) => preview.canAutoMount());
    if (next) {
      pauseReady = false;
      next.preview.mount(true);
    }
  });
}

const observer = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (!target.isConnected) continue;
      clearTimeout(target.release);
      if (isIntersecting && intersectionRatio > 0) {
        // The runway reservation has now been used. After it leaves view
        // again this frame should age out normally, not fill the warm budget.
        target.warming = false;
        visibleStages.set(target, intersectionRatio);
        if (target.dataset.started && !panel.open) target.mount();
      } else {
        visibleStages.delete(target);
        if (target.classList.contains("ready-preview") || target.classList.contains("loading-preview"))
          target.release = setTimeout(() => {
            if (target !== activeDock?.stage && !visibleStages.has(target) && !target.contains(document.activeElement)) {
              // Warm frames are retained until their runway is out of range.
              if (!nearbyStages.has(target) || !target.warming) target.unmount();
            }
          }, scrollDirection && target.classList.contains("ready-preview") ? 850 : 100);
      }
    }
    scheduleVisiblePreviews();
  },
  { threshold: [0, .01, .5, 1] },
);

const runway = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!target.isConnected) continue;
    if (isIntersecting) nearbyStages.add(target);
    else {
      nearbyStages.delete(target);
      if (target !== activeDock?.stage && target.warming && !visibleStages.has(target) && !target.contains(document.activeElement)) {
        target.unmount();
      }
    }
  }
  scheduleVisiblePreviews();
}, { rootMargin: "1150px 0px" });

window.addEventListener("scroll", () => {
  scrollGeneration++;
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    if (!registry || cards.classList.contains("list")) {
      lastScrollY = scrollY;
      return;
    }
    const dy = scrollY - lastScrollY;
    lastScrollY = scrollY;
    travel += Math.abs(dy);
    if (Math.abs(dy) >= 2 && travel >= 60) scrollDirection = Math.sign(dy);
    if (!scrollDirection) return;
    pauseReady = false;
    const rapid = Math.abs(dy) > 130;
    gentleAdvance = Math.abs(dy) >= 2 && Math.abs(dy) <= 65 && !rapidScroll;
    if (rapid || rapidScroll) {
      rapidScroll = true;
      const epoch = scrollGeneration;
      cancelAnimationFrame(settleFrame);
      // A drag or fling can land anywhere. Resume on the first two quiet
      // frames instead of imposing a fixed 150 ms delay after landing.
      settleFrame = requestAnimationFrame(() => {
        if (epoch !== scrollGeneration) return;
        rapidScroll = false;
        scheduleVisiblePreviews();
      });
    }
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(() => {
      rapidScroll = false;
      pauseReady = true;
      scheduleVisiblePreviews();
    }, rapid ? 130 : 320);
    scheduleVisiblePreviews();
  });
}, { passive: true });
document.addEventListener("visibilitychange", scheduleVisiblePreviews);
navigator.connection?.addEventListener?.("change", scheduleVisiblePreviews);

motionPreference.addEventListener("change", () => {
  for (const stage of automaticStages)
    if (stage !== activeDock?.stage && !stage.auto()) stage.unmount?.();
  for (const stage of document.querySelectorAll(".bundled-preview")) stage.syncFallback?.();
  scheduleVisiblePreviews();
});
compactPreviewBudget.addEventListener("change", () => {
  if (compactPreviewBudget.matches) {
    for (const stage of [...automaticStages].slice(4)) {
      if (stage !== activeDock?.stage && !stage.contains(document.activeElement)) stage.unmount?.();
    }
  }
  scheduleVisiblePreviews();
});

// The poster sheets were captured in actual 512×288 iframes. Fit that same
// canvas into each live gallery tile so type, layout and responsive breakpoints
// don't change at the hand-off. Inspectors keep their true viewport.
function fitPosterCanvas(target, width = target.clientWidth, height = target.clientHeight) {
  if (width && height) target.style.setProperty("--poster-canvas-fit", Math.min(width / 512, height / 288));
}
const posterCanvas = new ResizeObserver(entries => {
  for (const { target, contentRect } of entries)
    fitPosterCanvas(target, contentRect.width, contentRect.height);
});

const categoryCanvasStills = Object.freeze({
  "magic-ui/retro-grid": "retro-grid-canvas.webp",
  "shoelace/color-picker": "color-picker-canvas.webp",
  "magic-ui/globe": "magic-ui--globe-featured-canvas.webp",
  "magic-ui/dither": "magic-ui--dither-featured-canvas.webp",
  "ybc-originals/field-lens": "ybc-originals--field-lens-featured-canvas.webp",
});

function stage(row, detail = false, initial = null, mode = "") {
  const area = initial ?? element("div", "stage");
  const booted = initial?.querySelector("iframe[data-entry-live]");
  // Search results and paginated cards need artwork now; the opaque HTML
  // document is only needed for the small set of frames we actually mount.
  const native = isNativePreview(row);
  const lib = registry.libraries.get(row.library);
  const category = !detail && categoryOverview();
  const categoryCanvasStill = category && categoryCanvasStills[row.id];
  const thumbnail = !detail && (categoryCanvasStill || thumbnailManifest[row.id]);
  const galleryStill = !detail && (Boolean(categoryCanvasStill) || galleryCanvasStills.includes(row.id));
  const galleryPoster = !detail && !initial && !galleryStill && !responsiveArt[row.id] && posterFor(row.id, area, true, category);
  const exactInspector = mode === "inspector" && !native && hasExactInspectorArt(row.id);
  const fitsPoster = Boolean((galleryPoster || galleryStill || exactInspector) && !native);
  area.classList.add("bundled-preview");
  const fallback = element("div", "cover");
  const state = element("span", "preview-status");
  state.setAttribute("role", "status");
  const description = element("p", "", row.description || row.framework + " · " + row.category);
  let current, timer;
  let failed = false;
  const launch = button("Play demo", () => {
    failed = false;
    area.dataset.started = "true";
    area.mount();
  }, "panels-top-left");
  if (thumbnail && !initial && !galleryPoster) {
    if (!detail && row.id === "daisy-ui/timeline") {
      area.dataset.previewTimeline = "";
      for (const size of ["wide", "narrow"]) {
        const art = element("img", "preview-still timeline-" + size);
        art.alt = "";
        art.decoding = "async";
        art.loading = "lazy";
        art.src = new URL("thumbnails/timeline-stable-" + size + ".webp", import.meta.url);
        area.prepend(art);
      }
      area.classList.add("has-preview-still");
    } else {
      const still = element("img", galleryStill ? "preview-still canvas-still" : "preview-still");
      still.src = new URL("thumbnails/" + thumbnail, import.meta.url);
      still.alt = "";
      still.decoding = "async";
      still.loading = detail ? "eager" : "lazy";
      if (!detail) {
        still.fetchPriority = "low";
        area.requestArt = (urgent = false) => {
          still.loading = "eager";
          if (urgent) {
            still.fetchPriority = "high";
            delete area.requestArt;
          }
        };
      }
      still.addEventListener("load", () => area.classList.add("has-preview-still"), { once: true });
      still.addEventListener("error", () => still.remove(), { once: true });
      const sources = responsiveArt[row.id];
      if (sources && !detail) {
        const picture = element("picture");
        for (const [media, filename] of sources) {
          const source = element("source");
          source.media = media;
          source.srcset = new URL("thumbnails/" + filename, import.meta.url);
          picture.append(source);
        }
        picture.append(still);
        still.dataset.fit = row.name;
        area.prepend(picture);
      } else area.prepend(still);
    }
  } else if (!initial) {
    const showPoster = detail
      ? exactInspector && posterFor(row.id, area, true, false, true)
      : galleryPoster || posterFor(row.id, area);
    if (showPoster) {
      area.requestArt = (urgent) => {
        if (urgent) delete area.requestArt;
        showPoster(urgent);
      };
      if (detail) queueMicrotask(() => area.requestArt?.());
    }
  }
  const staticControl = row.library !== "magic-ui" &&
    !/animat|marquee|spin|progress|skeleton|carousel|transition/i.test(row.name);
  area.auto = () => staticControl || !motionPreference.matches;
  area.canAutoMount = () => area.auto() && !current && !failed && area.isConnected;
  const syncFallback = () => {
    launch.hidden = !failed && area.auto();
    state.textContent = failed ? "The local preview couldn't start."
      : area.auto() ? "Preparing live preview…" : "";
  };
  area.syncFallback = syncFallback;
  area.dockViewport = () => !failed && fitsPoster ? [512, 288] : undefined;
  syncFallback();
  fallback.append(logo(lib), description, launch, state);
  area.append(fallback);

  area.unmount = () => {
    if (automaticStages.delete(area)) scheduleVisiblePreviews();
    area.warming = false;
    clearTimeout(timer);
    if (current?.contentWindow) localPreviews.delete(current.contentWindow);
    current?.dispose?.();
    current?.remove();
    if (fitsPoster) posterCanvas.unobserve(area);
    current = undefined;
    area.classList.remove("loading-preview", "ready-preview");
    area.classList.toggle("failed-preview", failed);
    launch.disabled = false;
    syncFallback();
  };

  const track = (view, automatic) => {
    current = view;
    if (automatic && !detail) {
      automaticStages.add(area);
      area.warming = !visibleStages.has(area);
    }
    launch.disabled = true;
    state.textContent = "Loading preview…";
    area.classList.remove("failed-preview");
    area.classList.add("loading-preview");
    const ready = () => {
      if (current !== view || !view.isConnected) return;
      clearTimeout(timer);
      view.classList.add("ready");
      area.classList.remove("loading-preview");
      area.classList.add("ready-preview");
      state.textContent = "";
      if (automatic && !detail) scheduleVisiblePreviews();
    };
    const fail = () => {
      if (current !== view) return;
      failed = true;
      area.unmount();
      launch.textContent = "Retry preview";
      launch.hidden = false;
    };
    if (!view.isConnected) area.append(view);
    // A user-selected preview can safely wait behind its decoded artwork on
    // a slow connection. Keep the shorter timeout for automatic gallery work.
    timer = setTimeout(fail, detail ? 15000 : 7000);
    if (view.classList.contains("ready")) ready();
    else if (native) view.prepare().then(ready, fail);
    else if (view.contentWindow) localPreviews.set(view.contentWindow, () => {
      localPreviews.delete(view.contentWindow);
      clearTimeout(timer);
      requestAnimationFrame(ready);
    });
  };
  area.mount = (automatic = false) => {
    if (!area.isConnected || current || failed ||
        (!detail && cards.classList.contains("list"))) return;
    const view = native ? createNativePreview(row) : frame(row, example(row));
    if (view) {
      if (fitsPoster) {
        view.classList.add("poster-canvas");
        fitPosterCanvas(area);
        posterCanvas.observe(area);
      }
      track(view, automatic);
    }
  };

  if (booted) {
    booted.title = row.title + " · " + lib.name;
    booted.removeAttribute("tabindex");
    track(booted, true);
  }
  if (detail && area.auto()) queueMicrotask(() => area.mount());
  else if (!detail) {
    runway.observe(area);
    observer.observe(area);
  }
  return area;
}
const alternativeText = ({publisher, title}) => `Original alternative to ${publisher} · ${title}`;

function card({ row, variants, originalAlternative }, initial = null) {
  const item = initial ?? element("article");
  const preview = stage(row, false, initial?.querySelector(".stage"));
  const dock = previewDock(preview, initial?.querySelector(".preview-slot"));
  galleryDocks.set(item, dock);
  item.dataset.previewEntry = row.id;
  wireInspector(dock.dialog);
  const title = button(row.title, () => showComponent(row.id, "preview", originalAlternative, dock));
  title.className = "title";
  title.title = row.title;
  const info = element("div", "info");
  const text = element("div", "label");
  const library = registry.libraries.get(row.library).name;
  const subtitle = element("div", "sub");
  const publisher = element("span", "publisher-name", library);
  if (previewVariant(row)?.startsWith("new-york")) publisher.textContent += " · New York";
  publisher.title = publisher.textContent;
  subtitle.append(publisher);
  if (variants.length > 1) {
    const compare = button("Compare " + variants.length, () => showComponent(row.id, "compare", originalAlternative, dock));
    compare.className = "extra";
    compare.setAttribute("aria-label", `Compare ${variants.length} implementations of ${row.title}`);
    subtitle.append(compare);
  }
  text.append(title, subtitle);
  if (originalAlternative) text.append(element("p", "original-alternative", alternativeText(originalAlternative)));
  const save = button(
    "",
    () => {
      if (saved.has(row.id)) saved.delete(row.id);
      else saved.add(row.id);
      try {
        localStorage.setItem("saved", JSON.stringify([...saved]));
      } catch {}
      save.setAttribute("aria-pressed", saved.has(row.id));
      byId("savedCount").textContent = localSavedCount();
      if (savedOnly) render();
    },
    "bookmark",
  );
  save.className = "icon-control";
  save.setAttribute("aria-label", "Save " + row.title);
  save.setAttribute("aria-pressed", saved.has(row.id));
  const expand = button("", () => showComponent(row.id, "preview", originalAlternative, dock), "expand");
  expand.className = "icon-control";
  expand.setAttribute("aria-label", "Inspect " + row.title);
  info.append(text, save, expand);
  if (initial) {
    item.querySelector(".info").replaceWith(info);
    item.classList.remove("first-look");
    item.removeAttribute("aria-hidden");
  } else {
    item.append(dock.cell, info);
  }
  return item;
}
function localSavedCount() {
  return [...saved].filter(id => registry.items.has(id)).length;
}
function countLabel(count, label) {
  const plural = label.endsWith("y") ? label.slice(0, -1) + "ies" : label + "s";
  return `${count.toLocaleString("en")} ${count === 1 ? label : plural}`;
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
    ...compareLinkParams(activeId, activeComparison),
    saved: savedOnly ? "1" : "",
  })) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  history.replaceState(null, "", url);
}

function renderScope(selected, query) {
  const scope = byId("scope");
  scope.replaceChildren();
  function chip(label, remove) {
    const control = button(label, () => {
      remove();
      render();
      (scope.firstElementChild ?? searchInput).focus();
    });
    control.append(icon("x"));
    control.setAttribute("aria-label", "Remove " + label);
    scope.append(control);
  }
  if (savedOnly && query) chip("Saved", () => { savedOnly = false; });
  if (category && query) chip(category, () => { category = ""; });
  for (const key of filters) {
    if (selected[key]) chip(byId(key).selectedOptions[0].text, () => { byId(key).value = ""; });
  }
  scope.hidden = !scope.childElementCount;
  if (!scope.hidden && query) {
    const all = button("Search all", () => {
      savedOnly = false;
      byId("reset-filters").click();
      searchInput.focus();
    });
    all.className = "text";
    scope.append(all);
  }
}

let visibleResultKey;
function render(reset = true) {
  if (!registry) return;
  // Early semantic ranking or other background data must not disconnect a
  // native dialog while it is showing a real component from its card.
  if (activeDock && panel.open) {
    deferredGalleryRender = Boolean(deferredGalleryRender || reset);
    return;
  }
  loadSearchModel();
  if (reset) {
    galleryScroll?.reset();
    pageOffset = 0;
    // Page offsets are only valid for the ranking used to render page one.
    useSemanticForResults = Boolean(registry.model);
    if (window.scrollY > 180 && !panel.open) window.scrollTo(0, 0);
  }
  const selected = getFilters();
  const query = searchInput.value.trim();
  const scopedFilters = filters.filter(key => selected[key]);
  const browsingAll = !query && !category && !savedOnly && !scopedFilters.length;
  byId("catalogue-intro").hidden = !browsingAll;
  const found = registry.find({
    query,
    category: category === "Featured" ? "" : category,
    ...selected,
    limit: 24,
    offset: pageOffset,
    semantic: useSemanticForResults,
    saved:
      category === "Featured" ? new Set(featured) : savedOnly ? saved : null,
    group: !savedOnly,
    browseOrder: category === "Featured" ? featuredOrder : browsingAll ? browseOrder : undefined,
  });
  byId("savedCount").textContent = localSavedCount();
  byId("saved").classList.toggle("active", savedOnly);
  document
    .querySelector(".all")
    .classList.toggle("active", !category && !savedOnly && !selected.library);
  for (const b of byId("libraries").children)
    b.classList.toggle("active", b.dataset.id === selected.library);
  byId("filter").classList.toggle("on", Object.values(selected).some(Boolean));
  if (reset) renderScope(selected, query);
  document.querySelector("kbd").hidden = !!query;
  const resultKey = JSON.stringify([
    category, query, selected, savedOnly,
    found.hits.map(({row, variants, originalAlternative, tier}) =>
      [row.id, variants, originalAlternative, tier]),
  ]);
  const retainCards = reset && resultKey === visibleResultKey;
  visibleResultKey = reset ? resultKey : undefined;
  const adopted = [];
  if (reset && !retainCards && browsingAll && !motionPreference.matches) {
    for (const node of cards.children) {
      if (!node.classList.contains("first-look") ||
        node.dataset.entry !== found.hits[adopted.length]?.row.id) break;
      adopted.push(node);
    }
  }
  if (reset && !retainCards) {
    observer.disconnect();
    runway.disconnect();
    visibleStages.clear();
    nearbyStages.clear();
    travel = 0;
    scrollDirection = 0;
    clearTimeout(pauseTimer);
    cancelAnimationFrame(settleFrame);
    rapidScroll = false;
    pauseReady = false;
    gentleAdvance = false;
    lastScrollY = scrollY;
    for (const child of [...cards.children]) {
      if (adopted.includes(child)) continue;
      const stage = child.querySelector(".stage");
      if (stage) {
        clearTimeout(stage.release);
        stage.unmount?.();
      }
      child.remove();
    }
  }
  byId("featured").classList.toggle("active", category === "Featured");
  if (!retainCards && found.hits.length) {
    const fragment = document.createDocumentFragment();
    for (const [i, hit] of found.hits.entries()) {
      if (query && hit.tier === "suggestion" && pageOffset + i === found.strong)
        fragment.append(element("h2", "divider", "Broader suggestions"));
      if (adopted[i]) card(hit, adopted[i]);
      else {
        const node = card(hit);
        // Queue first-screen artwork while constructing the category. The
        // browser can start those downloads before IntersectionObserver fires.
        if (i < (compactPreviewBudget.matches ? 4 : 8) && !cards.classList.contains("list"))
          node.querySelector(".stage")?.requestArt?.(i < 3);
        fragment.append(node);
      }
    }
    cards.append(fragment);
    if (reset) window.dispatchEvent(new Event("ybc-entry-adopted"));
  } else if (reset && !retainCards) {
    const empty = element("div", "empty");
    empty.append(
      element("h3", "", "No matching live previews"),
      element(
        "p",
        "",
        savedOnly && !saved.size
          ? "Use the bookmark on a component to save it here."
          : savedOnly
            ? "Bookmarks without a hosted demo are kept, but not shown in the live gallery."
            : scopedFilters.length || category
              ? "Nothing in this view matches " + [
                  category,
                  ...scopedFilters.map(key => byId(key).selectedOptions[0]?.textContent),
                ].filter(Boolean).join(" · ") + "."
              : "Try a shorter query. Components without a hosted demo don’t appear here.",
      ),
    );
    if (query && !savedOnly && !category && !scopedFilters.length) showIndexedFallback(empty, query);
    if (!savedOnly && (scopedFilters.length || category)) {
      const reset = button("Clear filters", () => {
        byId("reset-filters").click();
        searchInput.focus();
      });
      reset.className = "secondary";
      empty.append(reset);
    }
    cards.append(empty);
  }
  byId("results-title").textContent = savedOnly
    ? "Saved"
    : query
      ? "Search results"
      : category ||
        registry.libraries.get(selected.library)?.name ||
        "Live components";
  byId("result-count").textContent =
    `${countLabel(found.total, "component family")} · ${countLabel(found.implementations, "implementation")}`;
  if (browsingAll)
    byId("result-count").replaceChildren(
      element("span", "results-count-wide",
        `${countLabel(found.implementations, "live implementation")} across ${countLabel(registry.libraries.size, "library")} · ${indexedCount.toLocaleString("en")} indexed`),
      element("span", "results-count-phone",
        `${countLabel(found.implementations, "live demo")} · ${countLabel(registry.libraries.size, "library")} · ${indexedCount.toLocaleString("en")} indexed`),
    );
  if (query)
    byId("result-count").textContent =
      (found.correctedQuery ? `Showing results for “${found.correctedQuery}” · ` : "") +
      found.strong +
      " strong match" +
      (found.strong === 1 ? "" : "es") +
      " · " +
      (found.total - found.strong) +
      " broader suggestions";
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

function codeBox(code, label = "Copy command") {
  const wrapper = element("div", "codebox");
  const button = element("button", "", label);
  button.type = "button";
  button.setAttribute("aria-live", "polite");
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code);
      button.textContent = "Copied";
      setTimeout(() => (button.textContent = label), 1600);
      starAfterCopy(wrapper);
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
function sourceBox(source, label = "Copy upstream reference") {
  const box = codeBox(source, label);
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
  if (!panel.open) {
    galleryScroll?.reset();
    panel.showModal();
    // A focused preview should not compete with speculative gallery bundles.
    // Keep decoded artwork and already-working frames behind the inspector.
    for (const preview of automaticStages) {
      if (preview !== activeDock?.stage && (preview.warming || preview.classList.contains("loading-preview"))) preview.unmount();
    }
  }
  panel.scrollTop = 0;
  activeDock?.syncFit?.();
}

function addDependencies(parent, label, values) {
  if (!values?.length) return;
  const details = element("div", "dep-list");
  for (const dependency of values)
    details.append(element("code", "", dependency));
  parent.append(element("h3", "", label), details);
}

// Deduplicate opens/comparisons for the same publisher. A failed download
// doesn't poison the cache or prevent the actual preview from running.
async function componentDetails(row) {
  if (row.source) return row; // Full index-only deep link, already hydrated.
  const filename = detailFiles?.[row.library];
  if (!/^[a-z0-9-]+-[a-f0-9]{12}\.json$/.test(filename ?? ""))
    throw new Error("Missing component detail file");
  if (!detailRequests.has(filename)) {
    detailRequests.set(filename, getJson("gallery-details/" + filename, { signal: AbortSignal.timeout(8000) })
      .catch(error => {
        detailRequests.delete(filename);
        throw error;
      }));
  }
  const shard = await detailRequests.get(filename);
  const details = shard[row.id];
  if (!details?.source?.url || !(details.install?.command || details.install?.starter) || details.license?.id !== row.license.id)
    throw new Error("Missing component details");
  return { ...row, ...details };
}

function renderWhenDetailed(slot, row, render) {
  if (row.source) {
    render(row);
    return;
  }
  slot.setAttribute("aria-busy", "true");
  const status = element("p", "note", "Loading install and source details…");
  status.setAttribute("role", "status");
  slot.replaceChildren(status);
  componentDetails(row).then(details => {
    if (!slot.isConnected) return;
    slot.replaceChildren();
    render(details);
    slot.setAttribute("aria-busy", "false");
  }).catch(() => {
    if (!slot.isConnected) return;
    slot.setAttribute("aria-busy", "false");
    status.textContent = "Install and source details couldn’t load.";
    slot.replaceChildren(status, button("Retry details", () => renderWhenDetailed(slot, row, render)));
  });
}

// Teach Compare in place, not in a modal over the inspector. Only the tip's
// dismiss control waits. Compare, the inspector close button, and Escape work.
function compareTip(compare) {
  const shade = element("div", "compare-tip-spotlight");
  shade.setAttribute("aria-hidden", "true");
  const veil = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  veil.classList.add("compare-tip-veil");
  veil.setAttribute("aria-hidden", "true");
  const cutout = document.createElementNS(veil.namespaceURI, "path");
  cutout.setAttribute("fill-rule", "evenodd");
  veil.append(cutout);
  const tip = element("section", "compare-tip");
  tip.id = "compare-tip";
  tip.setAttribute("aria-labelledby", "compare-tip-title");
  const heading = element("strong", "", "Compare before you copy");
  heading.id = "compare-tip-title";
  const description = element("p", "", "Open Compare to try two implementations and choose the one that fits.");
  description.id = "compare-tip-description";
  const copy = element("div", "compare-tip-copy");
  copy.append(heading, description);

  const art = element("div", "compare-tip-art");
  art.setAttribute("aria-hidden", "true");
  for (const side of ["A", "B"]) {
    const mock = element("span", "compare-tip-pane");
    mock.append(element("span", "", side), element("i"), element("i"));
    art.append(mock);
  }
  const close = button("Done · 3s", () => dismiss(true));
  close.className = "compare-tip-close";
  close.disabled = true;
  close.setAttribute("aria-label", "Dismiss walkthrough, available after three seconds");
  tip.append(art, copy, close);
  panelContent.append(veil, shade, tip);

  const describedBy = compare.getAttribute("aria-describedby");
  const viewport = window.visualViewport;
  let timer, cleanup, frame, settleFrame, settleTimer, end;
  let displayed = false, leaving = false, ready = false;
  panel.dataset.compareWalkthrough = "preparing";
  const resize = new ResizeObserver(schedule);
  for (const node of [panel, panelContent, compare, tip]) resize.observe(node);
  panel.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  viewport?.addEventListener("resize", schedule);
  viewport?.addEventListener("scroll", schedule);
  panel.addEventListener("cancel", escape);
  disposeCompareTip = dispose;
  schedule();
  // Paint the ordinary inspector before applying the extra contrast. Two
  // frames make the starting opacity explicit even without @starting-style.
  settleFrame = requestAnimationFrame(() => {
    settleFrame = requestAnimationFrame(() => {
      if (!panel.open || !compare.isConnected) return dispose();
      panel.dataset.compareWalkthrough = "settling";
      settleTimer = setTimeout(() => {
        ready = true;
        schedule();
      }, 280);
    });
  });

  function dispose() {
    clearTimeout(timer);
    clearTimeout(cleanup);
    clearTimeout(settleTimer);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(settleFrame);
    resize.disconnect();
    panel.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    viewport?.removeEventListener("resize", schedule);
    viewport?.removeEventListener("scroll", schedule);
    panel.removeEventListener("cancel", escape);
    delete panel.dataset.compareWalkthrough;
    if (describedBy === null) compare.removeAttribute("aria-describedby");
    else compare.setAttribute("aria-describedby", describedBy);
    veil.remove();
    shade.remove();
    tip.remove();
    disposeCompareTip = undefined;
  }

  function dismiss(restoreFocus) {
    const restore = restoreFocus && tip.contains(document.activeElement);
    if (restore && compare.isConnected) compare.focus({ preventScroll: true });
    if (!restoreFocus || !displayed || !panel.open) return dispose();
    displayed = false;
    leaving = true;
    clearTimeout(timer);
    panel.dataset.compareWalkthrough = "leaving";
    close.disabled = true;
    tip.inert = true;
    // Release the cutout and tip after the longer of their two exits.
    cleanup = setTimeout(dispose, 240);
  }

  function escape(event) {
    if (!displayed) return;
    event.preventDefault(); // This Escape exits the walkthrough, the next closes the inspector.
    dismiss(true);
  }

  function tick() {
    const remaining = end - performance.now();
    if (remaining <= 0) {
      close.textContent = "Done";
      close.setAttribute("aria-label", "Done, dismiss comparison walkthrough");
      close.disabled = false;
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    close.textContent = "Done · " + seconds + "s";
    timer = setTimeout(tick, Math.max(1, remaining - (seconds - 1) * 1000));
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(position);
  }

  function position() {
    frame = 0;
    if (!panel.open || !compare.isConnected) return dispose();
    if (leaving) return;
    const target = compare.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    const viewLeft = viewport?.offsetLeft ?? 0;
    const viewTop = viewport?.offsetTop ?? 0;
    const viewRight = viewLeft + (viewport?.width ?? innerWidth);
    const viewBottom = viewTop + (viewport?.height ?? innerHeight);
    const left = Math.max(bounds.left, viewLeft) + 10;
    const right = Math.min(bounds.left + panel.clientWidth, viewRight) - 10;
    const top = Math.max(bounds.top, viewTop) + 10;
    const bottom = Math.min(bounds.top + panel.clientHeight, viewBottom) - 10;
    // Once the visitor scrolls the actual control out of view, don't leave
    // an unanchored overlay covering the inspector.
    if (target.bottom <= top || target.top >= bottom || target.right <= left ||
        target.left >= right || right - left < 180) return dismiss(false);

    const width = Math.min(268, right - left);
    tip.style.width = width + "px";
    const height = tip.offsetHeight;
    const centerX = (target.left + target.right) / 2;
    const centerY = (target.top + target.bottom) / 2;
    const gap = 16;
    const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
    let x, y, side, arrow;
    if (target.right + gap + width <= right && height <= bottom - top) {
      side = "right";
      x = target.right + gap;
      y = clamp(centerY - height / 2, top, bottom - height);
      arrow = clamp(centerY - y, 14, height - 14);
    } else {
      x = clamp(centerX - width / 2, left, right - width);
      if (target.bottom + gap + height <= bottom) {
        side = "below";
        y = target.bottom + gap;
      } else if (target.top - gap - height >= top) {
        side = "above";
        y = target.top - gap - height;
      } else return dismiss(false);
      arrow = clamp(centerX - x, 14, width - 14);
    }
    const offsetX = panel.scrollLeft - bounds.left - panel.clientLeft;
    const offsetY = panel.scrollTop - bounds.top - panel.clientTop;
    tip.dataset.side = side;
    tip.style.left = (x + offsetX) + "px";
    tip.style.top = (y + offsetY) + "px";
    tip.style.setProperty("--compare-tip-arrow", arrow + "px");
    shade.style.left = (target.left + offsetX - 5) + "px";
    shade.style.top = (target.top + offsetY - 5) + "px";
    shade.style.width = (target.width + 10) + "px";
    shade.style.height = (target.height + 10) + "px";

    // Draw a rounded hole in one panel-sized layer. An oversized spread
    // shadow can require a much larger raster surface on mobile WebKit.
    const vw = panel.clientWidth, vh = panel.clientHeight;
    const l = target.left - bounds.left - panel.clientLeft - 5;
    const t = target.top - bounds.top - panel.clientTop - 5;
    const r = l + target.width + 10, b = t + target.height + 10, cr = 12;
    veil.style.left = panel.scrollLeft + "px";
    veil.style.top = panel.scrollTop + "px";
    veil.style.width = vw + "px";
    veil.style.height = vh + "px";
    veil.setAttribute("viewBox", "0 0 " + vw + " " + vh);
    cutout.setAttribute("d", `M0 0H${vw}V${vh}H0Z M${l+cr} ${t}H${r-cr}Q${r} ${t} ${r} ${t+cr}V${b-cr}Q${r} ${b} ${r-cr} ${b}H${l+cr}Q${l} ${b} ${l} ${b-cr}V${t+cr}Q${l} ${t} ${l+cr} ${t}Z`);

    if (!displayed && ready) {
      displayed = true;
      panel.dataset.compareWalkthrough = "shown";
      compare.setAttribute("aria-describedby", [describedBy, description.id].filter(Boolean).join(" "));
      compareTipSeen = true;
      try { localStorage.setItem(compareTipKey, "seen"); } catch {}
      end = performance.now() + 3000;
      tick();
    }
  }
}

function clearInspectorObservers() {
  disposeCompareTip?.();
  alternativeDetailsObserver?.disconnect();
  alternativeDetailsObserver = undefined;
}

function comparison(primary, alternatives, initial, onChange, retainedPreview, surface) {
  const view = element("section", "comparison-view");
  view.setAttribute("aria-label", "Side-by-side comparison");
  const toolbar = element("div", "comparison-toolbar");
  const field = element("label", "comparison-field", "Compare with");
  const select = element("select");
  for (const candidate of alternatives) {
    const lib = registry.libraries.get(candidate.library)?.name ?? candidate.library;
    select.add(new Option(lib + " · " + candidate.title, candidate.id));
  }
  select.value = initial.against;
  field.append(select);
  const phone = button("Phone width", () => {
    const pressed = phone.getAttribute("aria-pressed") !== "true";
    phone.setAttribute("aria-pressed", String(pressed));
    view.classList.toggle("is-phone", pressed);
    onChange({ against: select.value, phone: pressed });
  }, "panels-top-left");
  phone.className = "secondary compare-phone";
  phone.setAttribute("aria-pressed", String(initial.phone));
  view.classList.toggle("is-phone", initial.phone);
  toolbar.append(field, phone);
  const board = element("div", "comparison-board");
  const left = element("div", "comparison-column");
  const right = element("div", "comparison-column");
  board.append(left, right);
  view.append(toolbar, board);

  function place(column, candidate, retained) {
    column.querySelector(".stage")?.unmount();
    const lib = registry.libraries.get(candidate.library)?.name ?? candidate.library;
    const preview = retained ?? stage(candidate, true, null, "inspector");
    const license = candidate.license.id === "NOASSERTION" ? "License unverified" : candidate.license.id;
    const heading = element("h3", "comparison-name", lib);
    heading.prepend(element("span", "comparison-side", column === left ? "A" : "B"));
    const label = element("p", "comparison-meta", [candidate.title, candidate.framework, license].filter(Boolean).join(" · "));
    const install = element("div");
    column.replaceChildren(heading, label, install);
    if (retained) column.moveBefore(retained, install);
    else column.insertBefore(preview, install);
    renderWhenDetailed(install, candidate, details => renderInstallHandoff(install, details, candidate));
  }
  const changeVariant = () => {
    const candidate = alternatives.find((row) => row.id === select.value);
    if (!candidate) return;
    place(right, candidate);
  };
  select.addEventListener("change", () => {
    changeVariant();
    onChange({ against: select.value, phone: phone.getAttribute("aria-pressed") === "true" });
  });
  surface.append(view); // Both parents must be connected to keep the iframe alive.
  place(left, primary, retainedPreview);
  changeVariant();
  view.unmount = () => {
    if (retainedPreview?.parentNode === left) surface.moveBefore(retainedPreview, view);
    for (const preview of view.querySelectorAll(".stage")) preview.unmount();
  };
  return view;
}

function releaseInspectorContent() {
  clearInspectorObservers();
  const dock = activeDock;
  if (dock) {
    for (const view of [...dock.surface.children]) {
      if (view === dock.stage) continue;
      view.unmount?.();
      view.remove();
    }
    dock.stage.hidden = false;
    for (const child of [...dock.content.children]) if (child !== dock.surface) child.remove();
    dock.dialog.querySelector(".close")?.remove();
    dock.dialog.removeAttribute("id");
    dock.dialog.removeAttribute("aria-labelledby");
    delete dock.dialog.dataset.inspecting;
    dock.unpin?.();
    fitPosterCanvas(dock.stage);
    activeDock = undefined;
    panel = defaultPanel;
    panelContent = defaultPanelContent;
    panel.id = "panel";
  } else {
    const surface = panelContent.querySelector(".surface");
    surface?.querySelector(".comparison-view")?.unmount?.();
    for (const view of surface?.children ?? []) if (!view.matches(".comparison-view")) view.unmount?.();
    panelContent.replaceChildren();
  }
}

function openDock(dock) {
  if (!pinPreview(dock)) return;
  activeDock = dock;
  defaultPanel.removeAttribute("id");
  panel = dock.dialog;
  panelContent = dock.content;
  panel.id = "panel";
  panel.dataset.inspecting = "";
  panel.setAttribute("aria-labelledby", "panel-title");
  const close = button("", () => dock.dialog.close(), "x");
  close.className = "close";
  close.setAttribute("aria-label", "Close dialog");
  panel.prepend(close);
}

function showComponent(id, initialView = "preview", originalAlternative = null, dock = null, comparisonLink = null) {
  const row = indexed.get(id) ??
    [...indexed.values()].find((item) => item.aliases?.some((alias) => alias.id === id));
  if (!row) return;
  const live = registry.items.has(row.id);
  activeId = row.id;
  activeComparison = null;
  dismissStarPrompt();
  if (activeDock) {
    // Internal variant navigation must return the previous live stage to its
    // own card before choosing a different preview.
    if (panel.open) panel.close();
    releaseInspectorContent();
  } else {
    if (dock && panel.open) panel.close();
    releaseInspectorContent();
  }
  if (dock && (initialView === "preview" || initialView === "compare") && live && dock.stage.isConnected &&
      !dock.stage.classList.contains("failed-preview")) openDock(dock);
  const chrome = activeDock ? element("div", "dock-inspector-header") : panelContent;
  const footer = activeDock ? element("div", "dock-inspector-footer") : panelContent;
  const title = element("h2", "", row.title);
  title.id = "panel-title";
  const tags = element("div", "panel-tags");
  for (const text of [
    indexedLibraries.get(row.library)?.name,
    row.framework,
    row.category,
  ]) {
    if (text) tags.append(element("span", "pill", text));
  }
  chrome.append(tags, title);
  if (originalAlternative && row.authorship === "first-party-original") {
    chrome.append(element("p", "note", alternativeText(originalAlternative)));
  }
  if (row.description) chrome.append(element("p", "", row.description));
  const style = live && previewVariant(row);
  if (row.library === "shadcn" && style?.startsWith?.("new-york"))
    chrome.append(element("p", "note preview-style-note", "This demo uses New York. Source and installation target Radix Nova."));
  if (!live) {
    chrome.append(element("p", "note",
      "Indexed for source and installation. This implementation isn't hosted in the live gallery."));
    const alternative = [...registry.items.values()].find(item=>
      item.authorship === "first-party-original" && item.alternativesFor?.includes(row.id));
    if (alternative) {
      const link = button("Try Outcraft alternative: " + alternative.title, () => showComponent(alternative.id));
      link.className = "secondary";
      chrome.append(link, element("p", "note", "Independent implementation, not a copy of the publisher’s component."));
    }
  }
  const variants = [...registry.items.values()].filter(
    (item) =>
      live && item.id !== row.id &&
      item.kind === row.kind &&
      item.family === row.family,
  );
  const tabs = element("div", "tabs");
  const surface = activeDock?.surface ?? element("div", "surface");
  let active, activeView;
  const preview = live ? activeDock?.stage ?? stage(row, true, null, "inspector") : null;
  function switchTo(control, view, state = null) {
    disposeCompareTip?.();
    active?.setAttribute("aria-pressed", false);
    control.setAttribute("aria-pressed", true);
    active = control;
    if (activeView && activeView !== preview && activeView !== view) {
      activeView.unmount?.();
      activeView.remove();
    }
    if (preview) preview.hidden = view !== preview && !view.contains(preview);
    if (view.parentNode !== surface) surface.append(view);
    activeView = view;
    activeComparison = state;
    if (panel.open) pushState();
  }
  const show = button(
    "Preview",
    () => {
      if (!preview || active === show) return;
      switchTo(show, preview);
      preview.requestArt?.(true);
      if (preview.auto() || preview.dataset.started) preview.mount();
    },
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
      pick.hidden = true;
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
      try {
        const { source } = await componentDetails(row);
        if (!holder.isConnected) return;
        const url = source.manifest || source.raw;
        if (url && safeUrl(url)) {
          const response = await fetch(url, {
            credentials: "omit",
            signal: AbortSignal.timeout(7000),
          });
          if (!response.ok) throw Error();
          if (source.manifest) {
            const manifest = await response.json();
            for (const file of manifest.files || [])
              if (typeof file.content === "string")
                addFile(file.path, file.content);
          } else addFile(url.split("/").at(-1), await response.text());
        }
      } catch {}
      if (!files.length && row.library === "magic-ui" && example(row)) {
        try {
          const pinned = await fetch(
            new URL("demos/" + row.name + ".json", import.meta.url),
          );
          if (pinned.ok)
            for (const file of await pinned.json())
              addFile(file.path + " · bundled version", file.content);
        } catch {}
      }
      if (!holder.isConnected) return;
      pick.hidden = !files.length;
      status.textContent = files.length
        ? ""
        : "Open the publisher’s source for the implementation.";
    },
    "code-xml",
  );
  if (live) tabs.append(show);
  tabs.append(code);
  if (live && !isNativePreview(row)) {
    const demo = button("Demo HTML", () =>
      switchTo(
        demo,
        codeBox(example(row), "Copy demo HTML"),
      ),
    );
    tabs.append(demo);
  }
  let compare;
  let lastComparison = resolveCompareLink(comparisonLink, variants);
  if (lastComparison) {
    compare = button("Compare", () => {
      if (active === compare) return;
      const retained = preview?.isConnected && typeof surface.moveBefore === "function" ? preview : null;
      const view = comparison(row, variants, lastComparison, state => {
        lastComparison = activeComparison = state;
        pushState();
      }, retained, surface);
      switchTo(compare, view, lastComparison);
    }, "panels-top-left");
    tabs.append(compare);
  }
  chrome.append(tabs);
  if (activeDock) {
    panelContent.insertBefore(chrome, surface);
    panelContent.append(footer);
  } else panelContent.append(surface);
  if (initialView === "compare" && compare) compare.click();
  else if (live) show.click();
  else code.click();
  const detailContent = element("div", "component-details");
  footer.append(detailContent);
  renderWhenDetailed(detailContent, row, details => renderComponentDetails(detailContent, details, variants));
  title.tabIndex = -1;
  pushState();
  if (compare && initialView === "preview" && !compareTipSeen) compareTip(compare);
  openPanel();
}

function renderInstallHandoff(target, row, previewRow = row) {
  const block = element("section", "install-handoff");
  const heading = element("h3", "", row.install.method === "copy-demo" ? "Use this demo" : "Installation");
  block.append(heading);
  if (row.install.method === "copy-demo") {
    block.append(element("p", "note", "Save this HTML as index.html, download the listed files beside it, and serve the folder over HTTP. No packages needed."));
    block.append(codeBox(row.install.starter, "Copy starter HTML"));
    const files = element("div", "panel-actions download-files");
    for (const file of row.files) {
      const link = element("a", "text", file);
      link.href = new URL("demos/originals/" + encodeURIComponent(file), import.meta.url);
      link.download = file;
      files.append(link);
    }
    block.append(files);
    append(block, outbound(row.install.setup, "Usage notes", "text", "arrow-up-right"));
  } else {
    const style = previewVariant(previewRow);
    if (row.install.base) {
      const required = row.install.base === "base" ? "Base Nova" : "Radix Nova";
      block.append(element("p", "note", "Use a shadcn project configured for " + required + ". The same short command can install a different variant in another project."));
      if (style?.startsWith("new-york")) {
        block.append(element("p", "note", "Preview uses New York; these instructions target " + required + "."));
      }
    }
    const recipe = row.install.method === "recipe";
    block.append(element("p", "note", recipe ? "Step 1: Install the prerequisites. This is not the complete component." : "Publisher instructions · not installation-tested by Outcraft."));
    block.append(codeBox(row.install.command, recipe ? "Copy prerequisite command" : "Copy install command"));
    if (recipe) append(block, outbound(row.install.setup, "Step 2: Follow the component recipe", "text", "arrow-up-right"));
    else if (row.install.base && row.source.manifest) append(block, outbound(row.source.manifest, "View this variant’s manifest", "text", "arrow-up-right"));
  }
  target.append(block);
}

function renderComponentDetails(detailContent, row, variants) {
  const actions = element("div", "panel-actions");
  append(
    actions,
    outbound(row.docs, "Documentation", "text", "arrow-up-right"),
    outbound(row.source.url, "Original source", "text", "arrow-up-right"),
  );
  detailContent.append(actions);
  renderInstallHandoff(detailContent, row);
  const licence = element("p");
  const licenseText =
    row.license.id === "NOASSERTION" ? "License unverified" : row.license.id;
  append(
    licence,
    outbound(row.license.url, licenseText, "text", "arrow-up-right") ??
      element("span", "", licenseText),
  );
  detailContent.append(licence);
  addDependencies(detailContent, "Package dependencies", row.dependencies);
  addDependencies(
    detailContent,
    "Development dependencies",
    row.devDependencies,
  );
  addDependencies(
    detailContent,
    "Registry dependencies",
    row.registryDependencies,
  );
  if (row.registryVariants?.length) {
    const links = element("div", "panel-actions");
    for (const variant of row.registryVariants)
      append(links, outbound(variant.manifest, variant.name, "secondary"));
    detailContent.append(element("h3", "", "Source variants"), links);
  }
  if (row.install.method === "shadcn") {
    detailContent.append(
      element(
        "p",
        "",
        "The upstream manifest has the current file contents and complete installation metadata.",
      ),
    );
  }
  if (variants.length) {
    const alternatives = element("div", "variants");
    const activeFilters = Object.entries(getFilters()).filter(
      ([, value]) => value,
    );
    const rank = (item) =>
      activeFilters.filter(
        ([key, value]) =>
          (key === "license" ? item.license.id : item[key]) === value,
      ).length;
    variants.sort((a, b) => rank(b) - rank(a));
    // Source/install shards for alternatives must not contend with the first
    // live preview. Request only options the user is about to see.
    const commands = new Map();
    const watch = new IntersectionObserver(records => {
      for (const entry of records) {
        if (!entry.isIntersecting) continue;
        const [option, command] = commands.get(entry.target) ?? [];
        watch.unobserve(entry.target);
        commands.delete(entry.target);
        if (!option || !command.isConnected) continue;
        componentDetails(option).then(details => {
          if (command.isConnected) command.textContent = details.install.command;
        }).catch(() => {});
      }
      if (!commands.size) watch.disconnect();
    }, { root: panel, rootMargin: "96px 0px" });
    alternativeDetailsObserver = watch;
    for (const option of variants) {
      const button = element(
        "button",
        "variant",
        registry.libraries.get(option.library)?.name ?? option.library,
      );
      const command = element("code");
      commands.set(button, [option, command]);
      watch.observe(button);
      button.append(
        element(
          "span",
          "",
          option.framework +
            " · " +
            (option.license.id === "NOASSERTION"
              ? "Unverified"
              : option.license.id) +
            (activeFilters.length && rank(option) === activeFilters.length
              ? " · Matches filters"
              : ""),
        ),
        command,
      );
      button.type = "button";
      button.addEventListener("click", () => {
        showComponent(option.id);
        byId("panel-title").focus();
      });
      alternatives.append(button);
    }
    detailContent.append(
      element("h3", "", "Other implementations"),
      alternatives,
    );
  }
}

function showMcp() {
  if (activeDock && panel.open) panel.close();
  releaseInspectorContent();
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
    "npx --yes --package=github:ybbb123/Outcraft-UI outcraft-ui-mcp";
  panelContent.replaceChildren(
    title,
    description,
    element("h3", "", "Codex CLI"),
    codeBox(`codex mcp add outcraft-ui --url ${mcpUrl}`),
    element("h3", "", "Claude Code"),
    codeBox(`claude mcp add --transport http outcraft-ui ${mcpUrl}`),
    element("h3", "", "Remote MCP endpoint"),
    codeBox(mcpUrl, "Copy URL"),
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

async function getJson(file, options) {
  const response = await fetch(new URL(`data/${file}`, import.meta.url), options);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function start() {
  const data = unpackGalleryBrowse(await getJson("gallery-browse.json"));
  detailFiles = data.detailFiles;
  indexedCount = data.indexedCount;
  if (!/^words-[a-f0-9]{12}\.json$/.test(data.wordfile))
    throw new Error("Invalid semantic index");
  const order = new Map(
    [
      ...new Set([
        ...cataloguePriority,
        ...data.components.map((row) => row.id),
      ]),
    ].map((id, index) => [id, index]),
  );
  data.components.sort(
    (a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999),
  );
  indexed = new Map(data.components.map(row => [row.id, row]));
  indexedLibraries = new Map(data.libraries.map(row => [row.id, row]));
  const components = data.components;
  const usedLibraries = new Set(components.map(row => row.library));
  const libraries = data.libraries.filter(row => usedLibraries.has(row.id));
  registry = createSearch({ ...data, components, libraries });
  const query = new URLSearchParams(location.search);
  savedOnly = query.get("saved") === "1";
  // Promote our library in the sidebar only; search and filter ranking stay unchanged.
  const sidebarLibraries = [...libraries].sort((a, b) =>
    Number(b.id === "ybc-originals") - Number(a.id === "ybc-originals"),
  );
  for (const lib of sidebarLibraries) {
    const option = button(element("span", "library-label", lib.name), () => {
      category = "";
      savedOnly = false;
      const next = byId("library").value === lib.id ? "" : lib.id;
      byId("library").value = next;
      // Sidebar navigation shouldn't silently lead to an empty catalogue
      // because the previous library used a different framework or license.
      if (next && !registry.find({ ...getFilters(), limit: 1 }).total) {
        for (const key of filters) if (key !== "library") byId(key).value = "";
      }
      render();
    });
    option.dataset.id = lib.id;
    option.prepend(librarySidebarLogo(lib));
    byId("libraries").append(option);
  }
  fillSelect(
    "library",
    libraries.map((row) => [row.id, row.name]),
  );
  fillSelect(
    "framework",
    [...new Set(components.map((row) => row.framework))]
      .sort()
      .map((value) => [value, value]),
  );
  fillSelect(
    "license",
    [...new Set(components.map((row) => row.license.id))]
      .sort()
      .map((value) => [value, value === "NOASSERTION" ? "Unverified" : value]),
  );
  for (const name of filters)
    byId(name).value = [...byId(name).options].some(
      (option) => option.value === query.get(name),
    )
      ? query.get(name)
      : "";
  category =
    query.get("category") === "Featured" ||
    registry.categories.includes(query.get("category"))
      ? query.get("category")
      : "";
  if (!searchInput.value)
    searchInput.value = query.get("q")?.slice(0, 240) ?? "";
  activeId = query.get("component") ?? "";
  activeComparison = readCompareLink(query);
  const countByCategory = new Map();
  for (const row of components) {
    if (!countByCategory.has(row.category))
      countByCategory.set(row.category, new Set());
    countByCategory.get(row.category).add(`${row.kind}/${row.family}`);
  }
  const categoryLeads = new Map();
  const leadPlans = [];
  for (const name of registry.categories) {
    if (!countByCategory.has(name)) continue;
    const button = element("button", "category");
    button.type = "button";
    button.dataset.category = name;
    button.append(
      icon(categoryIcons[registry.categories.indexOf(name)]),
      element("span", "", name || "All components"),
      element(
        "span",
        "",
        String(countByCategory.get(name).size),
      ),
    );
    let warmTimer;
    const leads = () => {
      if (!categoryLeads.has(name))
        categoryLeads.set(name, registry.find({category:name,limit:4}).hits.map(hit => hit.row));
      return categoryLeads.get(name);
    };
    leadPlans.push(leads);
    const warm = () => {
      if (category === name || searchInput.value.trim() || navigator.connection?.saveData) return;
      void warmCategoryPosters(leads());
    };
    button.addEventListener("pointerdown", warm, {passive:true});
    button.addEventListener("focus", warm);
    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") warmTimer = setTimeout(warm, 105);
    });
    button.addEventListener("pointerleave", () => clearTimeout(warmTimer));
    button.addEventListener("click", () => {
      clearTimeout(warmTimer);
      category = category === name ? "" : name;
      savedOnly = false;
      render();
    });
    categoryRail.append(button);
  }
  updateBrowseRail();
  const updated = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(data.syncedAt));
  byId("source-status").append(
    element("strong", "", countLabel(indexedCount, "indexed implementation")),
    element("br"),
    element("strong", "", "Latest upstream sync"),
    element("br"),
    document.createTextNode(updated),
  );
  render();
  if (!activeId && !searchInput.value.trim() && !Object.values(getFilters()).some(Boolean)) {
    const connection = navigator.connection;
    if (!connection?.saveData && !/^(?:slow-)?2g$/.test(connection?.effectiveType ?? "")) {
      let offset = 0;
      // Only the first two posters per category, one small response group at
      // a time. Never hold up the first interactive paint or a visitor's click.
      const prewarm = async () => {
        if (document.hidden || panel.open || rapidScroll || offset >= leadPlans.length) return;
        await warmCategoryPosters(leadPlans[offset++]().slice(0, 2));
        setTimeout(prewarm, 150);
      };
      setTimeout(() => {
        if ("requestIdleCallback" in window) requestIdleCallback(prewarm, {timeout: 1000});
        else prewarm();
      }, 850);
    }
  }
  if (activeId) openDeepLink(activeId, activeComparison);
  wordfile = data.wordfile;
  loadSearchModel();
}

let fullCatalogueRequest;
let indexedSearch;
async function fullCatalogue() {
  fullCatalogueRequest ??= getJson("catalogue.json").catch(error => {
    fullCatalogueRequest = undefined;
    throw error;
  });
  return fullCatalogueRequest;
}

async function showIndexedFallback(target, query) {
  try {
    const full = await fullCatalogue();
    if (!target.isConnected || searchInput.value.trim() !== query) return;
    indexedSearch ??= createSearch(full);
    const found = indexedSearch.find({ query, limit: 6, semantic: false });
    const candidates = found.hits.filter(({row, tier}) => tier === "match" && !registry.items.has(row.id));
    if (!candidates.length) return;
    const section = element("section", "indexed-results");
    section.append(element("h3", "", "Source links from the full catalogue"),
      element("p", "", "These match your search but don’t have hosted demos."));
    const list = element("ul");
    for (const {row} of candidates) {
      const label = indexedSearch.libraries.get(row.library)?.name ?? row.library;
      const item = element("li");
      const link = element("a", "text", row.title + " · " + label);
      const url = new URL(".", location.href);
      url.search = new URLSearchParams({ q: query, component: row.id });
      link.href = url.href;
      item.append(link);
      list.append(item);
    }
    section.append(list);
    target.append(section);
  } catch {
    // The live search remains available if the optional full index is offline.
  }
}

// Legacy and explicitly shared catalogue links still resolve to Code and
// installation. Only that path needs to download the full publisher index.
async function openDeepLink(id, comparisonLink) {
  const show = () => showComponent(id, comparisonLink ? "compare" : "preview", null, null, comparisonLink);
  if (indexed.has(id) || [...indexed.values()].some(row => row.aliases?.some(alias => alias.id === id))) {
    show();
    return;
  }
  try {
    const full = await fullCatalogue();
    if (activeId !== id) return;
    indexed = new Map(full.components.map(row => [row.id, row]));
    indexedLibraries = new Map(full.libraries.map(row => [row.id, row]));
    if (indexed.has(id) || [...indexed.values()].some(row => row.aliases?.some(alias => alias.id === id))) {
      show();
      return;
    }
    activeId = "";
    activeComparison = null;
    pushState();
    const status = element("div", "link-status missing-component");
    const message = element("p", "", "This component link is no longer available. You can still browse the gallery below.");
    message.setAttribute("role", "status");
    const dismiss = button("Dismiss", () => {
      status.remove();
      searchInput.focus();
    });
    dismiss.className = "secondary";
    status.append(message, dismiss);
    byId("catalogue").querySelector(".bar").after(status);
  } catch {
    const status = element("p", "link-status", "This catalogue record couldn’t load. Reload to try again.");
    byId("result-count").after(status);
  }
}

function loadSearchModel() {
  if (!wordfile || modelLoad || !searchInput.value.trim()) return;
  // The initial catalogue and previews never contend with the semantic model.
  // Render fast lexical matches first; add semantics when the model arrives.
  modelLoad = hydrateSearchModel();
}

async function hydrateSearchModel() {
  try {
    const model = await getJson(wordfile);
    registry.setModel(model);
    if (
      searchInput.value.trim() &&
      !pageOffset &&
      !panel.open &&
      !cards.contains(document.activeElement) &&
      !cards.querySelector("[data-started] iframe") &&
      window.scrollY < 180
    )
      render();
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
  const previousCount = cards.querySelectorAll("article").length;
  pageOffset = Number(byId("more").dataset.offset);
  render(false);
  cards
    .querySelectorAll("article")
    [previousCount]?.querySelector("button")
    ?.focus();
});
const filterPanel = byId("filters");
const filterTrigger = byId("filter");
function setFiltersOpen(open, restoreFocus = false) {
  filterPanel.hidden = !open;
  filterTrigger.setAttribute("aria-expanded", String(open));
  if (open) byId("library").focus({ preventScroll: true });
  else if (restoreFocus) filterTrigger.focus({ preventScroll: true });
}
filterTrigger.onclick = () => setFiltersOpen(filterPanel.hidden);
byId("done-filters").onclick = () => setFiltersOpen(false, true);
function dismissFilters({ target }) {
  if (!filterPanel.hidden && !filterTrigger.contains(target) && !filterPanel.contains(target))
    setFiltersOpen(false);
}
document.addEventListener("pointerdown", dismissFilters);
document.addEventListener("focusin", dismissFilters);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !filterPanel.hidden) setFiltersOpen(false, true);
});
document.querySelector(".all").onclick = () => {
  savedOnly = false;
  searchInput.value = "";
  byId("reset-filters").click();
};
byId("featured").onclick = () => {
  savedOnly = false;
  category = "Featured";
  searchInput.value = "";
  for (const key of filters) byId(key).value = "";
  render();
};
byId("saved").onclick = () => {
  savedOnly = true;
  searchInput.value = "";
  byId("reset-filters").click();
};
for (const view of ["grid", "list"])
  byId(view).onclick = () => {
    cards.classList.toggle("list", view === "list");
    if (view === "list") {
      clearTimeout(pauseTimer);
      cancelAnimationFrame(settleFrame);
      rapidScroll = false;
      pauseReady = false;
      gentleAdvance = false;
      scrollDirection = 0;
      travel = 0;
    }
    for (const stage of cards.querySelectorAll(".stage")) {
      if (view === "list") {
        visibleStages.delete(stage);
        nearbyStages.delete(stage);
        runway.unobserve(stage);
        observer.unobserve(stage);
        clearTimeout(stage.release);
        stage.unmount?.();
      } else if (stage.canAutoMount) {
        // Observe motion-safe stills too, even when their iframe won't auto-play.
        observer.unobserve(stage);
        observer.observe(stage);
        runway.observe(stage);
      }
    }
    for (const id of ["grid", "list"])
      byId(id).setAttribute("aria-pressed", id === view);
  };
byId("mcp-button").addEventListener("click", showMcp);
defaultPanel.querySelector(".close").addEventListener("click", () => defaultPanel.close());
function wireInspector(dialog) {
  dialog.addEventListener("close", () => {
    // A close event queued by an internal view change is not this session.
    if (dialog !== panel || dialog.open) return;
    releaseInspectorContent();
    activeId = "";
    pushState();
    if (deferredGalleryRender !== undefined) {
      const reset = deferredGalleryRender;
      deferredGalleryRender = undefined;
      queueMicrotask(() => render(reset));
    }
    scheduleVisiblePreviews();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog && dialog.open) dialog.close();
  });
}
wireInspector(defaultPanel);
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
start().then(startGalleryScroll).catch(() => {
  cards.setAttribute("aria-busy", "false");
  byId("result-count").textContent = "The catalogue could not load.";
  const box = element("div", "empty");
  const retry = element("button", "secondary", "Reload catalogue");
  retry.addEventListener("click", () => location.reload());
  box.append(retry);
  if (cards.querySelector(".first-look")) {
    // Keep useful preview artwork and first-paint motion visible on slow or
    // failed catalogue requests, instead of leaving an empty gallery.
    byId("result-count").replaceChildren("The live catalogue didn’t finish loading. ", retry);
    retry.className = "text";
  } else {
    cards.replaceChildren(box);
  }
});
