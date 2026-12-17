// Original demo-only artwork. It changes sample content, never component code.
const palettes = [
  ["#2a1757", "#b674f0", "#fed4a1", "#5143a6"],
  ["#122b54", "#4faada", "#d4f5ff", "#1c7db3"],
  ["#54234b", "#f48479", "#fff2ae", "#ab3970"],
  ["#173941", "#6bbda2", "#d4eea3", "#247368"],
  ["#4a261f", "#dfa25c", "#fff2c5", "#a65f42"],
  ["#202348", "#707ee2", "#e5ebff", "#4e54b2"],
  ["#26314e", "#847dd5", "#f7c8e5", "#4f5590"],
];
const uri = (markup, viewBox = "0 0 480 280") => {
  const [, , width, height] = viewBox.split(" ");
  return "data:image/svg+xml," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${markup}</svg>`,
  ).replaceAll("'", "%27");
};

function landscape(index, effect = "") {
  const [shadow, sky, sun, foreground] = palettes[index % palettes.length];
  const x = 296 - (index % 3) * 63;
  const muted = effect === "mono";
  return uri(`
    <defs>
      <linearGradient id="sky" x2=".2" y2="1" gradientUnits="objectBoundingBox">
        <stop stop-color="${muted ? "#273442" : shadow}"/>
        <stop offset="1" stop-color="${muted ? "#a0b2bb" : sky}"/>
      </linearGradient>
      <pattern id="star" width="39" height="35" patternUnits="userSpaceOnUse">
        <circle cx="5" cy="6" r=".65" fill="white" opacity=".4"/>
        <circle cx="23" cy="22" r=".45" fill="white" opacity=".34"/>
      </pattern>
      <filter id="blur"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>
    <rect width="480" height="280" fill="url(#sky)"/>
    <g ${effect === "blur" ? 'filter="url(#blur)"' : ""}>
      <rect width="480" height="170" fill="url(#star)"/>
      <circle cx="${x}" cy="99" r="41" fill="${muted ? "#e0e7e7" : sun}"/>
      <path d="M0 210 102 131l51 32 64-51 63 77 110-66 90 62v95H0Z" fill="${muted ? "#607382" : foreground}"/>
      <path d="M0 222 100 182l97 45 73-18 78 28 132-70v113H0Z" fill="${muted ? "#2b3e49" : shadow}"/>
      <path d="m164 280 61-27h35l56 27z" fill="${sun}" opacity=".2"/>
    </g>`);
}

function avatar(index) {
  const [shadow, sky, sun, foreground] = palettes[index % palettes.length];
  return uri(`
    <rect width="100" height="100" rx="22" fill="${sky}"/>
    <path d="M9 100c2-31 17-42 41-42s39 11 41 42" fill="${foreground}"/>
    <circle cx="50" cy="43" r="23" fill="${sun}"/>
    <path d="M27 45c-7-18 6-31 21-31 16 0 28 11 27 28-4-2-8-8-10-13-10 6-22 9-38 16" fill="${shadow}"/>
    <path d="M45 50q5 5 10 0" fill="none" stroke="${shadow}" stroke-width="2" stroke-linecap="round"/>`, "0 0 100 100");
}

function card() {
  return uri(`
    <defs><linearGradient id="card" x2="1" y2="1"><stop stop-color="#1d1844"/><stop offset="1" stop-color="#6943c7"/></linearGradient></defs>
    <rect width="480" height="280" rx="28" fill="url(#card)"/>
    <circle cx="389" cy="98" r="96" fill="#ded2ff" opacity=".15"/>
    <circle cx="445" cy="158" r="108" fill="#ded2ff" opacity=".16"/>
    <rect x="34" y="73" width="53" height="41" rx="8" fill="#d8c8ee"/>
    <path d="M46 201h46m14 0h46m14 0h46m14 0h46M45 231h94" fill="none" stroke="#ebe0ff" stroke-width="7" stroke-linecap="round"/>
    <text x="35" y="45" fill="#fff" font-family="system-ui" font-size="19" font-weight="700">OUTCRAFT · SAMPLE</text>`);
}

const illustrated = new Set([
  "daisy-ui/mask", "daisy-ui/list", "daisy-ui/hover-gallery", "daisy-ui/hover-3d",
  "daisy-ui/diff", "daisy-ui/carousel", "daisy-ui/card", "daisy-ui/avatar",
  "shoelace/image-comparer", "shoelace/carousel-item", "shoelace/carousel",
  "shoelace/card", "shoelace/animated-image",
]);

export function localizePreview(id, html) {
  if (!html) return html;
  if (id === "shoelace/divider") return `<section style="width:min(270px,100%);color:#33343d">
    <strong>Workspace</strong><p style="margin:4px 0 0;color:#626571">Settings for the entire team</p>
    <sl-divider style="--spacing:12px"></sl-divider>
    <strong>Personal</strong><p style="margin:4px 0 0;color:#626571">Preferences only you can see</p>
  </section>`;
  // A fixed 16rem demo canvas clips the bottom-anchored toast on phones.
  if (id === "daisy-ui/toast")
    return html.replace('class="w-full h-64 relative"', 'class="w-full relative" style="height:min(12rem,calc(100dvh - 32px))"');
  if (!illustrated.has(id)) return html;
  let photo = 0;
  const layout = {
    "daisy-ui/carousel": '<style>body>.carousel{width:min(100%,360px)}.carousel>.carousel-item{width:100%}.carousel-item img{width:100%;height:min(150px,68dvh);object-fit:cover}</style>',
    "daisy-ui/hover-3d": '<style>body>.hover-3d{margin:0}.hover-3d figure img{max-height:66dvh;width:auto}</style>',
    "shoelace/image-comparer": '<style>sl-image-comparer{width:min(100%,50dvh,360px)}sl-image-comparer img{display:block;width:100%}</style>',
  }[id] ?? "";
  return layout + html.replace(/<(?:img|sl-animated-image)\b[^>]*>/gi, tag => {
    if (!/\bsrc=(["'])https?:\/\//i.test(tag)) return tag;
    const n = photo++;
    let src, description = "Illustrated mountain landscape";
    if (id === "shoelace/animated-image") {
      src = new URL("./demos/media/preview-signal.gif", import.meta.url).href;
      description = "Animated violet signal crossing an illustrated grid";
    } else if (id === "daisy-ui/avatar" || id === "daisy-ui/list") {
      src = avatar(n);
      description = "Illustrated profile avatar";
    } else if (id === "daisy-ui/hover-3d") {
      src = card();
      description = "Illustrated sample card";
    } else if (id === "daisy-ui/diff" || id === "shoelace/image-comparer") {
      src = landscape(0, id === "daisy-ui/diff" && n ? "blur"
        : id === "shoelace/image-comparer" && !n ? "mono" : "");
      description = n ? "Second version of the illustrated scene" : "First version of the illustrated scene";
    } else {
      src = landscape(n);
    }
    const revised = tag.replace(/\bsrc=(["'])https?:\/\/[^"']+\1/i, `src="${src}"`);
    return /\balt=(["'])/i.test(revised)
      ? revised.replace(/\balt=(["'])[^"']*\1/i, `alt="${description}"`)
      : revised.replace(/>$/, ` alt="${description}">`);
  });
}
