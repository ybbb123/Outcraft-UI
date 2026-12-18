// Render captured pixels with a native image layer, independently of the
// script-only component runtime. The same stage owns both layers.
import posters from "./preview-posters.mjs";
import canvasPosters from "./canvas-posters.mjs";
import categoryPosters from "./category-poster-manifest.mjs";
import retina from "./retina-poster-manifest.mjs";
import sharp from "./sharp-poster-manifest.mjs";

// Variant migrations use an exact capture for all densities, never an
// old atlas cell from a different implementation.
const superseded = { "shadcn/accordion": ["radix-nova-accordion-3e6205a5b86b.webp", 0, 0, 1024, 576, 1024, 576] };

const decoded = new Map();
let decodedBytes = 0;
const posterUrl = filename => new URL("posters/" + filename, import.meta.url).href;
const prefersLean = () => navigator.connection?.saveData ||
  /^(?:slow-)?2g$/.test(navigator.connection?.effectiveType ?? "");
const highDensity = matchMedia("(min-resolution: 1.5dppx)");

export function needsRetinaPoster(width, height, dpr, pixels) {
  if (dpr < 1.5 || width <= 0 || height <= 0) return false;
  return Math.min(width, height * 16 / 9) * Math.min(dpr, 2) > pixels * 1.12;
}
function select(id, gallery, category, inspector) {
  if (superseded[id]) return superseded[id];
  const high = !prefersLean() && highDensity.matches && (gallery || inspector) ? retina[id] : null;
  const exact = !prefersLean() && (gallery || inspector) ?
    (category && categoryPosters[id] || sharp[id] || categoryPosters[id]) : null;
  return high || exact || (gallery && canvasPosters[id]) || posters[id];
}

// Predecode at most a short category strip, not every component in a library.
// Bound references; the image cache can still reuse immutable URLs after that.
export async function warmCategoryPosters(rows) {
  if (prefersLean() || document.hidden) return;
  const specs = new Map(rows.slice(0, 4).map(row => {
    const spec = select(row.id, true, true, false);
    return [spec?.[0], spec];
  }));
  await Promise.all([...specs.entries()].filter(([filename]) => filename).map(([filename,spec]) => {
    if (decoded.has(filename)) return decoded.get(filename).settled;
    const image = new Image();
    image.fetchPriority = "low";
    const entry = { image, bytes: spec[3] * spec[4] * 4 };
    image.src = posterUrl(filename);
    entry.settled = image.decode().catch(() => {
      if (decoded.get(filename) === entry) { decoded.delete(filename); decodedBytes -= entry.bytes; }
    });
    decoded.set(filename, entry);
    decodedBytes += entry.bytes;
    while (decodedBytes > 12 * 1024 * 1024 && decoded.size > 1) {
      const oldest = decoded.keys().next().value;
      decodedBytes -= decoded.get(oldest).bytes;
      decoded.delete(oldest);
    }
    return entry.settled;
  }));
}
export function hasExactInspectorArt(id) {
  return Boolean(superseded[id]) || !prefersLean() && Boolean(categoryPosters[id] || sharp[id] || (highDensity.matches && retina[id]));
}
export function posterFor(id, area, gallery = false, category = false, inspector = false) {
  const primary = select(id, gallery, category, inspector);
  if (!primary) return null;
  let layer, image;
  let urgency = 0;
  function show(spec, urgent) {
    if (!spec) return;
    const [file, x, y, width, height, tileWidth = 288, tileHeight = 162] = spec;
    layer = document.createElement("div");
    layer.className = "preview-still poster-still native-poster";
    layer.hidden = true;
    layer.setAttribute("aria-hidden", "true");
    const tile = document.createElement("div");
    tile.className = "poster-tile";
    tile.style.setProperty("--tile-ratio", String(tileWidth / tileHeight));
    image = new Image(width, height);
    image.alt = "";
    image.decoding = "async";
    image.fetchPriority = urgent ? "high" : "low";
    image.style.width = (100 * width / tileWidth) + "%";
    image.style.height = (100 * height / tileHeight) + "%";
    image.style.left = (-100 * x / tileWidth) + "%";
    image.style.top = (-100 * y / tileHeight) + "%";
    tile.append(image);
    layer.append(tile);
    area.prepend(layer);
    image.src = posterUrl(file);
    const captured = layer;
    void image.decode().then(() => {
      if (layer !== captured) return;
      area.classList.add("has-preview-still");
      captured.hidden = false;
    }).catch(() => {
      if (layer !== captured) return;
      captured.remove();
      if (superseded[id]) return;
      const fallback = [sharp[id], categoryPosters[id], canvasPosters[id], posters[id]]
        .find(other => other && other !== primary);
      if (spec === primary && fallback !== primary) show(fallback, urgent);
    });
  }
  return (urgent = false) => {
    if (!layer) show(primary, urgent);
    if (urgent && urgency === 0 && image) image.fetchPriority = "high";
    urgency = urgency || Number(urgent);
  };
}
