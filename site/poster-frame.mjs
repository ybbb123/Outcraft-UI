// Preview pictures are captured from the current local demos, not invented
// approximations. Share the decode while an atlas is used by nearby cards.
import posters from "./preview-posters.mjs";
import canvasPosters from "./canvas-posters.mjs";
const cache = new Map();
const ns = "http://www.w3.org/2000/svg";

export function posterFor(id, area, gallery = false) {
  const spec = (gallery && canvasPosters[id]) || posters[id];
  if (!spec) return null;
  const [filename,x,y,width,height] = spec;
  const url = new URL("posters/" + filename, import.meta.url).href;
  let attached;
  return (urgent = false) => {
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
    if (attached === entry) return;
    attached = entry;
    void entry.ready.then(() => {
      if (!area.isConnected || area.querySelector(".poster-still")) return;
      const still = document.createElementNS(ns, "svg");
      still.classList.add("preview-still","poster-still");
      still.setAttribute("viewBox", "0 0 288 162");
      still.setAttribute("preserveAspectRatio", "xMidYMid meet");
      still.setAttribute("aria-hidden", "true");
      still.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;background:white;overflow:hidden";
      const tile = document.createElementNS(ns, "svg");
      tile.setAttribute("width", "288");
      tile.setAttribute("height", "162");
      tile.setAttribute("viewBox", [x, y, 288, 162].join(" "));
      tile.setAttribute("overflow", "hidden");
      const image = document.createElementNS(ns, "image");
      image.setAttribute("width", width); image.setAttribute("height",height);
      image.setAttribute("href",url);
      tile.append(image);
      still.append(tile);
      area.prepend(still);
      area.classList.add("has-preview-still");
    }).catch(() => {}); // The real demo remains independently available.
  };
}
