/** The spectacles: two lenses that see the page in focus, in a shaded frame, over a page that is not. */
import { COLOR, HASH, HEADER, NOISE, SDF } from "@outcraft/gl";

/** True defocus: every point spreads into a disc, in linear light, and blue spreads a little further than red, as it does in an eye. */
export const DEFOCUS = `${HEADER}${COLOR}
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uRadius; uniform float uTaps, uLinear, uSpread;
vec3 at(vec2 uv) { vec3 c = texture(uTex, clamp(uv, 0.0, 1.0)).rgb; return uLinear > 0.5 ? c * c : srgbToLinear(c); }
void main() {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 96; i++) {
    if (float(i) >= uTaps) break;
    float a = float(i) * 2.39996;
    vec2 d = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / uTaps) * uRadius;
    sum += vec3(at(vUv + d * (1.0 - 0.22 * uSpread)).r, at(vUv + d).g, at(vUv + d * (1.0 + 0.14 * uSpread)).b);
  }
  o = vec4(sqrt(sum / uTaps), 1.0);
}`;

export const GLASSES = `${HEADER}${HASH}${COLOR}${NOISE}${SDF}
in vec2 vUv; out vec4 o;
uniform sampler2D uScene, uSoft;
uniform vec2 uRes, uLens;
uniform float uSize, uTilt, uWear, uStyle, uRefraction, uDispersion, uIrid, uSoftOn;
uniform vec3 uTint, uFrameA, uFrameB;
const float RIM = 0.075, SEP = 0.51;

mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
/** One lens, in units where the whole front is 2 wide. */
float lensShape(vec2 q) {
  vec2 c = vec2(abs(q.x) - SEP, q.y);
  if (uStyle < 0.5) return sdCircle(c, 0.405);
  if (uStyle < 1.5) return sdRoundBox(c * mat2(1.0, 0.0, 0.05, 1.0), vec2(0.415, 0.315), 0.13);
  c.y -= c.x * 0.17;
  // Only the outer top corner is sharp; the rest is round.
  return sdRoundBox(c, vec2(0.425, 0.3), c.y < 0.0 ? 0.29 : c.x > 0.0 ? 0.07 : 0.24);
}
float eye(vec2 p) {
  float d = lensShape(turn(uTilt) * (p - uLens) / uSize) * uSize;
  // Put on, the two lenses become the one wide view you get from behind them.
  float whole = sdRoundBox(p, vec2(uRes.x / uRes.y * 0.5 + 0.015, 0.515), min(0.2, uRes.x / uRes.y * 0.17));
  return mix(d, whole, smoothstep(0.35, 1.0, uWear));
}
float front(vec2 p) {
  vec2 q = turn(uTilt) * (p - uLens) / uSize;
  float d = eye(p), rim = RIM * uSize;
  float f = abs(d - rim * 0.5) - rim * 0.5;
  float up = uStyle > 1.5 ? 0.16 : uStyle > 0.5 ? 0.13 : 0.1;
  float bridge = sdRoundBox(vec2(q.x, q.y - up + q.x * q.x * 1.6), vec2(0.13, 0.042), 0.03) * uSize;
  float lug = sdRoundBox(vec2(abs(q.x) - 0.985, q.y - up - (uStyle > 1.5 ? 0.12 : 0.03)), vec2(0.05, 0.055), 0.03) * uSize;
  return mix(smin(f, min(bridge, lug), 0.05 * uSize), f, smoothstep(0.2, 0.6, uWear));
}
/** The arms reach back towards you, so they widen and leave focus as they come. */
float arm(vec2 p, out float near) {
  vec2 q = turn(uTilt) * (p - uLens) / uSize; float up = uStyle > 1.5 ? 0.28 : 0.13;
  vec2 a = vec2(1.0, up), b = vec2(1.34, up - 0.2), c = vec2(abs(q.x), q.y);
  near = clamp(dot(c - a, b - a) / dot(b - a, b - a), 0.0, 1.0);
  return (length(c - mix(a, b, near)) - mix(0.028, 0.06, near)) * uSize;
}
vec3 page(vec2 uv) { return texture(uScene, clamp(uv, 0.0, 1.0)).rgb; }

void main() {
  float aspect = uRes.x / uRes.y, px = 1.0 / uRes.y;
  vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y - 0.5);
  float d = eye(p), f = front(p), away = 1.0 - smoothstep(0.1, 0.7, uWear);
  vec3 soft = mix(page(vUv), texture(uSoft, vUv).rgb, uSoftOn);

  // Shadow on the page, below and to the right of the frame.
  float drop = front(p + vec2(-0.05, 0.09) * uSize);
  float shade = 0.34 * smoothstep(0.1 * uSize, -0.06 * uSize, drop) * away;
  vec3 col = soft * (1.0 - shade);

  // Through the lens: the page as it is, bent only at the edge.
  float inside = smoothstep(px, -px, d);
  if (inside > 0.0) {
    vec2 e = vec2(2.0 * px, 0.0);
    vec2 g = vec2(eye(p + e.xy) - eye(p - e.xy), eye(p + e.yx) - eye(p - e.yx)); g /= max(length(g), 1e-5);
    float rimward = pow(clamp(1.0 + d / (0.15 * uSize), 0.0, 1.0), 3.0) * mix(1.0, 0.25, uWear);
    vec2 bend = g * rimward * uRefraction * 0.03; bend.x /= aspect;
    vec3 clear = vec3(page(vUv + bend * (1.0 - uDispersion * 0.35)).r, page(vUv + bend).g, page(vUv + bend * (1.0 + uDispersion * 0.35)).b) * uTint;
    clear *= 1.0 - shade * 0.35;
    // Coated lenses throw back a little green and violet, and one long window.
    vec2 q = turn(uTilt) * (p - uLens) / uSize; float s = q.x * 0.8 + q.y * 0.6 + uTilt * 1.5 + (q.x > 0.0 ? -SEP : SEP) * 0.8;
    float glare = smoothstep(0.17, 0.2, s) * smoothstep(0.31, 0.27, s) + 0.6 * smoothstep(0.345, 0.355, s) * smoothstep(0.4, 0.38, s);
    clear += (glare * vec3(0.13, 0.17, 0.15) * 0.6 + rimward * iridescence(d / uSize * 2.4 + 0.15) * uIrid * 0.4) * away;
    clear *= 1.0 - 0.3 * rimward * away;
    col = mix(col, clear, inside);
  }

  // Arms first, they pass behind the front. Then the front: cut from one sheet, polished round at the edges.
  float near, a = arm(p, near), blurry = mix(px, 0.035 * uSize, near);
  col = mix(col, uFrameA * 0.55, smoothstep(blurry, -blurry, a) * (1.0 - smoothstep(0.55, 1.0, near)) * away);
  float edge = mix(px, 0.05, smoothstep(0.2, 1.0, uWear)), solid = smoothstep(edge, -edge, f);
  if (solid > 0.0) {
    vec2 e = vec2(1.5 * px, 0.0);
    vec2 g = vec2(front(p + e.xy) - front(p - e.xy), front(p + e.yx) - front(p - e.yx)); g /= max(length(g), 1e-5);
    float t = clamp(-f / (RIM * 0.42 * uSize), 0.0, 1.0);
    vec3 n = normalize(vec3(g * pow(1.0 - t, 1.6) * 1.5, 1.0));
    vec2 q = turn(uTilt) * (p - uLens) / uSize;
    float fleck = smoothstep(-0.15, 0.5, snoise(vec3(q * 3.1, 1.7)) + 0.45 * snoise(vec3(q * 8.0, 4.0)));
    vec3 body = srgbToLinear(mix(uFrameA, uFrameB, fleck));
    body *= 0.55 + 0.6 * max(dot(n, normalize(vec3(-0.4, 0.8, 0.7))), 0.0);
    vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
    float lamp = smoothstep(0.2, 0.5, r.y) * smoothstep(1.0, 0.75, r.y) * smoothstep(0.9, 0.2, abs(r.x + 0.15));
    float low = smoothstep(-0.55, -0.8, r.y);
    body += lamp * 0.55 + low * 0.06 + pow(1.0 - n.z, 2.0) * 0.12;
    col = mix(col, linearToSrgb(body), solid * mix(1.0, 0.75, uWear));
  }
  o = vec4(col + dither(gl_FragCoord.xy), 1.0);
}`;
