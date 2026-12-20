// Outcraft Originals: components authored from generic interaction ideas.
// No publisher code, images, DOM, dependencies, or external stylesheet.
const frame = (label, body) => `<section class="utility-kit" aria-label="${label}">${body}</section>`;

const bars = (points) => points.map((v, i) =>
  `<rect x="${36 + i * 18}" y="${102-v}" width="10" height="${v}" rx="3"/>`).join("");

function revision(root) {
  const earlier = `<svg viewBox="0 0 334 133" aria-hidden="true"><rect width="334" height="133" fill="#efedf6"/>
    <text x="27" y="42" fill="#3c3655" font-size="18" font-weight="650">Reading room</text>
    <path d="M27 105H192" stroke="#b9b3cb" stroke-width="1"/><g fill="#9b91b7">${bars([15,27,18,36,26,43,37,53])}</g>
    <circle cx="277" cy="73" r="26" fill="#c6bed9"/><path d="M263 74h28m-14-14v28" stroke="#675a84" stroke-width="2"/></svg>`;
  const refined = `<svg viewBox="0 0 334 133" aria-hidden="true"><rect width="334" height="133" fill="#162e26"/>
    <text x="27" y="42" fill="#f7ffe9" font-size="18" font-weight="650">Reading room</text>
    <path d="M27 105H192" stroke="#537961" stroke-width="1"/><g fill="#9bd796">${bars([15,27,18,36,26,43,37,53])}</g>
    <circle cx="277" cy="73" r="26" fill="#aed5a0"/><path d="m265 73 8 8 15-15" fill="none" stroke="#294f32" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  root.innerHTML = frame("Revision Wipe", `<div class="revision-art">${earlier}<div class="revision-after">${refined}</div>
    <span class="revision-line" aria-hidden="true"><span>↔</span></span></div>
    <label class="revision-controls"><span>Refined</span><input type="range" min="0" max="100" value="58" aria-label="Percentage of refined design shown"><span>Earlier</span></label>`);
  const range = root.querySelector("input");
  const art = root.querySelector(".revision-art");
  function paint() {
    art.style.setProperty("--cut", range.value + "%");
    range.setAttribute("aria-valuetext", range.value + "% refined design");
  }
  // The split itself is draggable; the native range remains the keyboard
  // and assistive-technology control for the same value.
  let activePointer = null;
  function drag(event) {
    const bounds = art.getBoundingClientRect();
    range.value = String(Math.round((event.clientX - bounds.left) * 100 / bounds.width));
    paint();
  }
  art.addEventListener("pointerdown", event => {
    activePointer = event.pointerId;
    art.setPointerCapture(event.pointerId);
    drag(event);
  });
  art.addEventListener("pointermove", event => {
    if (activePointer === event.pointerId) drag(event);
  });
  art.addEventListener("lostpointercapture", () => { activePointer = null; });
  range.addEventListener("input", paint);
  paint();
}

const waypoints = [
  { tab:"Sketch", title:"Find the shape.", copy:"Choose one idea and strip it down to the first useful move.",
    accent:"#c785ff", art:'<path d="M26 68 69 20l57 29-58 54z" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="69" cy="20" r="6" fill="currentColor"/><path d="M70 20v82M26 68l100-19" stroke="currentColor" stroke-dasharray="3 6"/>' },
  { tab:"Test", title:"Try it in context.", copy:"Run a quick check with real content and a narrow screen.",
    accent:"#86e4ce", art:'<rect x="44" y="17" width="67" height="87" rx="9" fill="none" stroke="currentColor" stroke-width="3"/><path d="m60 62 12 12 23-28" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M68 27h19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' },
  { tab:"Release", title:"Give it a home.", copy:"Ship a small version, record what changed, and see what people use.",
    accent:"#ffbf86", art:'<path d="M75 22 124 46v43L75 112 26 89V46zM26 46l49 25 49-25M75 71v41M51 34l49 24v21" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="3"/>' },
];
function waypoint(root) {
  root.innerHTML = frame("Waypoint Story", `<div class="waypoint-rail" role="tablist" aria-label="Design steps">
    ${waypoints.map((item,i) => `<button type="button" role="tab" id="waypoint-${i}" aria-controls="waypoint-page" data-step="${i}">${item.tab}</button>`).join("")}</div>
    <section role="tabpanel" id="waypoint-page" class="waypoint-page" tabindex="0">
      <div><p class="waypoint-index"></p><h2></h2><p class="waypoint-copy"></p></div>
      <svg viewBox="0 0 150 124" aria-hidden="true"></svg></section>
    <div class="waypoint-nav"><button type="button" data-move="-1">← Previous</button><button type="button" data-move="1">Next →</button></div>`);
  const tabs = [...root.querySelectorAll("[role=tab]")];
  const slides = root.querySelector(".waypoint-page");
  const previous = root.querySelector('[data-move="-1"]');
  const next = root.querySelector('[data-move="1"]');
  let step = 0;
  function pick(i, focusTab = false) {
    step = Math.max(0, Math.min(i, tabs.length - 1));
    const entry = waypoints[step];
    for (const [n, tab] of tabs.entries()) {
      tab.setAttribute("aria-selected", String(n === step));
      tab.tabIndex = n === step ? 0 : -1;
    }
    slides.setAttribute("aria-labelledby", tabs[step].id);
    slides.style.setProperty("--waypoint-accent", entry.accent);
    slides.querySelector(".waypoint-index").textContent = "0" + (step + 1) + " / 0" + tabs.length;
    slides.querySelector("h2").textContent = entry.title;
    slides.querySelector(".waypoint-copy").textContent = entry.copy;
    slides.querySelector("svg").innerHTML = entry.art;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const motion of slides.getAnimations()) motion.cancel();
      slides.animate([{ opacity: .78, transform: "translateY(2px)" }, { opacity: 1, transform: "none" }], { duration: 170 });
    }
    previous.disabled = step === 0;
    next.disabled = step === tabs.length - 1;
    if (focusTab) tabs[step].focus();
    else if (document.activeElement === next && next.disabled) previous.focus();
    else if (document.activeElement === previous && previous.disabled) next.focus();
  }
  for (const [n, tab] of tabs.entries()) {
    tab.addEventListener("click", () => pick(n));
    tab.addEventListener("keydown", event => {
      const keys = { ArrowLeft:(n-1+tabs.length)%tabs.length, ArrowRight:(n+1)%tabs.length, Home:0, End:tabs.length-1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      pick(keys[event.key], true);
    });
  }
  previous.addEventListener("click", () => pick(step-1));
  next.addEventListener("click", () => pick(step+1));
  pick(0);
}

function lens(root) {
  const hills = 'M-20 30Q85-14 133 40T341 36M-20 48Q85 4 133 58T341 54M-20 66Q85 22 133 76T341 72M-20 84Q85 40 133 94T341 90M-20 102Q85 58 133 112T341 108M-20 120Q85 76 133 130T341 126M-20 138Q85 94 133 148T341 144';
  const map = `<g id="lens-map" font-family="ui-monospace,monospace"><rect width="320" height="150" fill="#e8eee3"/>
    <path d="${hills}" fill="none" stroke="#adbd9d" stroke-width="1.25"/>
    <path d="M-10 128Q53 80 109 116Q149 142 169 96Q201 31 233 62Q268 94 327 26" fill="none" stroke="#5a90a3" stroke-width="7"/>
    <path d="M10 112 56 92 102 98 137 63 181 54 225 34 281 56 315 50" fill="none" stroke="#865f47" stroke-width="2" stroke-dasharray="3 4"/>
    <circle cx="138" cy="64" r="4" fill="#b15d42"/><text x="144" y="59" fill="#3f503e" font-size="9">COVE</text>
    <circle cx="222" cy="34" r="4" fill="#b15d42"/><text x="230" y="29" fill="#3f503e" font-size="9">RIDGE</text>
    <circle cx="58" cy="93" r="4" fill="#b15d42"/><text x="48" y="84" fill="#3f503e" font-size="9">GATE</text></g>`;
  root.innerHTML = frame("Field Lens", `<svg class="field-map" viewBox="0 0 320 150" tabindex="0" role="img"
    aria-label="Trail map with a movable 2× magnifier. Use arrow keys to move and Home to reset.">
    <defs>${map}<clipPath id="lens-window"><circle cx="139" cy="70" r="32"/></clipPath></defs>
    <use href="#lens-map"/><g clip-path="url(#lens-window)"><use class="lens-zoom" href="#lens-map"/></g>
    <circle class="lens-ring" cx="139" cy="70" r="32" fill="none" stroke="#223f35" stroke-width="2.5"/>
    <circle class="lens-ring" cx="139" cy="70" r="34" fill="none" stroke="#f7f9ed" stroke-width="2"/></svg>
    <div class="lens-actions"><span><strong>2×</strong> Magnification</span><button type="button">Reset lens</button></div>`);
  const svg = root.querySelector(".field-map");
  const zoom = root.querySelector(".lens-zoom");
  const circles = root.querySelectorAll("#lens-window circle,.lens-ring");
  let pos = [139,70];
  let pointer = null;
  function place(x,y) {
    pos=[Math.max(33,Math.min(287,x)),Math.max(33,Math.min(117,y))];
    const [px,py] = pos;
    zoom.setAttribute("transform", `translate(${-px} ${-py}) scale(2)`);
    for (const c of circles) { c.setAttribute("cx",px);c.setAttribute("cy",py); }
  }
  function locate(event) {
    const transform = svg.getScreenCTM();
    if (!transform) return;
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(transform.inverse());
    place(point.x,point.y);
  }
  svg.addEventListener("pointerdown", event => {
    pointer = event.pointerId;
    svg.setPointerCapture(event.pointerId);
    locate(event);
  });
  svg.addEventListener("pointermove", event => { if (event.pointerType === "mouse" || event.pointerId === pointer) locate(event); });
  svg.addEventListener("lostpointercapture", () => { pointer = null; });
  const reset = () => place(139,70);
  svg.addEventListener("keydown", event => {
    const offsets={ArrowLeft:[-9,0],ArrowRight:[9,0],ArrowUp:[0,-9],ArrowDown:[0,9]};
    if (event.key === "Home") {
      event.preventDefault();
      reset();
    } else if (Object.hasOwn(offsets,event.key)) {
      event.preventDefault();
      const [x,y]=offsets[event.key];
      place(pos[0]+x,pos[1]+y);
    }
  });
  root.querySelector("button").addEventListener("click", reset);
  reset();
}

const controls = { "revision-wipe":revision, "waypoint-story":waypoint, "field-lens":lens };
export async function renderControl(root,id) {
  if (!Object.hasOwn(controls,id)) return false;
  controls[id](root);
  const link=document.createElement("link");
  link.rel="stylesheet";
  link.href=new URL("./controls.css",import.meta.url);
  await new Promise((resolve,reject)=>{
    link.addEventListener("load",resolve,{once:true});
    link.addEventListener("error",reject,{once:true});
    document.head.append(link);
  });
  return true;
}
