/** A blurred silhouette: draw anything flat white into it, then read `.r` as a soft shadow. */
import type { Context } from "@outcraft/core";
import { FULLSCREEN_VERTEX, HEADER } from "@outcraft/gl";

const BLUR = `${HEADER}
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uStep;
void main() { float s = 0.0, w = 0.0; for (int i = -7; i <= 7; i++) { float k = exp(-float(i * i) / 22.0); s += texture(uTex, vUv + uStep * float(i)).r * k; w += k; } o = vec4(s / w); }`;

export function softShadow(ctx: Context, height = 220) {
  const { gl } = ctx, blur = gl.program(FULLSCREEN_VERTEX, BLUR), map = gl.pingPong(4, 4), step = new Float32Array(2);
  return {
    get texture() { return map.read; },
    render(aspect: number, draw: () => void) {
      map.resize(Math.round(aspect * height), height);
      gl.bind(map.write); gl.clear(0, 0, 0, 0);
      draw(); map.swap();
      for (let i = 0; i < 2; i++) {
        step[0] = i ? 0 : 1 / map.read.width; step[1] = i ? 1 / map.read.height : 0;
        gl.bind(map.write); blur.use().uniforms({ uTex: map.read, uStep: step }); gl.fullscreen(); map.swap();
      }
    },
  };
}
