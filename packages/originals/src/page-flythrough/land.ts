import type { Context } from "@outcraft/core";
import { HEADER } from "@outcraft/gl";
import { SHEET_GLSL } from "./sheet";

/**
 * The land: a page that is a picture of the ground. In 3D its real heights rise out of the sheet.
 * Heights are read from red (coarse) and green (fine), so an ordinary grey picture works too, and so does a 16-bit one.
 */
const LAND_VERTEX = `${HEADER}${SHEET_GLSL}
in vec2 position; // across, down
uniform sampler2D uHeights; uniform vec2 uGrid;
uniform vec4 uLand; // width, height, top (in page pixels), the page's own y at the anchor line
uniform float uRelief, uRise;
out vec2 vUv; out float vDepth, vRise;
float tx(ivec2 c) { vec2 q = texelFetch(uHeights, clamp(c, ivec2(0), ivec2(uGrid) - 1), 0).rg; return (q.r * 65280.0 + q.g * 255.0) / 65535.0; }
float high(vec2 uv) {
  vec2 p = uv * uGrid - 0.5, i = floor(p), f = p - i; ivec2 c = ivec2(i);
  return mix(mix(tx(c), tx(c + ivec2(1, 0)), f.x), mix(tx(c + ivec2(0, 1)), tx(c + ivec2(1, 1)), f.x), f.y);
}
void main() {
  vUv = position;
  vRise = smoothstep(0.0, 1.0, uRise * 1.7 - 0.7 * (1.0 - position.y));
  float s = uLand.w - uLand.z - position.y * uLand.y, up = high(position) * uRelief * vRise;
  vec2 a = sheetAt(s), d = normalize(sheetAt(s + 1.0) - a), yz = a + vec2(-d.y, d.x) * up;
  vDepth = (uStage.z - yz.y) / uStage.z;
  gl_Position = project(vec3((position.x - 0.5) * uLand.x, yz));
}`;

const LAND_FRAGMENT = `${HEADER}
in vec2 vUv; in float vDepth, vRise; out vec4 o;
uniform sampler2D uMap, uLight; uniform vec3 uHaze; uniform float uSun, uRise, uClear;
void main() {
  vec3 col = texture(uMap, vUv).rgb;
  col *= mix(vec3(1.0), texture(uLight, vUv).rgb * 2.0, uSun * vRise);
  // Far ground goes the colour of the air, and the edges of the picture never show.
  float far = 1.0 - exp(-max(vDepth - 2.2, 0.0) * 0.11);
  vec2 e = smoothstep(vec2(0.0), vec2(0.13, 0.1), min(vUv, 1.0 - vUv));
  float edge = mix(1.0, e.x * (vUv.y < 0.5 ? e.y : 1.0), uRise);
  col = mix(col, uHaze, max(far * vRise, uClear > 0.5 ? 0.0 : 1.0 - edge));
  o = vec4(col, 1.0) * (uClear > 0.5 ? edge : 1.0);
}`;

export interface Look { map: string; heights: string; light: string }

export function landscape(ctx: Context, look: Look) {
  const { gl } = ctx, raw = gl.gl, program = gl.program(LAND_VERTEX, LAND_FRAGMENT);
  const cols = ctx.quality === "low" ? 150 : 270, rows = ctx.quality === "low" ? 175 : 320;
  // One long strip, from the far edge to the near one: nearer ground simply paints over what it hides.
  const strip = new Float32Array(rows * (cols * 2 + 4) * 2);
  let n = 0;
  const add = (u: number, v: number) => { strip[n++] = u / cols; strip[n++] = v / rows; };
  for (let r = 0; r < rows; r++) { add(0, r); for (let c = 0; c <= cols; c++) { add(c, r); add(c, r + 1); } add(cols, r + 1); }
  const mesh = gl.geometry([{ location: raw.getAttribLocation(program.handle, "position"), data: strip, size: 2 }], n / 2, raw.TRIANGLE_STRIP);
  const map = gl.texture({ mipmaps: true }), light = gl.texture({}), heights = gl.texture({ filter: "nearest" });
  light.upload(new Uint8Array([128, 128, 128, 255]), 1, 1);
  const sharp = raw.getExtension("EXT_texture_filter_anisotropic");
  let w = 1, h = 1, data = new Float32Array(1), aspect = 1;
  const self = {
    state: "loading" as "loading" | "ready" | "failed",
    /** Width over height of the picture. */
    get aspect() { return aspect; },
    /** Height of the ground, 0–1, at a point of the picture. */
    height(u: number, v: number) {
      const x = Math.min(w - 1.001, Math.max(0, u * w - 0.5)), y = Math.min(h - 1.001, Math.max(0, v * h - 0.5)), i = x | 0, j = y | 0, f = x - i, g = y - j, at = j * w + i;
      return (data[at]! * (1 - f) + data[at + 1]! * f) * (1 - g) + (data[at + w]! * (1 - f) + data[at + w + 1]! * f) * g;
    },
    draw(uniforms: Record<string, number | number[]>) {
      program.use().uniforms({ ...uniforms, uHeights: heights, uMap: map, uLight: light, uGrid: [w, h] });
      mesh.draw();
    },
  };
  Promise.all([ctx.loadImage(look.map), ctx.loadImage(look.heights), look.light ? ctx.loadImage(look.light) : null]).then(([m, k, l]) => {
    const c = document.createElement("canvas"), pen = c.getContext("2d", { willReadFrequently: true })!;
    c.width = k.naturalWidth; c.height = k.naturalHeight; pen.drawImage(k, 0, 0);
    const px = pen.getImageData(0, 0, c.width, c.height).data;
    w = c.width; h = c.height; data = new Float32Array(w * h);
    for (let i = 0; i < data.length; i++) data[i] = (px[i * 4]! * 256 + px[i * 4 + 1]!) / 65535;
    aspect = m.naturalWidth / m.naturalHeight;
    heights.upload(new Uint8Array(px.buffer), w, h);
    map.upload(m); if (l) light.upload(l);
    if (sharp) { raw.bindTexture(raw.TEXTURE_2D, map.handle); raw.texParameterf(raw.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    self.state = "ready"; ctx.invalidate();
  }).catch(() => { self.state = "failed"; ctx.invalidate(); });
  return self;
}
export type Land = ReturnType<typeof landscape>;
