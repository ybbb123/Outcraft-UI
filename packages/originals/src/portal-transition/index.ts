import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { COLOR, FULLSCREEN_VERTEX, HASH, HEADER, NOISE, type Texture } from "@outcraft/gl";
import { ease } from "@outcraft/motion";
import { imageList, trackProgress } from "../_shared/series";
import { FIT } from "../_shared/subject";

const schema = {
  images: p.text("", { label: "Images", group: "Scenes", maxLength: 4000, description: "Comma-separated image URLs, up to 8. Empty uses the built-in series." }),
  effect: p.select("portal", ["portal", "ink", "burn", "ripple", "tunnel"] as const, { label: "Effect", group: "Transition" }),
  drive: p.select("auto", ["auto", "click", "scroll", "manual"] as const, { label: "Drive", group: "Transition", description: "auto: plays on its own, and on click. scroll: scrubbed by a tall parent. manual: you animate Progress." }),
  progress: p.number(0, { min: 0, max: 1, step: 0.001, label: "Progress", group: "Transition", description: "With Drive set to manual: 0 is the first picture, 1 is the last." }),
  duration: p.number(2.2, { min: 0.3, max: 6, step: 0.05, unit: "s", label: "Duration", group: "Transition" }),
  hold: p.number(1.6, { min: 0, max: 8, step: 0.1, unit: "s", label: "Hold", group: "Transition" }),
  depth: p.number(1, { min: 0, max: 2, step: 0.01, label: "Depth", group: "Look", description: "How far behind the opening the next picture sits." }),
  edgeWidth: p.number(0.5, { min: 0.05, max: 1, step: 0.01, label: "Edge width", group: "Look" }),
  edgeColor: p.color("#ffe2c4", { label: "Edge light", group: "Look" }),
  glow: p.number(0.7, { min: 0, max: 2, step: 0.01, label: "Spill", group: "Look", description: "Light the opening throws onto the picture around it." }),
  scale: p.number(1, { min: 0.3, max: 3, step: 0.01, label: "Pattern scale", group: "Look" }),
};
type Params = ParamsOf<typeof schema>;
const EFFECTS = { portal: 0, ink: 1, burn: 2, ripple: 3, tunnel: 4 } as const;

