// Preview pictures are captured from the current local demos, not invented
// approximations. Share the decode while an atlas is used by nearby cards.
import posters from "./preview-posters.mjs";
import canvasPosters from "./canvas-posters.mjs";
import categoryPosters from "./category-poster-manifest.mjs";
const cache = new Map();
const decodedBudget = 20 * 1024 * 1024; // Approximate RGBA bytes, not compressed bytes.
let decodedBytes = 0;
const activeUpgrades = new Set();
const ns = "http://www.w3.org/2000/svg";
const wideGallery = matchMedia("(min-width: 941px)");

const posterUrl = filename => new URL("posters/" + filename, import.meta.url).href;
function trimDecoded() {
  for (const [url, entry] of cache) {
    if (decodedBytes <= decodedBudget) break;
    if (!entry.bytes) continue;
    cache.delete(url);
    decodedBytes -= entry.bytes;
  }
}

function decodedSheet(url, urgent) {
  let entry = cache.get(url);
  if (!entry) {
    const image = new Image();
    image.fetchPriority = urgent ? "high" : "low";
    entry = { image, bytes: 0, ready: null, token: Symbol() };
    cache.set(url, entry);
    image.src = url;
    entry.ready = image.decode().then(() => {
      entry.bytes = image.naturalWidth * image.naturalHeight * 4;
      decodedBytes += entry.bytes;
      trimDecoded();
    }).catch(error => { cache.delete(url); throw error; });
  } else {
    cache.delete(url);
    cache.set(url, entry);
    if (urgent && !entry.bytes && entry.image.fetchPriority !== "high")
      entry.image.fetchPriority = "high";
  }
  return entry;
}

export function needsRetinaPoster(width, height, dpr, pixels) {
  if (dpr < 1.5 || width <= 0 || height <= 0) return false;
  const displayed = Math.min(width, height * 16 / 9);
  return displayed * Math.min(dpr, 2) > pixels * 1.12;
}

function afterFirstLoad(run) {
  const delay = () => setTimeout(() => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 1200 });
    else run();
  }, 650);
  if (document.readyState === "complete") delay();
  else window.addEventListener("load", delay, { once: true });
}

export function warmCategoryPosters(rows) {
  if (!wideGallery.matches || navigator.connection?.saveData) return;
  const urls = new Set();
  for (const row of rows) {
    const spec = categoryPosters[row.id];
    if (spec) urls.add(posterUrl(spec[0]));
    if (urls.size >= 2) break;
  }
  for (const url of urls) void decodedSheet(url, false).ready.catch(() => {});
}

// Cold inspection can promise identical geometry only for an exact authored
// 512×288 capture. Other responsive inspectors keep a neutral reserved stage.
export function hasExactInspectorArt(id) {
  return Boolean(categoryPosters[id]) && !navigator.connection?.saveData;
}
export function posterFor(id, area, gallery = false, category = false, inspector = false) {
  const regular = (gallery && canvasPosters[id]) || posters[id];
  const sharp = (inspector || (gallery && category && wideGallery.matches)) && !navigator.connection?.saveData
    ? categoryPosters[id] : null;
  if (!sharp && !regular) return null;
  let attached, upgraded = false, upgradeQueued = false;

  function attach(spec, url, retina = false) {
    if (!area.isConnected) return;
    const prior = area.querySelector(".poster-still");
    if (prior && !retina) return;
    const [, x, y, width, height, cellWidth = 288, cellHeight = 162] = spec;
    const still = document.createElementNS(ns, "svg");
    still.classList.add("preview-still", "poster-still");
    if (spec === sharp || retina) still.classList.add("sharp-category-still");
    if (retina) still.classList.add("retina-still");
    still.setAttribute("viewBox", [0, 0, cellWidth, cellHeight].join(" "));
    still.setAttribute("preserveAspectRatio", "xMidYMid meet");
    still.setAttribute("aria-hidden", "true");
    still.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;background:white;overflow:hidden";
    const tile = document.createElementNS(ns, "svg");
    tile.setAttribute("width", cellWidth);
    tile.setAttribute("height", cellHeight);
    tile.setAttribute("viewBox", [x, y, cellWidth, cellHeight].join(" "));
    tile.setAttribute("overflow", "hidden");
    const image = document.createElementNS(ns, "image");
    image.setAttribute("width", width);
    image.setAttribute("height", height);
    image.setAttribute("href", url);
    tile.append(image);
    still.append(tile);
    if (prior) prior.replaceWith(still);
    else area.prepend(still);
    area.classList.add("has-preview-still");
  }

  return (urgent = false) => {
    const spec = sharp || regular;
    const url = posterUrl(spec[0]);
    const entry = decodedSheet(url, urgent);
    if (urgent && gallery && !upgradeQueued && !upgraded && !navigator.connection?.saveData &&
        (devicePixelRatio || 1) >= 1.5) {
      upgradeQueued = true;
      // No new requests on the boot/first-look path. Install a real upgrade
      // only for a still that is onscreen after the page load and idle gate.
      afterFirstLoad(async () => {
        upgradeQueued = false;
        const isUseful = () => {
          if (!area.isConnected || area.classList.contains("ready-preview") || navigator.connection?.saveData) return false;
          const box = area.getBoundingClientRect();
          return box.bottom > 0 && box.top < innerHeight &&
            needsRetinaPoster(box.width, box.height, devicePixelRatio || 1, spec[5] ?? 288);
        };
        if (upgraded || !isUseful() || activeUpgrades.size >= 2) return;
        activeUpgrades.add(area);
        try {
          await entry.ready.catch(() => {});
          if (!isUseful()) return;
          const { default: retina } = await import("./retina-poster-manifest.mjs");
          const higher = retina[id];
          if (!higher || !isUseful()) return;
          const highUrl = posterUrl(higher[0]);
          await decodedSheet(highUrl, false).ready;
          if (!isUseful()) return;
          attach(higher, highUrl, true);
          upgraded = true;
        } catch {
          // Keep whatever lower-cost artwork was already shown.
        } finally { activeUpgrades.delete(area); }
      });
    }
    if (attached === entry.token) return;
    attached = entry.token;
    void entry.ready.then(() => attach(spec, url)).catch(() => {
      if (inspector || spec !== sharp || !regular || !area.isConnected) return;
      const fallbackUrl = posterUrl(regular[0]);
      void decodedSheet(fallbackUrl, urgent).ready.then(() => attach(regular, fallbackUrl)).catch(() => {});
    }); // The real demo remains independently available.
  };
}
