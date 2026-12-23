import { defineOriginal, luminance, p, rgb, type ParamsOf } from "@outcraft/core";
import { HASH, HEADER, NOISE, type Geometry, type PingPong, type Texture } from "@outcraft/gl";
import { fillMesh, fillObject, loadMesh, rasterPath, type Mesh, type ObjectShape } from "../_shared/objects";
import { fillFromRaster, fillShape, rasterImage, rasterText, type Frame2D } from "../_shared/sample";

const SHAPES = ["text", "sphere", "ring", "galaxy", "torus-knot", "helix", "dna", "cube", "spiral-shell", "wave", "svg", "model", "image"] as const;
type Shape = (typeof SHAPES)[number];
const OBJECTS = new Set<string>(["torus-knot", "helix", "dna", "cube", "spiral-shell", "wave"]);

const schema = {
  shape: p.select("text", SHAPES, { label: "Shape", group: "Form", description: "What the particles become. Objects are procedural 3D forms; svg uses Path, model loads an .obj or .glb." }),
  cycle: p.boolean(false, { label: "Auto-cycle", group: "Form", description: "Morph through Sequence on its own, one form per interval. Click to skip ahead." }),
  sequence: p.text("text, torus-knot, dna, galaxy, sphere", { label: "Sequence", group: "Form", maxLength: 200, description: "Comma-separated shapes for Auto-cycle. “text” steps through your phrases." }),
  text: p.text("Outcraft / Good isn't / good enough.", { label: "Text", group: "Form", maxLength: 120, description: "Phrases separated by “/” cycle automatically. Use \\n for a line break." }),
  image: p.image("", { label: "Image", group: "Form", description: "Image URL for the image shape (sampled by brightness)." }),
  path: p.text("M12 2 L15 9 L22 9 L16.5 13.5 L18.5 21 L12 16.8 L5.5 21 L7.5 13.5 L2 9 L9 9 Z", { label: "SVG path", group: "Form", maxLength: 4000, description: "An SVG path “d” for the svg shape: logos, icons, glyphs." }),
  model: p.text("", { label: "Model URL", group: "Form", maxLength: 500, description: "An .obj or .glb for the model shape. Surfaces are sampled by area; uncompressed geometry only.", advanced: true }),
  interval: p.number(4.5, { min: 1.5, max: 15, step: 0.1, unit: "s", label: "Phrase interval", group: "Form" }),
  font: p.select("sans", ["sans", "serif", "mono"] as const, { label: "Font", group: "Form" }),
  size: p.number(1, { min: 0.3, max: 1.4, step: 0.01, label: "Form size", group: "Form" }),
  scatter: p.number(0, { min: 0, max: 1, step: 0.01, label: "Scatter", group: "Form", description: "Lets go of the form: 0 holds it, 1 is loose dust on the current. Drive it with scroll to dissolve a headline." }),
  offsetY: p.number(0, { min: -0.8, max: 0.8, step: 0.01, label: "Vertical offset", group: "Form", description: "Shift the form up (+) or down (−), e.g. to clear a headline." }),
  count: p.number(160000, { min: 10000, max: 400000, step: 10000, label: "Particles", group: "Particles", description: "Capped by the device tier (low 50k, medium 140k, high 300k)." }),
  pointSize: p.number(1.8, { min: 0.5, max: 6, step: 0.1, label: "Point size", group: "Particles" }),
  colorA: p.color("#f5f5f5", { label: "Colour A", group: "Look" }),
  colorB: p.color("#6f8dff", { label: "Colour B", group: "Look" }),
  dust: p.number(0.03, { min: 0, max: 0.4, step: 0.005, label: "Dust", group: "Particles", description: "Share of particles that never join the form and drift around it." }),
  hot: p.color("#9fd0ff", { label: "Motion glow", group: "Look", description: "Colour particles shift toward while moving fast." }),
  background: p.color("#050507", { label: "Background", group: "Look" }),
  transparent: p.boolean(false, { label: "Transparent", group: "Look" }),
  morphSpeed: p.number(8, { min: 0.5, max: 20, step: 0.1, label: "Morph speed", group: "Motion" }),
  turbulence: p.number(0.3, { min: 0, max: 3, step: 0.01, label: "Turbulence", group: "Motion" }),
  repel: p.number(1.2, { min: 0, max: 5, step: 0.05, label: "Cursor force", group: "Motion" }),
  depth: p.number(0.35, { min: 0, max: 1, step: 0.01, label: "Parallax", group: "Motion", description: "How much the cloud turns toward the cursor." }),
  spin: p.number(0.18, { min: 0, max: 1.5, step: 0.01, label: "Spin", group: "Motion", description: "Slow turn for 3D forms (text and images stay facing you)." }),
};
type Params = ParamsOf<typeof schema>;