const FRAGMENT = `${HEADER}${HASH}${NOISE}${COLOR}${FIT}
in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB;
uniform vec2 uOrigin;
uniform float uAspect, uAspectA, uAspectB, uProgress, uEffect, uTime, uEdge, uPattern, uDepth, uGlow;
uniform vec3 uEdgeColor;
vec3 A(vec2 uv) { return texture(uA, fitUv(uv, uAspect, uAspectA, 0.0)).rgb; }
vec3 B(vec2 uv) { return texture(uB, fitUv(uv, uAspect, uAspectB, 0.0)).rgb; }
vec3 split(vec2 uv, vec2 e, float side) {
  return side < 0.5 ? vec3(A(uv - e).r, A(uv).g, A(uv + e).b) : vec3(B(uv - e).r, B(uv).g, B(uv + e).b);
}
void main() {
  vec2 S = vec2(uAspect, 1.0), p = vUv * S, o2 = uOrigin * S, q = p - o2;
  float t = uProgress, live = smoothstep(0.0, 0.04, t) * smoothstep(1.0, 0.96, t), arc = sin(t * 3.14159265);
  float far = length(max(abs(o2), abs(S - o2)));
  vec3 col;
  if (uEffect < 0.5) {
    // An opening with a thick rim of liquid glass; behind it, the next room at its own distance.
    float r = length(q), a = atan(q.y, q.x);
    float w = 0.02 + uEdge * 0.10 * (0.35 + 0.65 * arc);
    float wob = snoise(vec3(cos(a) * 1.3 * uPattern, sin(a) * 1.3 * uPattern, uTime * 0.35)) * 0.045 + snoise(vec3(cos(a) * 3.2 * uPattern, sin(a) * 3.2 * uPattern, uTime * 0.6 + 4.0)) * 0.012;
    float R = t * (far + w * 2.0 + 0.1) - w * 0.4, d = r - R - wob * live * min(1.0, R * 4.0);
    vec2 dir = q / max(r, 1e-4);
    // The rim is a half torus: its normal swings from inward to outward across the band.
    float k = clamp(d / w, -1.0, 1.0), h = sqrt(1.0 - k * k), band = step(abs(d), w) * live;
    float zoom = 1.0 + (1.0 - t) * 0.42 * uDepth;
    vec2 inner = uOrigin + (q / zoom) / S + (0.5 - uOrigin) * (1.0 - 1.0 / zoom);
    vec3 b = B(inner), near = A(vUv + dir / S * exp(-max(d, 0.0) * 9.0) * 0.035 * live);
    // The wall of the opening: the next picture starts in shadow and comes into its own light.
    b *= 1.0 - 0.75 * uDepth * exp(-max(-d - w * 0.5, 0.0) * 9.0) * live;
    vec3 spill = mix(uEdgeColor, textureLod(uB, vec2(0.5), 7.0).rgb * 1.4, 0.45);
    near *= 1.0 - 0.35 * exp(-max(d - w, 0.0) * 16.0) * live;
    near += near * spill * uGlow * exp(-max(d - w, 0.0) * 5.0) * live * 1.3;
    col = mix(b, near, smoothstep(-0.002, 0.002, d));
    if (band > 0.0) {
      vec3 n = vec3(dir * k, h);
      vec2 bend = dir / S * (-k) * (1.0 - h) * 0.22;
      float side = smoothstep(-0.35, 0.35, k);
      vec2 e = dir / S * 0.010 * (1.0 - h);
      vec3 g = mix(split(inner + bend, e, 1.0), split(vUv + bend, e, 0.0), side);
      vec3 l = normalize(vec3(-0.5, 0.7, 0.55)), l2 = normalize(vec3(0.7, -0.5, 0.35));
      float spec = pow(max(dot(n, normalize(l + vec3(0, 0, 1))), 0.0), 70.0) + 0.45 * pow(max(dot(n, normalize(l2 + vec3(0, 0, 1))), 0.0), 40.0);
      float fres = pow(1.0 - h, 2.5);
      g = g * (1.05 - 0.25 * fres) + uEdgeColor * (fres * 0.35 + spec * 1.2) + iridescence(k * 0.6 + a * 0.32 + uTime * 0.05) * fres * 0.22;
      col = mix(col, g, smoothstep(1.0, 0.97, abs(k)) * live);
    }
  } else if (uEffect < 1.5) {
    // Ink: tongues race ahead, the body follows, and the wet edge is darkest.
    vec2 s = q * uPattern;
    vec2 warp = vec2(fbm(vec3(s * 1.7, uTime * 0.05), 4), fbm(vec3(s * 1.7 + 9.2, uTime * 0.05), 4));
    float f = fbm(vec3(s * 2.4 + warp * 1.6, uTime * 0.04), 5), fine = fbm(vec3(s * 9.0 + warp * 4.0, 2.0), 3);
    float r = length(q), reach = t * (far + 0.75) - 0.35, d = r - reach + f * 0.42 + fine * 0.07;
    float m = smoothstep(0.006, -0.006, d), veil = smoothstep(0.16 + uEdge * 0.1, 0.0, d) * live;
    vec2 g = vec2(dFdx(d), dFdy(d)); g /= max(length(g), 1e-5);
    vec3 a = A(vUv + g / S * veil * 0.018), b = B(vUv - g / S * exp(d * 14.0) * 0.03 * live * uDepth);
    vec3 deep = textureLod(uB, vec2(0.5), 6.0).rgb * 0.35;
    a = mix(a, a * mix(vec3(1.0), deep * 1.6 + 0.1, 0.9), veil * veil);
    b = mix(b, b * (deep + 0.25), exp(min(d, 0.0) * 26.0) * live * 0.85);
    b += uEdgeColor * exp(-pow((d + 0.012) / 0.006, 2.0)) * 0.25 * live * uGlow;
    col = mix(a, b, m);
  } else if (uEffect < 2.5) {
    // Burn: paper browns, chars and glows along a creeping line, then is gone.
    vec2 s = p * uPattern;
    float n = fbm(vec3(s * 2.2, 1.7), 5) * 0.5 + 0.5, fine = fbm(vec3(s * 16.0, 3.0), 3) * 0.5;
    float d = length(q) / far * 0.62 + n * 0.5 + fine * 0.035 - (t * 1.42 - 0.12), w = 0.03 + uEdge * 0.07;
    float heat = smoothstep(w * 2.6, 0.0, d) * live, burnt = smoothstep(w, 0.0, d) * live;
    vec3 a = A(vUv + vec2(snoise(vec3(s * 5.0, uTime * 1.4)), snoise(vec3(s * 5.0 + 7.0, uTime * 1.4))) * 0.004 * heat);
    a = mix(a, a * vec3(0.62, 0.38, 0.2), heat * 0.85);
    a = mix(a, vec3(0.018, 0.013, 0.012) * (1.0 + fine), smoothstep(0.35, 0.85, burnt));
    float flick = 0.65 + 0.35 * snoise(vec3(s * 13.0, uTime * 2.2)), line = exp(-pow((d - w * 0.12) / (w * 0.13), 2.0)) * live;
    float veins = step(0.0, d) * smoothstep(0.55, 0.95, burnt) * smoothstep(0.1, 0.0, abs(snoise(vec3(s * 26.0, uTime * 0.2)))) * 0.7 * live;
    vec3 ember = mix(vec3(1.0, 0.22, 0.03), vec3(1.0, 0.78, 0.4), line);
    vec3 b = B(vUv); b *= 1.0 - 0.6 * exp(-max(-d, 0.0) * 14.0) * live * uDepth; b += b * ember * exp(-max(-d, 0.0) * 7.0) * live * uGlow * 0.8;
    col = mix(b, a, smoothstep(-0.003, 0.003, d)) + ember * (line * 1.7 + veins) * flick;
    vec2 c = floor(s * 60.0 + vec2(0.0, -uTime * 9.0)); float sp = step(0.9965, hash12(c)) * smoothstep(0.24, 0.0, abs(d)) * live;
    vec2 fc = fract(s * 60.0 + vec2(0.0, -uTime * 9.0)) - 0.5; col += ember * sp * smoothstep(0.3, 0.0, length(fc)) * 2.0;
  } else if (uEffect < 3.5) {
    // Ripple: a drop falls on the picture; the wave front carries the next one with it.
    float r = length(q), front = t * (far + 0.45), d = r - front, amp = live * exp(-t * 0.7);
    float env = exp(-pow(d / (0.10 + uEdge * 0.12), 2.0)), wave = sin(d * 46.0 * uPattern) * env + 0.35 * sin(d * 21.0 * uPattern) * exp(-pow((d + 0.22) / 0.2, 2.0));
    vec2 dir = q / max(r, 1e-4), bend = dir / S * wave * 0.035 * amp * (0.6 + 0.4 * uDepth), e = bend * 0.22;
    float m = smoothstep(0.03, -0.05, d);
    col = mix(split(vUv - bend, e, 0.0), split(vUv - bend, e, 1.0), m);
    vec3 n = normalize(vec3(-dir * cos(d * 46.0 * uPattern) * env * 0.9 * amp, 1.0));
    float spec = pow(max(dot(n, normalize(vec3(-0.35, 0.55, 1.0))), 0.0), 60.0) - pow(normalize(vec3(-0.35, 0.55, 1.0)).z, 60.0);
    col *= 1.0 + dot(n.xy, vec2(-0.5, 0.75)) * 0.55;
    col += uEdgeColor * max(spec, 0.0) * 0.8 * uGlow + uEdgeColor * env * amp * 0.05;
  } else {
    // Tunnel: fall through one picture into the next, with the speed smeared along the way.
    float e = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5, r = length(q);
    float an = arc * 1.1 * exp(-r * 1.6) * uDepth; mat2 rot = mat2(cos(an), -sin(an), sin(an), cos(an));
    vec2 v = rot * q; vec3 ca = vec3(0.0), cb = vec3(0.0); float ws = 0.0; float j = hash12(gl_FragCoord.xy);
    for (int i = 0; i < 14; i++) {
      float k = (float(i) + j) / 14.0, sm = 1.0 - k * arc * 0.34, w = 1.0 - k * 0.6;
      vec3 tint = vec3(1.0 + (0.5 - k) * 0.5 * arc, 1.0, 1.0 - (0.5 - k) * 0.5 * arc);
      ca += A(uOrigin + v * sm / (1.0 + e * 5.0) / S) * w * tint; 
      vec2 ub = uOrigin + v * sm * (1.0 + (1.0 - e) * 2.4) / S; cb += B(abs(mod(ub + 1.0, 2.0) - 1.0)) * w * tint; ws += w;
    }
    float m = smoothstep(0.32, 0.68, e + (0.35 - r) * 0.35 * arc);
    col = mix(ca / ws, cb / ws, m) * (1.0 - 0.35 * arc * smoothstep(0.2, 1.0, r));
    col += uEdgeColor * arc * arc * exp(-r * 5.0) * uGlow * 0.45;
  }
  o = vec4(col + dither(gl_FragCoord.xy), 1.0);
}`;

