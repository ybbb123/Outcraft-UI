import { defineOriginal, p, rgb, type ParamsOf } from "@outcraft/core";
import { COLOR, HEADER, type PingPong, type Program, type RenderTarget, type Texture } from "@outcraft/gl";

const schema = {
  mode: p.select("dye", ["dye", "reveal", "distort"] as const, { label: "Mode", group: "Look", description: "dye: coloured fluid. reveal: the image appears wherever fluid flows. distort: the image is pushed around by the flow." }),
  colorA: p.color("#315bff", { label: "Colour A", group: "Look" }),
  colorB: p.color("#ff4fa3", { label: "Colour B", group: "Look" }),
  colorC: p.color("#00d1b2", { label: "Colour C", group: "Look" }),
  background: p.color("#05060a", { label: "Background", group: "Look" }),
  transparent: p.boolean(false, { label: "Transparent", group: "Look", description: "Output alpha so the fluid can float over page content." }),
  image: p.image("", { label: "Image", group: "Look", description: "Image URL used by reveal and distort modes. Empty uses a procedural poster." }),
  intensity: p.number(1.5, { min: 0.2, max: 3, step: 0.01, label: "Ink density", group: "Look" }),
  shading: p.number(0.8, { min: 0, max: 1, step: 0.01, label: "Gloss shading", group: "Look" }),
  curl: p.number(28, { min: 0, max: 60, step: 1, label: "Vorticity", group: "Flow", description: "Swirl strength — higher values curl into eddies." }),
  dissipation: p.number(0.45, { min: 0, max: 4, step: 0.01, label: "Ink fade", group: "Flow" }),
  velocityDissipation: p.number(0.25, { min: 0, max: 4, step: 0.01, label: "Flow drag", group: "Flow" }),
  splatRadius: p.number(0.22, { min: 0.03, max: 1, step: 0.01, label: "Brush size", group: "Input" }),
  splatForce: p.number(6000, { min: 500, max: 16000, step: 100, label: "Brush force", group: "Input" }),
  ambient: p.boolean(true, { label: "Ambient motion", group: "Input", description: "Emit gentle splats while nobody is interacting." }),
  pressureIterations: p.number(20, { min: 6, max: 50, step: 1, label: "Pressure iterations", group: "Simulation", advanced: true }),
};

type Params = ParamsOf<typeof schema>;