/** Grain by grain: a morph pours along shared eddies, then every particle locks to its own spot. */
const LIMIT = { low: 50000, medium: 140000, high: 300000 } as const;
const FONTS = { sans: "Geist, Inter, ui-sans-serif, system-ui, sans-serif", serif: "'Instrument Serif', 'Times New Roman', serif", mono: "'Geist Mono', ui-monospace, monospace" } as const;
const CAM = 4, FOCAL = 2.4;

const SIM_VERTEX = /* glsl */ `#version 300 es
in vec2 position; out vec2 vUv;
void main() { vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;

const VELOCITY = `${HEADER}${HASH}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uPos, uVel, uTarget;
uniform float uDt, uTime, uStiffness, uTurbulence, uBurst, uRepel, uPointerActive, uSize, uOffset;
uniform vec2 uPointer, uPointerVel; uniform float uDust, uHalfW, uFlow;
void main() {
  vec4 pos = texture(uPos, vUv);
  vec3 v = texture(uVel, vUv).xyz;
  vec4 target = texture(uTarget, vUv);
  target.xyz = target.xyz * uSize + vec3(0.0, uOffset, 0.0);
  float seed = target.w;
  // A few never join in: they hang around the form as slow dust and give the space its depth.
  vec3 r3 = hash33(vec3(vUv * 4096.0, 7.0));
  bool dust = r3.x < uDust;
  if (dust) target.xyz = vec3((r3.y * 2.0 - 1.0) * uHalfW * 1.15, (fract(r3.z * 7.31) * 2.0 - 1.0) * 1.9, (fract(r3.y * 13.7) - 0.6) * 3.0) + 0.25 * vec3(sin(uTime * 0.11 + r3.z * 40.0), cos(uTime * 0.13 + r3.y * 40.0), 0.0);
  vec3 to = target.xyz - pos.xyz;
  // Staggered stiffness makes morphs cascade instead of snapping in unison.
  float k = uStiffness * (0.35 + 0.65 * seed) * mix(1.0, 0.3, smoothstep(0.15, 0.6, uBurst));
  vec3 acc = to * k * k * 0.5 - v * k * 1.1;
  // Loose particles drift; settled ones hold still, so edges stay crisp.
  float loose = smoothstep(0.02, 0.4, length(to));
  acc += curl(pos.xyz * 0.55 + vec3(0.0, 0.0, uTime * 0.08)) * uTurbulence * (0.05 + 0.9 * loose + 1.6 * uBurst) * (0.6 + seed * 0.8);
  // A morph is one current, not an explosion: everything rides the same large eddies and pours into place.
  vec3 stream = curl(pos.xyz * 0.42 + vec3(uFlow * 3.1, uFlow * 1.7, uTime * 0.05)) + 0.45 * curl(pos.xyz * 1.15 + vec3(uFlow * 5.3, 0.0, uTime * 0.1));
  acc += stream * uBurst * (dust ? 1.0 : 6.5);
  vec2 d = pos.xy - uPointer;
  float r2 = dot(d, d);
  float push = uRepel * uPointerActive * exp(-r2 / 0.12);
  acc.xy += normalize(d + 1e-5) * push * 14.0;
  acc.z += push * 8.0 * (seed - 0.35);
  // The hand drags the cloud along and leaves a curl in its wake.
  float wake = uPointerActive * uRepel * exp(-r2 / 0.22);
  acc.xy += (uPointerVel * 3.2 + vec2(-d.y, d.x) * length(uPointerVel) * 5.0) * wake;
  acc += (r3 - 0.5) * uBurst * uBurst * 5.0;
  v += acc * uDt;
  o = vec4(v, 1.0);
}`;

const POSITION = `${HEADER}
in vec2 vUv; out vec4 o;
uniform sampler2D uPos, uVel; uniform float uDt;
void main() {
  vec4 pos = texture(uPos, vUv);
  o = vec4(pos.xyz + texture(uVel, vUv).xyz * uDt, pos.w);
}`;

const RENDER_VERTEX = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uPos, uVel, uTarget;
uniform int uSide;
uniform float uAspect, uPointSize, uDpr, uRotX, uRotY;
uniform vec3 uA, uB, uHot; uniform float uTime;
out vec3 vColor; out float vAlpha; out float vSoft;
void main() {
  ivec2 c = ivec2(gl_VertexID % uSide, gl_VertexID / uSide);
  vec3 p = texelFetch(uPos, c, 0).xyz;
  vec3 v = texelFetch(uVel, c, 0).xyz;
  float seed = texelFetch(uTarget, c, 0).w;
  float cy = cos(uRotY), sy = sin(uRotY), cx = cos(uRotX), sx = sin(uRotX);
  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  float w = ${CAM.toFixed(1)} - p.z;
  gl_Position = vec4(p.x * ${FOCAL.toFixed(2)} / uAspect, p.y * ${FOCAL.toFixed(2)}, 0.0, w);
  float speed = length(v);
  // Mostly fine grain, with the odd bright one that glints as it turns.
  float spark = step(0.988, fract(seed * 91.7)), glint = spark * pow(0.5 + 0.5 * sin(uTime * (1.0 + seed * 3.0) + seed * 80.0), 6.0);
  float defocus = clamp(abs(p.z) * 0.55 - 0.45, 0.0, 1.6);
  gl_PointSize = max(1.0, uPointSize * uDpr * (${CAM.toFixed(1)} / w) * (0.55 + seed * 0.7 + spark * 0.9 + defocus));
  vec3 base = mix(uA, uB, smoothstep(0.35, 1.0, fract(seed * 17.3) * 0.75 + (p.y + 1.2) * -0.12 + 0.05));
  // Nearer grains are brighter: solid forms read as solid.
  float near = clamp(0.72 + p.z * 0.42, 0.22, 1.25);
  vColor = mix(base, uHot, clamp(speed * 0.4, 0.0, 0.85)) * near;
  vAlpha = (0.5 + 0.5 * seed + glint * 2.2) / (1.0 + defocus * defocus * 5.0);
  vSoft = clamp(defocus, 0.0, 1.0);
}`;

