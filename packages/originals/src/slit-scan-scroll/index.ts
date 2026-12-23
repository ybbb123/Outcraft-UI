import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HASH, HEADER, type Texture } from "@outcraft/gl";
import { imageList, trackProgress } from "../_shared/series";
import { focusable } from "../_shared/focusable";

const MAX = 8;
const schema = {
  images: p.text("", { label: "Images", group: "Content", maxLength: 4000, description: "Comma-separated image URLs, up to 8, one per face. Empty uses the built-in series." }),
  drive: p.select("scroll", ["scroll", "drag", "auto"] as const, { label: "Drive", group: "Motion", description: "scroll: one face per screen of scrolling. drag: grab and turn it. auto: turns on its own." }),
  hold: p.number(2.6, { min: 0, max: 12, step: 0.1, unit: "s", label: "Hold", group: "Motion", description: "Rest on each face before turning on its own. 0 only turns when driven." }),
  span: p.number(0.75, { min: 0, max: 2.5, step: 0.01, unit: "s", label: "Time span", group: "Time", description: "How far in the past the last row lives. This is what twists the tower." }),
  from: p.select("top", ["top", "bottom", "middle"] as const, { label: "Leads from", group: "Time" }),
  axis: p.select("rows", ["rows", "columns"] as const, { label: "Slit", group: "Time", description: "rows: turns sideways, row by row. columns: rolls over, column by column." }),
  weight: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Weight", group: "Motion", description: "Light flicks round; heavy swings." }),
  size: p.number(1, { min: 0.3, max: 1, step: 0.01, label: "Face size", group: "Look", description: "1 fills the stage edge to edge at rest. Less makes a free-standing tower." }),
  shade: p.number(0.75, { min: 0, max: 1, step: 0.01, label: "Shading", group: "Look" }),
  gloss: p.number(0.5, { min: 0, max: 1, step: 0.01, label: "Gloss", group: "Look" }),
  blur: p.number(0.6, { min: 0, max: 1, step: 0.01, label: "Shutter blur", group: "Look" }),
  background: p.color("#0b0b0e", { label: "Background", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;

const HISTORY = 512, RATE = 120;

const FRAGMENT = `${HEADER}${HASH}
in vec2 vUv; out vec4 o;
uniform sampler2D uHist, uT0, uT1, uT2, uT3, uT4, uT5, uT6, uT7;
uniform float uAspects[${MAX}];
uniform vec2 uRes; uniform vec3 uBg;
uniform float uHead, uSpan, uFrom, uColumns, uFace, uShade, uGloss, uBlur, uCount;

float turnAt(float row, float shift) {
  float d = uFrom < 0.5 ? 1.0 - row : uFrom < 1.5 ? row : abs(row - 0.5) * 2.0;
  float back = (d * uSpan + shift) * ${RATE}.0;
  float i = floor(back), f = back - i;
  float a = texelFetch(uHist, ivec2(int(mod(uHead - i, ${HISTORY}.0)), 0), 0).r;
  float b = texelFetch(uHist, ivec2(int(mod(uHead - i - 1.0, ${HISTORY}.0)), 0), 0).r;
  return mix(a, b, f);
}
vec3 face(int i, vec2 uv, float lod) {
  if (i == 0) return textureLod(uT0, uv, lod).rgb; if (i == 1) return textureLod(uT1, uv, lod).rgb;
  if (i == 2) return textureLod(uT2, uv, lod).rgb; if (i == 3) return textureLod(uT3, uv, lod).rgb;
  if (i == 4) return textureLod(uT4, uv, lod).rgb; if (i == 5) return textureLod(uT5, uv, lod).rgb;
  if (i == 6) return textureLod(uT6, uv, lod).rgb; return textureLod(uT7, uv, lod).rgb;
}
vec4 slit(vec2 pix, float shift) {
  // Work in a frame where the tower stands along v and turns in the (h, depth) plane.
  vec2 uv = pix / uRes, st = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  if (uColumns > 0.5) { uv = vec2(uv.y, 1.0 - uv.x); st = vec2(st.y, -st.x); }
  float turn = turnAt(uv.y, shift), a = turn * 1.5707963;
  float slope = (turnAt(uv.y + 0.004, shift) - turnAt(uv.y - 0.004, shift)) * 1.5707963 / 0.008;
  float w = uFace, D = 1.7 * w, c = cos(a), s = sin(a);
  // One horizontal slit: a 2D ray against a square turned by this row's own angle.
  vec2 ro = vec2(0.0, w * 0.5 + D), rd = vec2(st.x, -D);
  mat2 R = mat2(c, -s, s, c);
  ro = R * ro; rd = R * rd;
  vec2 inv = 1.0 / (abs(rd) + 1e-6), t1 = -ro * sign(rd) * inv - inv * w * 0.5, t2 = -ro * sign(rd) * inv + inv * w * 0.5;
  float t = max(t1.x, t1.y);
  if (t > min(t2.x, t2.y) || t < 0.0) return vec4(0.0);
  vec2 hit = ro + rd * t, n = t1.x > t1.y ? vec2(-sign(rd.x), 0.0) : vec2(0.0, -sign(rd.y));
  // Which face, and where across it.
  float id = n.y > 0.5 ? 0.0 : n.x > 0.5 ? 1.0 : n.y < -0.5 ? 2.0 : 3.0;
  float u = dot(hit, vec2(n.y, -n.x)) / w + 0.5;
  float global = id + 4.0 * floor((turn - id) / 4.0 + 0.5);
  int img = int(mod(global, uCount));
  float v = st.y * t;               // perspective: nearer edges are taller
  float ta = uAspects[img], fa = uColumns > 0.5 ? uRes.x / uRes.y / w : w;
  vec2 q = uColumns > 0.5 ? vec2(0.5 - v / (uRes.x / uRes.y), u) : vec2(u, v + 0.5);
  fa = uColumns > 0.5 ? (uRes.x / uRes.y) / w : w;
  q = (q - 0.5) * (fa > ta ? vec2(1.0, ta / fa) : vec2(fa / ta, 1.0)) + 0.5;
  // Normal back in view space, tipped by how fast the twist is winding here.
  vec2 nv = vec2(n.x * c + n.y * s, -n.x * s + n.y * c);
  vec3 N = normalize(vec3(nv.x, -slope * dot(vec2(-nv.y, nv.x), vec2(nv.x, 1.0)) * 0.05, max(nv.y, 0.02)));
  float lod = log2(max(1920.0 / (max(uRes.x, 640.0) * (uColumns > 0.5 ? 1.0 : uFace * uRes.y / uRes.x)) / max(nv.y, 0.12) , 1.0));
  vec3 col = face(img, vec2(q.x, clamp(q.y, 0.0, 1.0)), lod);
  // Flat and facing you, the picture is untouched; light only acts on what has turned away.
  float key = dot(N, normalize(vec3(-0.45, 0.35, 1.0))) / 0.8696;
  col *= mix(1.0, 0.22 + 0.78 * clamp(key, 0.0, 1.22), uShade);
  float turned = smoothstep(0.0, 0.25, 1.0 - N.z);
  vec3 r = reflect(normalize(vec3(st * 0.35, -1.0)), N);
  col += (smoothstep(0.24, 0.0, abs(r.x + 0.62)) * 0.34 + pow(1.0 - N.z, 4.0) * 0.3) * uGloss * turned;
  float edge = min(u, 1.0 - u) * w * uRes.y;
  col += smoothstep(2.0, 0.0, edge) * 0.22 * turned * uShade;
  return vec4(col, 1.0);
}
void main() {
  // The sub-samples spread across the pixel and across the shutter, so edges and motion resolve together.
  float j = hash12(gl_FragCoord.xy);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 6; i++) {
    float k = (float(i) + j) / 6.0;
    vec2 off = vec2(fract(float(i) * 0.61803 + 0.1), (float(i) + 0.5) / 6.0) - 0.5;
    sum += slit(gl_FragCoord.xy + off, k * uBlur * 0.03);
  }
  sum /= 6.0;
  o = vec4(mix(uBg, sum.rgb / max(sum.a, 1e-3), sum.a) + (j - 0.5) / 255.0, 1.0);
}`;

export const slitScanScroll = defineOriginal({
  slug: "slit-scan-scroll",
  name: "Slit-Scan Scroll",
  tagline: "Scroll turns the page like a tower, and every row turns a moment late.",
  description:
    "Your pictures wrap a full-stage tower. Scrolling turns it to the next face, but like a slit-scan photograph every row shows a slightly earlier moment, so the turn winds down the tower like taffy, pulls taut and settles perfectly flat on the next picture. Each row is a true perspective slit traced against its own angle, with shutter blur and light that only touches what has turned away.",
  medium: "WebGL2 · per-row ray tracing · time buffer · shutter sampling",
  version: "2.0.0",
  tags: {
    mood: ["cinematic", "bold", "editorial", "surreal"],
    capability: ["image", "gallery", "transition", "3d"],
    interaction: ["scroll", "drag", "click", "touch", "ambient"],
    use: ["scroll section", "portfolio", "lookbook", "campaign", "hero carousel"],
  },
  cost: "low",
  schema,
  presets: {
    taffy: {},
    tower: { size: 0.5, span: 1.1, background: "#e9e4da" },
    roll: { axis: "columns", from: "bottom", span: 0.6 },
    ribbon: { span: 2, weight: 0.85, from: "middle", gloss: 0.9 },
    crisp: { span: 0.22, weight: 0.2, gloss: 0.2, blur: 0.3 },
  },
  reducedMotion: "slow",
  fallback: "linear-gradient(100deg, #ff8fb0, #ff7a55 38%, #1f3cff 40%, #0b0b0e)",
  guidance: {
    summary: "Full-bleed pictures on a tower that twists like taffy as you scroll and lands flat on each one.",
    use: ["Pinned scroll sections that step through 3–8 pictures", "Portfolio and lookbook openers", "Campaign pages with a few strong images"],
    avoid: ["Pictures containing text that must be read mid-turn", "More than one on a page"],
    notes: [
      "For a pinned section, wrap the stage in a tall element with data-oc-track and make the stage sticky: the faces then map exactly to the track.",
      "Without a track, each screen of scrolling turns one face, and it always settles flat.",
      "Dispatches outcraft:change on the host with { index } as each face lands, so captions in the DOM can follow.",
      "Images must be CORS-enabled.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const host = ctx.element;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    const history = new Float32Array(HISTORY), hist = gl.texture({ float: true, channels: 1, filter: "nearest" });
    const textures: Texture[] = Array.from({ length: MAX }, () => gl.texture({ flipY: true, mipmaps: true }));
    const aspects = new Float32Array(MAX).fill(1.6);
    for (const t of textures) t.upload(new Uint8Array([34, 34, 40, 255]), 1, 1);
    let key: string | null = null, count = 1, disposed = false;
    function load() {
      if (params.images === key) return;
      key = params.images;
      const list = imageList(params.images, MAX), mine = key;
      count = list.length;
      list.forEach((src, i) => ctx.loadImage(src).then(img => {
        if (disposed || key !== mine) return;
        textures[i]!.upload(img); aspects[i] = img.naturalWidth / Math.max(1, img.naturalHeight); ctx.invalidate();
      }).catch(() => {}));
    }
    load();

    let width = 1, height = 1, goal = 0, pos = 0, vel = 0, head = 0, carry = 0, rest = 0, lastScroll = window.scrollY, presses = -1, held = false, startX = 0, startGoal = 0, moved = 0, landed = 0, spin = 0;
    const res = new Float32Array(2);
    const onKey = (e: KeyboardEvent) => {
      const by = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (by && params.drive !== "scroll") { goal = Math.round(goal) + by; rest = 0; e.preventDefault(); }
    };
    host.addEventListener("keydown", onKey);
    const unfocus = focusable(host, "Picture tower. Arrow keys turn it."), cursor = host.style.cursor;

    return {
      resize(w, h) { width = w; height = h; },
      update(next) { params = next; load(); },
      frame(frame) {
        const dt = Math.min(frame.delta, 1 / 20), pt = frame.pointer, columns = params.axis === "columns";
        rest += dt;
        const y = window.scrollY, dy = y - lastScroll;
        lastScroll = y;
        let pinned = false;
        if (params.drive === "scroll") {
          const track = trackProgress(host);
          if (track !== null) { goal = track * (count - 1); pinned = true; rest = 0; }
          else if (dy) { goal += dy / (window.innerHeight || 1); rest = 0; }
        }
        // A press turns it; a drag holds it.
        if (presses >= 0 && pt.presses !== presses && pt.inside && !pinned) { held = true; startX = columns ? pt.y : pt.x; startGoal = goal; moved = 0; }
        presses = pt.presses;
        if (held) {
          const d = (columns ? pt.y : pt.x) - startX;
          moved = Math.max(moved, Math.abs(d));
          if (params.drive === "drag") { goal = startGoal - d * (columns ? -1.1 : 1.1); spin = columns ? pt.vy : -pt.vx; }
          rest = 0;
          if (!pt.down) { held = false; if (moved < 0.012) goal = Math.round(goal) + 1; else goal = Math.round(goal + Math.max(-0.6, Math.min(0.6, spin * 0.25))); }
        } else if (!pinned) {
          // Left alone, it always settles square; then, if asked, moves on.
          if (rest > 0.18) goal = Math.round(goal);
          if (params.hold > 0 && rest > params.hold + params.span + 0.8) { goal = Math.round(goal) + 1; rest = 0; }
        }
        host.style.cursor = params.drive === "drag" ? (held ? "grabbing" : "grab") : "";

        // Fixed-rate spring, recorded sample by sample: rows read this tape at their own delay.
        carry = Math.min(carry + dt, 0.1);
        const k = 150 - params.weight * 120, damp = 2 * Math.sqrt(k) * 0.92;
        while (carry >= 1 / RATE) {
          carry -= 1 / RATE;
          vel += ((goal - pos) * k - vel * damp) / RATE; pos += vel / RATE;
          head = (head + 1) % HISTORY; history[head] = pos;
        }
        if (Math.round(pos) !== landed && Math.abs(pos - Math.round(pos)) < 0.05) {
          landed = Math.round(pos);
          host.dispatchEvent(new CustomEvent("outcraft:change", { bubbles: true, detail: { index: ((landed % count) + count) % count } }));
        }
        hist.upload(history, HISTORY, 1);
        res[0] = width; res[1] = height;
        const uniforms: Record<string, unknown> = {};
        for (let i = 0; i < MAX; i++) uniforms[`uT${i}`] = textures[i];
        ctx.output();
        program.use().uniforms({
          ...(uniforms as Record<string, Texture>), uHist: hist, uAspects: aspects, uRes: res, uBg: rgb(params.background), uHead: head,
          uSpan: Math.min(params.span, (HISTORY - 12) / RATE), uFrom: params.from === "top" ? 0 : params.from === "bottom" ? 1 : 2, uColumns: columns ? 1 : 0,
          uFace: (columns ? 1 : width / height) * params.size, uShade: params.shade, uGloss: params.gloss, uBlur: params.blur, uCount: count,
        });
        gl.fullscreen();
      },
      dispose() { disposed = true; host.style.cursor = cursor; unfocus(); host.removeEventListener("keydown", onKey); },
    };
  },
});
