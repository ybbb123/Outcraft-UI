// Preview pictures are captured from the current local demos, not invented
// approximations. Share the decode while an atlas is used by nearby cards.
import posters from "./preview-posters.mjs";
import canvasPosters from "./canvas-posters.mjs";
import categoryPosters from "./category-poster-manifest.mjs";
const cache = new Map();
const ns = "http://www.w3.org/2000/svg";
const wideGallery = matchMedia("(min-width: 941px)");

const posterUrl = filename => new URL("posters/" + filename, import.meta.url).href;
function decodedSheet(url, urgent) {
  let entry = cache.get(url);
  if (!entry) {
    const image = new Image();
    image.fetchPriority = urgent ? "high" : "low";
    image.src = url;
    const ready = image.decode().catch(error => { cache.delete(url); throw error; })
      .finally(() => { entry.image = null; });
    entry = { image, ready };
    cache.set(url, entry);
  } else if (urgent && entry.image && entry.image.fetchPriority !== "high") {
    entry.image.fetchPriority = "high";
  }
  return entry;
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

export function posterFor(id, area, gallery = false, category = false) {
  const regular = (gallery && canvasPosters[id]) || posters[id];
  const sharp = gallery && category && wideGallery.matches && !navigator.connection?.saveData
    ? categoryPosters[id] : null;
  if (!sharp && !regular) return null;
  let attached;

  function attach(spec, url) {
    if (!area.isConnected || area.querySelector(".poster-still")) return;
    const [, x, y, width, height, cellWidth = 288, cellHeight = 162] = spec;
    const still = document.createElementNS(ns, "svg");
    still.classList.add("preview-still", "poster-still");
    if (spec === sharp) still.classList.add("sharp-category-still");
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
    area.prepend(still);
    area.classList.add("has-preview-still");
  }

  return (urgent = false) => {
    const spec = sharp || regular;
    const url = posterUrl(spec[0]);
    const entry = decodedSheet(url, urgent);
    if (attached === entry) return;
    attached = entry;
    void entry.ready.then(() => attach(spec, url)).catch(() => {
      if (spec !== sharp || !regular || !area.isConnected) return;
      const fallbackUrl = posterUrl(regular[0]);
      void decodedSheet(fallbackUrl, urgent).ready.then(() => attach(regular, fallbackUrl)).catch(() => {});
    }); // The real demo remains independently available.
  };
}