export const portalTransition = defineOriginal({
  slug: "portal-transition",
  name: "Portal Transition",
  tagline: "An opening tears through the picture, and the next room is behind it.",
  description:
    "Five ways to step from one picture to the next. A portal with a thick rim of liquid glass opens onto a scene that sits at its own depth and throws light back at you; ink races ahead in tongues; paper browns, chars and glows; a drop sends the next picture out on its wave; or you fall straight through. Click anywhere to open it there, scrub it with scroll, or drive it yourself.",
  medium: "WebGL2 · refracting rim · domain-warped fronts · parallax depth",
  version: "2.0.0",
  tags: {
    mood: ["cinematic", "dramatic", "magical", "editorial"],
    capability: ["shader", "transition", "image-effect", "noise"],
    interaction: ["click", "scroll", "programmatic"],
    use: ["image carousel", "before / after", "route transition", "hero slideshow", "case study"],
  },
  cost: "low",
  schema,
  presets: {
    portal: {},
    ink: { effect: "ink", duration: 2.8, edgeColor: "#ffffff" },
    burn: { effect: "burn", duration: 3.2 },
    ripple: { effect: "ripple", duration: 2.4, edgeColor: "#ffffff" },
    tunnel: { effect: "tunnel", duration: 1.8, edgeColor: "#cfe4ff" },
    scroll: { drive: "scroll" },
  },
  reducedMotion: "static",
  fallback: "radial-gradient(120% 90% at 60% 40%, #f6a58a, #c8361b 60%, #3a0d08)",
  guidance: {
    summary: "Shader transitions (portal, ink, burn, ripple, tunnel) between pictures, on click, on a timer or on scroll.",
    use: ["Hero carousels and case-study galleries", "Before and after comparisons", "Scroll-scrubbed reveals", "Route transitions over a captured screenshot"],
    avoid: ["Transitions people trigger many times a minute", "Content that must stay readable mid-transition"],
    notes: [
      "A click opens the next picture from the point clicked.",
      "Scroll: put it in a sticky stage inside a tall parent, or mark the tall element with data-oc-track.",
      "Manual: animate the progress param from 0 (first picture) to 1 (last); it is cheap to update every frame.",
      "outcraft:change fires on the host with { index } each time a picture arrives.",
      "Images are cover-fitted and must be CORS-enabled when hosted elsewhere. Reduced motion: pictures change without the animation.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    const host = ctx.element;
    let params: Params = initial;
    const program = gl.program(FULLSCREEN_VERTEX, FRAGMENT);
    interface Pic { tex: Texture; aspect: number }
    let pics: Pic[] = [], key: string | null = null, disposed = false, aspect = 1.6, index = 0, clock = 0, running = false, presses = -1, told = 0;
    const origin = new Float32Array([0.56, 0.52]);

    function load() {
      if (params.images === key) return;
      key = params.images; index = 0; running = false; clock = 0;
      for (const q of pics) q.tex.dispose();
      // Start among the arches: a doorway behind a doorway.
      const list = imageList(params.images), order = params.images.trim() ? list : [...list.slice(1), list[0]!];
      pics = order.map(src => {
        const pic: Pic = { tex: gl.texture({ flipY: true, mipmaps: true }), aspect: 1.6 };
        pic.tex.upload(new Uint8Array([24, 24, 28, 255]), 1, 1);
        ctx.loadImage(src).then(img => { if (disposed || !pics.includes(pic)) return; pic.tex.upload(img); pic.aspect = img.naturalWidth / Math.max(1, img.naturalHeight); ctx.invalidate(); }).catch(() => {
          // A picture that won't load drops out of the show.
          const at = pics.indexOf(pic);
          if (disposed || at < 0 || pics.length < 2) return;
          pics.splice(at, 1); pic.tex.dispose();
          if (at < index) index--;
          index %= pics.length; running = false; clock = 0; ctx.invalidate();
        });
        return pic;
      });
    }
    load();
    const tell = (i: number) => { if (i !== told) { told = i; host.dispatchEvent(new CustomEvent("outcraft:change", { bubbles: true, detail: { index: i } })); } };

    return {
      resize(w, h) { aspect = w / h; },
      update(next, changed) { params = next; load(); if (changed.includes("drive")) { running = false; clock = 0; } },
      frame(frame) {
        const n = pics.length, pt = frame.pointer, dt = Math.min(frame.delta, 1 / 20), pressed = presses >= 0 && pt.presses !== presses && pt.inside;
        presses = pt.presses;
        const scrub = params.drive === "scroll" ? trackProgress(host) : params.drive === "manual" ? params.progress : null;
        let from = index, t = 0;
        if (scrub !== null && n > 1) {
          // A rest at each picture, so scrubbing has places to stop.
          const at = scrub * (n - 1); from = Math.min(n - 2, Math.floor(at));
          t = Math.max(0, Math.min(1, (at - from - 0.08) / 0.84));
          if (ctx.reducedMotion && params.drive === "scroll") t = Math.round(t);
          index = t > 0.5 ? from + 1 : from; tell(index);
        } else if (n > 1) {
          clock += dt;
          if (running) {
            const k = Math.min(1, clock / params.duration);
            t = params.effect === "tunnel" ? k : ease.inOutCubic(k) * 0.55 + k * 0.45;
            if (k >= 1) { running = false; clock = 0; index = (index + 1) % n; from = index; t = 0; tell(index); }
          } else if (pressed || (params.drive === "auto" && !ctx.reducedMotion && clock > params.hold)) {
            if (ctx.reducedMotion) { index = (index + 1) % n; from = index; tell(index); }
            else {
              running = true; clock = 0;
              origin[0] = pressed ? pt.x : 0.34 + ctx.random() * 0.32; origin[1] = pressed ? pt.y : 0.36 + ctx.random() * 0.28;
            }
          }
        }
        const a = pics[from % n]!, b = pics[(from + 1) % n]!;
        ctx.output();
        program.use().uniforms({
          uA: a.tex, uB: b.tex, uAspect: aspect, uAspectA: a.aspect, uAspectB: b.aspect, uOrigin: origin, uProgress: t, uEffect: EFFECTS[params.effect], uTime: frame.time,
          uEdge: params.edgeWidth, uPattern: params.scale, uDepth: params.depth, uGlow: params.glow, uEdgeColor: rgb(params.edgeColor),
        });
        gl.fullscreen();
      },
      dispose() { disposed = true; },
    };
  },
});
