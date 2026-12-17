// Preview pictures are captured from the current local demos, not invented
// approximations. Share the decode while an atlas is used by nearby cards.
import posters from "./preview-posters.mjs";
const cache = new Map();
const ns = "http://www.w3.org/2000/svg";

export function posterFor(id, area) {
  const spec = posters[id];
  if (!spec) return null;
  const [filename,x,y,width,height] = spec;
  const url = new URL("posters/" + filename, import.meta.url).href;
  return (urgent = false) => {
    let ready = cache.get(url);
    if (!ready) {
      const image = new Image();
      image.fetchPriority = urgent ? "auto" : "low";
      image.src = url;
      ready = image.decode().catch(error => { cache.delete(url); throw error; });
      cache.set(url, ready);
    }
    void ready.then(() => {
      if (!area.isConnected || area.querySelector(".poster-still")) return;
      const still = document.createElementNS(ns, "svg");
      still.classList.add("preview-still","poster-still");
      still.setAttribute("viewBox", [x,y,288,162].join(" "));
      still.setAttribute("preserveAspectRatio", "xMidYMid meet");
      still.setAttribute("aria-hidden", "true");
      still.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;background:white;overflow:hidden";
      const image = document.createElementNS(ns, "image");
      image.setAttribute("width", width); image.setAttribute("height",height);
      image.setAttribute("href",url);
      still.append(image);
      area.prepend(still);
      area.classList.add("has-preview-still");
    }).catch(() => {}); // The real demo remains independently available.
  };
}