const RENDER_FRAGMENT = `${HEADER}
in vec3 vColor; in float vAlpha, vSoft; out vec4 o;
uniform float uIntensity;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = dot(q, q);
  if (d > 0.25) discard;
  float a = smoothstep(0.25, mix(0.07, 0.0, vSoft), d) * vAlpha * uIntensity;
  o = vec4(vColor * a, a);
}`;

export const particleMorph = defineOriginal({
  slug: "particle-morph",
  name: "Particle Morph",
  tagline: "Hundreds of thousands of particles that become your words.",
  description:
    "A GPGPU particle system. Positions and velocities live in float textures and are integrated entirely on the GPU, with springs toward a target cloud, curl-noise turbulence and a cursor force field. Targets come from text, images, SVG paths, 3D models or a library of procedural objects (torus knot, DNA, helix, cube, shell, wave), and the cloud can cycle between them on its own.",
  medium: "WebGL2 · GPGPU float textures · curl noise · springs",
  version: "3.0.0",
  tags: {
    mood: ["cinematic", "futuristic", "elegant", "cosmic"],
    capability: ["gpgpu", "particles", "3d", "typography"],
    interaction: ["cursor", "touch", "click", "ambient"],
    use: ["hero headline", "brand moment", "product launch", "loading state", "data story"],
  },
  cost: "high",
  schema,
  presets: {
    monolith: {},
    cobalt: { colorA: "#315bff", colorB: "#8fb3ff", hot: "#ffffff", background: "#02030a" },
    galaxy: { shape: "galaxy", colorA: "#ffd7a8", colorB: "#6a7dff", hot: "#ffffff", turbulence: 0.2, pointSize: 1.3, depth: 0.6 },
    planet: { shape: "sphere", colorA: "#b9f3ff", colorB: "#315bff", turbulence: 0.15, depth: 0.8 },
    paper: { background: "#f4f2ee", colorA: "#101010", colorB: "#315bff", hot: "#d6482f", pointSize: 1.4 },
    halo: { shape: "ring", colorA: "#ffffff", colorB: "#ff6bd6", hot: "#ffd36b", depth: 0.7 },
    genome: { shape: "dna", colorA: "#9ffff0", colorB: "#315bff", hot: "#ffffff", turbulence: 0.12, spin: 0.35, pointSize: 1.4 },
    "object show": { cycle: true, sequence: "torus-knot, dna, cube, spiral-shell, galaxy, wave", interval: 4, colorA: "#ffffff", colorB: "#7c4dff", hot: "#9fd0ff", depth: 0.6 },
    knot: { shape: "torus-knot", colorA: "#ffe3b3", colorB: "#f2600c", hot: "#ffffff", turbulence: 0.15, spin: 0.3 },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(60% 50% at 50% 50%, #315bff33, transparent 70%), #050507",
  guidance: {
    summary: "A GPU particle cloud that morphs between headlines, shapes and images.",
    use: ["Hero headlines that need a memorable entrance", "Cycling taglines or product names", "Abstract 3D brand forms (torus knot, DNA, galaxy, cube)", "A logo or icon assembling itself (svg shape)", "A product model as a particle hologram (model shape)"],
    avoid: ["Long sentences (more than ~16 characters per line gets thin)", "Text that must be selectable or SEO-indexed — render a real heading for that and mark the canvas decorative", "Low-end mobile as the only content (use the low tier)"],
    notes: [
      "Put the real headline in the DOM (visually hidden or as a caption); the canvas is aria-hidden.",
      "Fonts must be loaded before mount for exact glyph shapes; Geist is the default and falls back to system sans.",
      "Particle count is capped per device tier automatically; set count lower for small cards.",
      "On light backgrounds the blend mode switches automatically from additive to normal.",
      "Auto-cycle with a sequence like “text, dna, galaxy” turns one hero into a whole story; each click skips ahead.",
      "Models: host the .obj/.glb on the same origin or with CORS; keep it under ~2 MB.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    if (!gl.caps.floatTargets) throw new Error("Particle Morph requires float render targets");
    const raw = gl.gl;
    let params: Params = initial;
    const velocityProgram = gl.program(SIM_VERTEX, VELOCITY);
    const positionProgram = gl.program(SIM_VERTEX, POSITION);
    const renderProgram = gl.program(RENDER_VERTEX, RENDER_FRAGMENT);

    let side = 0, count = 0;
    let pos: PingPong | null = null, vel: PingPong | null = null;
    let target: Texture | null = null;
    let points: Geometry | null = null;
    let data = new Float32Array(0);
    let width = 1, height = 1, dpr = 1;
    let frameBox: Frame2D = { halfW: 1, halfH: 1 };
    let phrase = 0, phraseClock = 0, burst = 1, dirty = true, lastPresses = 0;
    let rotX = 0, rotY = 0, spinAngle = 0, image: HTMLImageElement | null = null, imageSrc = "";
    let mesh: Mesh | null = null, meshSrc = "", step = 0, stepClock = 0;
    const pointer = new Float32Array(2), pointerVel = new Float32Array(2);
    let flow = ctx.random() * 10;

    function allocate() {
      const wanted = Math.min(params.count, LIMIT[ctx.quality]);
      const nextSide = Math.ceil(Math.sqrt(wanted));
      if (nextSide === side) return;
      side = nextSide;
      count = side * side;
      pos?.dispose(); vel?.dispose(); target?.dispose(); points?.dispose();
      pos = gl.pingPong(side, side, { float: true, filter: "nearest" });
      vel = gl.pingPong(side, side, { float: true, filter: "nearest" });
      target = gl.texture({ float: true, filter: "nearest", width: side, height: side });
      data = new Float32Array(count * 4);
      // Start as a loose nebula so the first morph is an entrance.
      for (let i = 0; i < count; i++) {
        const r = 2.2 * Math.cbrt(ctx.random()), t = ctx.random() * Math.PI * 2, u = ctx.random() * 2 - 1, s = Math.sqrt(1 - u * u);
        data[i * 4] = r * s * Math.cos(t) * 1.4; data[i * 4 + 1] = r * s * Math.sin(t); data[i * 4 + 2] = r * u; data[i * 4 + 3] = ctx.random();
      }
      place(data);
      points = gl.geometry([], count, raw.POINTS);
      dirty = true;
      burst = 1;
    }

    /** Put every particle somewhere at once: copied into the position buffers through the position pass, standing still. */
    function place(at: Float32Array) {
      if (!pos || !vel) return;
      const seedTex = gl.texture({ float: true, filter: "nearest", width: side, height: side });
      seedTex.upload(at, side, side);
      gl.pass(positionProgram, pos.write, { uPos: seedTex, uVel: vel.read, uDt: 0 });
      pos.swap();
      seedTex.dispose();
    }

    function phrases() {
      return params.text.split("/").map(s => s.trim()).filter(Boolean);
    }

    const sequence = (): Shape[] => params.sequence.split(",").map(x => x.trim()).filter((x): x is Shape => (SHAPES as readonly string[]).includes(x));
    function currentShape(): Shape {
      if (!params.cycle) return params.shape;
      const list = sequence();
      return list.length ? list[step % list.length]! : params.shape;
    }

    function rebuildTarget() {
      if (!target) return;
      dirty = false;
      const shape = currentShape();
      const r = Math.min(frameBox.halfW, frameBox.halfH) * 0.72;
      if (OBJECTS.has(shape)) {
        fillObject(shape as ObjectShape, r, count, data, ctx.random);
      } else if (shape === "svg") {
        fillFromRaster(rasterPath(params.path), frameBox, count, data, ctx.random, 0.7, 0.12);
      } else if (shape === "model") {
        if (mesh) fillMesh(mesh, r, count, data, ctx.random); else fillShape("sphere", frameBox, count, data, ctx.random);
      } else if (shape === "text") {
        const list = phrases();
        const text = list.length ? list[phrase % list.length]! : " ";
        fillFromRaster(rasterText(text, FONTS[params.font]), frameBox, count, data, ctx.random, 0.84);
      } else if (shape === "image" && image) {
        fillFromRaster(rasterImage(image), frameBox, count, data, ctx.random, 0.86, 0.2);
      } else {
        fillShape(shape === "image" ? "sphere" : shape, frameBox, count, data, ctx.random);
      }
      target.upload(data, side, side);
      if (ctx.reducedMotion) {
        // No flight: the form is simply there, and changes by cutting to the next one.
        const at = data.slice();
        for (let i = 0; i < count; i++) { at[i * 4]! *= params.size; at[i * 4 + 1] = at[i * 4 + 1]! * params.size + params.offsetY * frameBox.halfH; at[i * 4 + 2]! *= params.size; }
        place(at);
        burst = 0;
      }
    }

    function syncImage() {
      if (params.image === imageSrc) return;
      imageSrc = params.image;
      image = null;
      if (!imageSrc) return;
      ctx.loadImage(imageSrc).then(img => {
        if (imageSrc !== params.image) return;
        image = img; dirty = true; burst = 1; ctx.invalidate();
      }).catch(() => {});
    }
    syncImage();

    function syncModel() {
      if (params.model === meshSrc) return;
      meshSrc = params.model;
      mesh = null;
      if (!meshSrc) return;
      loadMesh(meshSrc).then(m => {
        if (meshSrc !== params.model) return;
        mesh = m; dirty = true; burst = 1; ctx.invalidate();
      }).catch(error => console.warn("[outcraft:particle-morph]", error));
    }
    syncModel();

    // Re-rasterise once webfonts arrive so glyphs match the page.
    let fontsReady = false;
    document.fonts?.ready.then(() => { fontsReady = true; dirty = true; ctx.invalidate(); });

    return {
      resize(w, h, ratio) {
        width = w; height = h; dpr = ratio;
        const halfH = CAM / FOCAL;
        const next = { halfW: halfH * (w / h), halfH };
        if (Math.abs(next.halfW - frameBox.halfW) / frameBox.halfW > 0.04) dirty = true;
        frameBox = next;
        allocate();
      },
      update(next, changed) {
        params = next;
        if (changed.includes("count")) allocate();
        if (changed.includes("image")) syncImage();
        if (changed.includes("model")) syncModel();
        if (changed.some(k => k === "shape" || k === "text" || k === "font" || k === "path" || k === "cycle" || k === "sequence")) {
          phrase = 0; phraseClock = 0; step = 0; stepClock = 0; dirty = true; burst = Math.max(burst, 0.6);
        }
      },
      frame(frame) {
        if (!pos || !vel || !target || !points) return;
        if (dirty) rebuildTarget();
        const dt = Math.min(frame.delta, 1 / 30);
        const ptr = frame.pointer;

        const shape = currentShape();
        const advance = () => {
          // In a cycle, text steps through every phrase before handing over to the next form.
          if (shape === "text" && phrase + 1 < phrases().length) phrase++;
          else { phrase = shape === "text" ? 0 : phrase; step++; }
          dirty = true; burst = Math.max(burst, 0.8); flow += 1;
        };
        if (params.cycle && dt > 0) {
          stepClock += dt;
          if (stepClock > params.interval) { stepClock = 0; advance(); }
        } else if (shape === "text" && phrases().length > 1 && dt > 0) {
          phraseClock += dt;
          if (phraseClock > params.interval) { phraseClock = 0; phrase++; dirty = true; burst = Math.max(burst, 0.8); flow += 1; }
        }
        if (ptr.presses !== lastPresses) {
          lastPresses = ptr.presses; burst = 1;
          if (params.cycle) { stepClock = 0; advance(); }
        }
        const solid = shape !== "text" && shape !== "image" && shape !== "svg";
        spinAngle += dt * params.spin * (solid ? 1 : 0);
        if (!solid) spinAngle += (Math.round(spinAngle / (Math.PI * 2)) * Math.PI * 2 - spinAngle) * (1 - Math.exp(-dt * 2));
        burst = Math.max(0, burst - dt * 1.15);

        // Parallax: ease the cloud toward the pointer, idle drift otherwise.
        const tx = ptr.inside ? (ptr.y - 0.5) * -0.6 * params.depth : Math.sin(frame.time * 0.21) * 0.08 * params.depth;
        const ty = ptr.inside ? (ptr.x - 0.5) * 1.0 * params.depth : Math.sin(frame.time * 0.13) * 0.22 * params.depth;
        const ease = 1 - Math.exp(-dt * 3);
        rotX += (tx - rotX) * ease;
        rotY += (ty - rotY) * ease;
        pointer[0] = (ptr.x * 2 - 1) * frameBox.halfW;
        pointer[1] = (ptr.y * 2 - 1) * frameBox.halfH;
        const follow = 1 - Math.exp(-dt * 14);
        pointerVel[0]! += (ptr.vx * 2 * frameBox.halfW - pointerVel[0]!) * follow; pointerVel[1]! += (ptr.vy * 2 * frameBox.halfH - pointerVel[1]!) * follow;

        if (dt > 0 || frame.index === 0) {
          const step = dt > 0 ? dt : 1 / 60;
          gl.pass(velocityProgram, vel.write, {
            uPos: pos.read, uVel: vel.read, uTarget: target, uDt: step, uTime: frame.time,
            uStiffness: params.morphSpeed * (1 - params.scatter * 0.94), uTurbulence: params.turbulence, uBurst: Math.max(burst, params.scatter * 0.75),
            uSize: params.size, uOffset: params.offsetY * frameBox.halfH,
            uRepel: params.repel, uPointerActive: ptr.inside && ptr.idle < 1.5 ? 1 : 0, uPointer: pointer, uPointerVel: pointerVel, uDust: params.dust, uHalfW: frameBox.halfW, uFlow: flow,
          });
          vel.swap();
          gl.pass(positionProgram, pos.write, { uPos: pos.read, uVel: vel.read, uDt: step });
          pos.swap();
        }

        ctx.output();
        const bg = rgb(params.background);
        if (params.transparent) gl.clear(0, 0, 0, 0); else gl.clear(bg[0], bg[1], bg[2], 1);
        const light = !params.transparent && luminance(params.background) > 0.45;
        raw.enable(raw.BLEND);
        if (light) raw.blendFunc(raw.ONE, raw.ONE_MINUS_SRC_ALPHA);
        else raw.blendFunc(raw.ONE, raw.ONE);
        // The same particles on a phone cover a tenth of the area: finer and dimmer there, or words clot.
        const density = Math.sqrt(140000 / count), room = Math.max(0.36, Math.min(1.1, width / dpr / 1150));
        renderProgram.use().uniforms({
          uPos: pos.read, uVel: vel.read, uTarget: target, uSide: side,
          uAspect: width / height, uPointSize: params.pointSize * Math.sqrt(room), uDpr: dpr,
          uRotX: rotX, uRotY: rotY + spinAngle, uTime: frame.time,
          uA: rgb(params.colorA), uB: rgb(params.colorB), uHot: rgb(params.hot),
          uIntensity: (light ? 0.95 : 0.78) * Math.min(1.7, density) * Math.min(1, room * 1.15) * (1 - params.scatter * 0.45),
        });
        points.draw();
        raw.disable(raw.BLEND);
        void fontsReady;
      },
    };
  },
});