const BASE_VERTEX = /* glsl */ `#version 300 es
in vec2 position;
uniform vec2 texelSize;
out vec2 vUv, vL, vR, vT, vB;
void main() {
  vUv = position * 0.5 + 0.5;
  vL = vUv - vec2(texelSize.x, 0.0);
  vR = vUv + vec2(texelSize.x, 0.0);
  vT = vUv + vec2(0.0, texelSize.y);
  vB = vUv - vec2(0.0, texelSize.y);
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const FRAG = `${HEADER}in vec2 vUv, vL, vR, vT, vB; out vec4 o;\n`;

const SPLAT = `${FRAG}
uniform sampler2D uTarget; uniform float aspect, radius; uniform vec3 color; uniform vec2 point;
void main() {
  vec2 d = vUv - point; d.x *= aspect;
  o = vec4(texture(uTarget, vUv).xyz + exp(-dot(d, d) / radius) * color, 1.0);
}`;

const ADVECT = `${FRAG}
uniform sampler2D uVelocity, uSource; uniform vec2 texelSize; uniform float dt, dissipation;
void main() {
  vec2 coord = vUv - dt * texture(uVelocity, vUv).xy * texelSize;
  o = texture(uSource, coord) / (1.0 + dissipation * dt);
}`;

const DIVERGENCE = `${FRAG}
uniform sampler2D uVelocity;
void main() {
  float L = texture(uVelocity, vL).x, R = texture(uVelocity, vR).x, T = texture(uVelocity, vT).y, B = texture(uVelocity, vB).y;
  vec2 C = texture(uVelocity, vUv).xy;
  if (vL.x < 0.0) L = -C.x; if (vR.x > 1.0) R = -C.x; if (vT.y > 1.0) T = -C.y; if (vB.y < 0.0) B = -C.y;
  o = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}`;

const CURL = `${FRAG}
uniform sampler2D uVelocity;
void main() {
  float L = texture(uVelocity, vL).y, R = texture(uVelocity, vR).y, T = texture(uVelocity, vT).x, B = texture(uVelocity, vB).x;
  o = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
}`;

const VORTICITY = `${FRAG}
uniform sampler2D uVelocity, uCurl; uniform float curl, dt;
void main() {
  float L = texture(uCurl, vL).x, R = texture(uCurl, vR).x, T = texture(uCurl, vT).x, B = texture(uCurl, vB).x, C = texture(uCurl, vUv).x;
  vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  force /= length(force) + 1e-4;
  force *= curl * C; force.y *= -1.0;
  vec2 v = texture(uVelocity, vUv).xy + force * dt;
  o = vec4(clamp(v, -1000.0, 1000.0), 0.0, 1.0);
}`;

const PRESSURE = `${FRAG}
uniform sampler2D uPressure, uDivergence;
void main() {
  float L = texture(uPressure, vL).x, R = texture(uPressure, vR).x, T = texture(uPressure, vT).x, B = texture(uPressure, vB).x;
  o = vec4((L + R + B + T - texture(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`;

const GRADIENT = `${FRAG}
uniform sampler2D uPressure, uVelocity;
void main() {
  float L = texture(uPressure, vL).x, R = texture(uPressure, vR).x, T = texture(uPressure, vT).x, B = texture(uPressure, vB).x;
  o = vec4(texture(uVelocity, vUv).xy - vec2(R - L, T - B), 0.0, 1.0);
}`;

const SCALE = `${FRAG}
uniform sampler2D uTexture; uniform float value;
void main() { o = value * texture(uTexture, vUv); }`;

const DISPLAY = `${FRAG}${COLOR}
uniform sampler2D uDye, uVelocity, uImage;
uniform vec3 uBg, uA, uB, uC;
uniform vec2 uDyeTexel, uImageScale;
uniform float uMode, uShading, uHasImage, uIntensity, uTransparent;
float peak(vec3 c) { return max(c.r, max(c.g, c.b)); }
vec3 poster(vec2 uv) {
  float t = uv.x * 0.8 + uv.y * 0.45;
  float band = fract(t * 5.0);
  vec3 c = mix(uA, uB, smoothstep(0.0, 0.5, band));
  c = mix(c, uC, smoothstep(0.5, 1.0, band));
  float grid = smoothstep(0.96, 1.0, max(fract(uv.x * 18.0), fract(uv.y * 18.0)));
  return mix(c, vec3(1.0), grid * 0.35);
}
vec3 image(vec2 uv) {
  vec2 q = (uv - 0.5) * uImageScale + 0.5;
  return uHasImage > 0.5 ? texture(uImage, q).rgb : poster(q);
}
void main() {
  vec3 dye = texture(uDye, vUv).rgb * uIntensity;
  float m = peak(dye);
  float a = 1.0 - exp(-m * 5.0);
  vec3 hue = dye / max(m, 1e-4);
  // Fake gloss: treat ink density as a height field.
  float dx = peak(texture(uDye, vUv + vec2(uDyeTexel.x, 0.0)).rgb) - peak(texture(uDye, vUv - vec2(uDyeTexel.x, 0.0)).rgb);
  float dy = peak(texture(uDye, vUv + vec2(0.0, uDyeTexel.y)).rgb) - peak(texture(uDye, vUv - vec2(0.0, uDyeTexel.y)).rgb);
  vec3 n = normalize(vec3(-dx, -dy, 0.35 / max(uIntensity, 0.2)));
  vec3 l = normalize(vec3(-0.4, 0.6, 0.7));
  float diffuse = clamp(0.78 + 0.42 * dot(n, l), 0.55, 1.25);
  float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 40.0);
  vec3 col;
  float alpha = 1.0;
  if (uMode < 0.5) {
    vec3 ink = hue * mix(1.0, diffuse, uShading) + spec * uShading * 0.55 * a;
    col = mix(uBg, ink, a) + ink * a * a * 0.18;
    if (uTransparent > 0.5) { col = ink; alpha = a; }
  } else if (uMode < 1.5) {
    vec3 img = image(vUv);
    col = mix(uBg, img * mix(1.0, diffuse, uShading * 0.6) + spec * uShading * 0.4 * a, a);
    if (uTransparent > 0.5) { col = img; alpha = a; }
  } else {
    vec2 v = texture(uVelocity, vUv).xy;
    vec3 img = image(vUv - v * 0.00035);
    col = mix(img, hue, a * 0.18) + spec * uShading * 0.35 * a;
  }
  col += dither(gl_FragCoord.xy);
  o = vec4(col * alpha, alpha);
}`;

const MODES = { dye: 0, reveal: 1, distort: 2 } as const;
const SIM_RES = { low: 96, medium: 128, high: 176 } as const;
const DYE_RES = { low: 512, medium: 768, high: 1024 } as const;

export const fluidCanvas = defineOriginal({
  slug: "fluid-canvas",
  name: "Fluid Canvas",
  tagline: "Real fluid dynamics you can paint with.",
  description:
    "A GPU stable-fluids solver (advection, vorticity confinement, Jacobi pressure projection) running at interactive rates. Use it as living ink, as a mask that reveals an image wherever the fluid flows, or as a flow field that pushes an image around.",
  medium: "WebGL2 · stable-fluids solver · vorticity confinement",
  version: "1.0.0",
  tags: {
    mood: ["organic", "fluid", "playful", "vivid", "dreamy"],
    capability: ["simulation", "shader", "image-effect", "mask"],
    interaction: ["cursor", "touch", "click", "ambient"],
    use: ["hero background", "image reveal", "cursor trail", "landing page", "portfolio"],
  },
  cost: "medium",
  schema,
  presets: {
    ink: {},
    paper: { background: "#f4f1ea", colorA: "#101010", colorB: "#315bff", colorC: "#d6482f", intensity: 1.2, shading: 0.9, dissipation: 0.3 },
    aurora: { background: "#020409", colorA: "#38ffb5", colorB: "#5b6cff", colorC: "#c86bff", curl: 40, intensity: 0.85, shading: 0.4, dissipation: 0.9 },
    reveal: { mode: "reveal", background: "#0b0b0c", splatRadius: 0.35, dissipation: 0.45, shading: 0.5 },
    liquidPoster: { mode: "distort", splatForce: 9000, velocityDissipation: 0.6, shading: 0.6 },
    ember: { background: "#0a0503", colorA: "#ff5a1f", colorB: "#ffb347", colorC: "#ff2e63", curl: 45, dissipation: 1.2, velocityDissipation: 0.6 },
  },
  reducedMotion: "slow",
  fallback: "radial-gradient(120% 90% at 30% 40%, #315bff55, transparent 60%), radial-gradient(100% 80% at 75% 65%, #ff4fa355, transparent 60%), #05060a",
  guidance: {
    summary: "Interactive GPU fluid: ink, image reveal or image distortion driven by the cursor.",
    use: ["Hero sections that should feel alive and invite play", "Revealing a product shot or portrait through motion", "Cursor-follow trails on portfolio and creative sites"],
    avoid: ["Behind long-form text without a scrim — contrast changes as ink moves", "Pages already running another full-screen simulation"],
    notes: [
      "Give the host element an explicit height (e.g. 100svh). The canvas fills it.",
      "For text over the fluid set transparent=false and add a subtle scrim, or use the paper preset for dark text.",
      "Reveal/distort images must be CORS-enabled when hosted on another origin.",
      "Costs one simulation per instance; prefer one large instance over many small ones.",
    ],
  },
  setup(ctx, initial) {
    const { gl } = ctx;
    if (!gl.caps.floatTargets) throw new Error("Fluid Canvas requires float render targets");
    let params: Params = initial;
    const programs = {
      splat: gl.program(BASE_VERTEX, SPLAT),
      advect: gl.program(BASE_VERTEX, ADVECT),
      divergence: gl.program(BASE_VERTEX, DIVERGENCE),
      curl: gl.program(BASE_VERTEX, CURL),
      vorticity: gl.program(BASE_VERTEX, VORTICITY),
      pressure: gl.program(BASE_VERTEX, PRESSURE),
      gradient: gl.program(BASE_VERTEX, GRADIENT),
      scale: gl.program(BASE_VERTEX, SCALE),
      display: gl.program(BASE_VERTEX, DISPLAY),
    } satisfies Record<string, Program>;

    let simW = 1, simH = 1, dyeW = 1, dyeH = 1, width = 1, height = 1;
    let velocity: PingPong | null = null, dye: PingPong | null = null, pressure: PingPong | null = null;
    let divergence: RenderTarget | null = null, curlTarget: RenderTarget | null = null;
    let imageTexture: Texture | null = null;
    let imageAspect = 1;
    let loadedImage = "";
    let colorPhase = ctx.random() * 3;
    let ambientClock = 0.4;
    let lastPresses = 0;
    let warm = false;
    const simTexel = new Float32Array(2), dyeTexel = new Float32Array(2), point = new Float32Array(2), color = new Float32Array(3), imageScale = new Float32Array(2);

    function size(base: number) {
      const aspect = width / height;
      return aspect >= 1 ? [Math.round(base * aspect), base] as const : [base, Math.round(base / aspect)] as const;
    }

    function allocate() {
      const [sw, sh] = size(SIM_RES[ctx.quality]);
      const [dw, dh] = size(Math.min(DYE_RES[ctx.quality], Math.max(width, height)));
      simW = sw; simH = sh; dyeW = dw; dyeH = dh;
      if (!velocity) {
        velocity = gl.pingPong(simW, simH, { float: true, channels: 2 });
        dye = gl.pingPong(dyeW, dyeH, { float: true, channels: 4 });
        pressure = gl.pingPong(simW, simH, { float: true, channels: 1 });
        divergence = gl.target(simW, simH, { float: true, channels: 1, filter: "nearest" });
        curlTarget = gl.target(simW, simH, { float: true, channels: 1, filter: "nearest" });
      } else {
        // Resizing resets the field — cheap and avoids stretched ink.
        velocity.resize(simW, simH); dye!.resize(dyeW, dyeH); pressure!.resize(simW, simH);
        divergence!.resize(simW, simH); curlTarget!.resize(simW, simH);
      }
      simTexel[0] = 1 / simW; simTexel[1] = 1 / simH;
      dyeTexel[0] = 1 / dyeW; dyeTexel[1] = 1 / dyeH;
    }

    function palette(t: number, out: Float32Array, strength: number) {
      const cols = [rgb(params.colorA), rgb(params.colorB), rgb(params.colorC)];
      const i = Math.floor(t) % 3, f = t - Math.floor(t);
      const a = cols[i]!, b = cols[(i + 1) % 3]!;
      const s = f * f * (3 - 2 * f);
      for (let k = 0; k < 3; k++) out[k] = (a[k]! + (b[k]! - a[k]!) * s) * strength;
    }

    function splat(x: number, y: number, dx: number, dy: number, radiusScale = 1, colorStrength = 0.18) {
      const aspect = width / height;
      const radius = (params.splatRadius / 100) * (aspect > 1 ? aspect : 1) * radiusScale;
      point[0] = x; point[1] = y;
      color[0] = dx; color[1] = dy; color[2] = 0;
      gl.pass(programs.splat, velocity!.write, { texelSize: simTexel, uTarget: velocity!.read, aspect, point, color, radius });
      velocity!.swap();
      palette(colorPhase, color, colorStrength);
      gl.pass(programs.splat, dye!.write, { texelSize: dyeTexel, uTarget: dye!.read, aspect, point, color, radius });
      dye!.swap();
    }

    function burst(x: number, y: number) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ctx.random();
        colorPhase += 0.43;
        splat(x, y, Math.cos(a) * params.splatForce * 0.1, Math.sin(a) * params.splatForce * 0.1, 0.6, 0.05);
      }
    }

    function step(dt: number) {
      const v = velocity!, pr = pressure!;
      gl.pass(programs.curl, curlTarget, { texelSize: simTexel, uVelocity: v.read });
      gl.pass(programs.vorticity, v.write, { texelSize: simTexel, uVelocity: v.read, uCurl: curlTarget!, curl: params.curl, dt });
      v.swap();
      gl.pass(programs.divergence, divergence, { texelSize: simTexel, uVelocity: v.read });
      gl.pass(programs.scale, pr.write, { texelSize: simTexel, uTexture: pr.read, value: 0.8 });
      pr.swap();
      const iterations = Math.round(params.pressureIterations * (ctx.quality === "low" ? 0.6 : 1));
      programs.pressure.use().uniforms({ texelSize: simTexel, uDivergence: divergence! });
      for (let i = 0; i < iterations; i++) {
        gl.pass(programs.pressure, pr.write, { texelSize: simTexel, uDivergence: divergence!, uPressure: pr.read });
        pr.swap();
      }
      gl.pass(programs.gradient, v.write, { texelSize: simTexel, uPressure: pr.read, uVelocity: v.read });
      v.swap();
      gl.pass(programs.advect, v.write, { texelSize: simTexel, uVelocity: v.read, uSource: v.read, dt, dissipation: params.velocityDissipation });
      v.swap();
      gl.pass(programs.advect, dye!.write, { texelSize: simTexel, uVelocity: v.read, uSource: dye!.read, dt, dissipation: params.dissipation });
      dye!.swap();
    }

    function seed() {
      for (let i = 0; i < 6; i++) {
        colorPhase += 0.7;
        const a = ctx.random() * Math.PI * 2;
        splat(0.2 + ctx.random() * 0.6, 0.2 + ctx.random() * 0.6, Math.cos(a) * params.splatForce * 0.08, Math.sin(a) * params.splatForce * 0.08, 1.4, 0.16);
      }
      for (let i = 0; i < 24; i++) step(1 / 60);
    }

    function syncImage() {
      const src = params.image;
      if (src === loadedImage) return;
      loadedImage = src;
      if (!src) return;
      ctx.loadImage(src).then(img => {
        if (loadedImage !== src) return;
        imageTexture ??= gl.texture({ flipY: true });
        imageTexture.upload(img);
        imageAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        ctx.invalidate();
      }).catch(() => { /* keep procedural poster */ });
    }
    syncImage();

    return {
      resize(w, h) {
        width = w; height = h;
        allocate();
        warm = false;
      },
      update(next, changed) {
        params = next;
        if (changed.includes("image")) syncImage();
      },
      frame(frame) {
        if (!velocity) return;
        const dt = Math.min(frame.delta, 1 / 30);
        const ptr = frame.pointer;
        if (!warm) { seed(); warm = true; }

        if (ptr.presses !== lastPresses) {
          lastPresses = ptr.presses;
          burst(ptr.x, ptr.y);
        }
        const speed = Math.hypot(ptr.vx, ptr.vy);
        if (ptr.inside && ptr.idle < 0.1 && speed > 0.02) {
          colorPhase += dt * 0.35;
          splat(ptr.x, ptr.y, ptr.vx * params.splatForce * 0.015, ptr.vy * params.splatForce * 0.015, 1, 0.1 + Math.min(0.15, speed * 0.05));
        }
        if (params.ambient && ptr.idle > 1.6 && dt > 0) {
          ambientClock -= dt;
          if (ambientClock <= 0) {
            ambientClock = 0.35 + ctx.random() * 0.6;
            colorPhase += 0.61;
            const a = ctx.random() * Math.PI * 2;
            const f = params.splatForce * (0.04 + ctx.random() * 0.05);
            splat(0.15 + ctx.random() * 0.7, 0.15 + ctx.random() * 0.7, Math.cos(a) * f, Math.sin(a) * f, 1.3, 0.22);
          }
        }
        if (dt > 0) step(dt);

        const canvasAspect = width / height;
        if (canvasAspect > imageAspect) { imageScale[0] = 1; imageScale[1] = imageAspect / canvasAspect; }
        else { imageScale[0] = canvasAspect / imageAspect; imageScale[1] = 1; }
        if (!imageTexture || !params.image) { imageScale[0] = canvasAspect >= 1 ? 1 : canvasAspect; imageScale[1] = canvasAspect >= 1 ? 1 / canvasAspect : 1; }

        ctx.output();
        programs.display.use().uniforms({
          texelSize: simTexel,
          uDye: dye!.read,
          uVelocity: velocity.read,
          uImage: imageTexture ?? dye!.read,
          uHasImage: imageTexture && params.image ? 1 : 0,
          uImageScale: imageScale,
          uDyeTexel: dyeTexel,
          uBg: rgb(params.background),
          uA: rgb(params.colorA), uB: rgb(params.colorB), uC: rgb(params.colorC),
          uMode: MODES[params.mode],
          uShading: params.shading,
          uIntensity: params.intensity,
          uTransparent: params.transparent ? 1 : 0,
        });
        gl.fullscreen();
      },
    };
  },
});
