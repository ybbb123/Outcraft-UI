"use client";
import { cx, prefersReducedMotion } from "@outcraft/kit-core";
import { useEffect, useRef } from "react";
import "../base.css";
import "./style.css";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

export interface VoiceOrbProps {
  /** Audio level 0–1. Ignored when `stream` is given. */
  level?: number;
  /** A microphone or playback stream to analyse directly. */
  stream?: MediaStream | null;
  state?: OrbState;
  /** CSS size in px. */
  size?: number;
  /** Two colours for the body gradient. */
  colors?: [string, string];
  className?: string;
}

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

// A liquid sphere: the silhouette is displaced by layered noise driven by the
// audio level, shaded with a soft rim light and an inner caustic.
const FRAG = `#version 300 es
precision highp float;
uniform vec2 res; uniform float t, level, think; uniform vec3 c1, c2;
out vec4 o;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 4; i++){ s += a*n(p); p *= 2.03; a *= .5; } return s; }
void main(){
  vec2 uv = (gl_FragCoord.xy - .5*res) / min(res.x, res.y);
  float r = length(uv), ang = atan(uv.y, uv.x);
  float wob = fbm(vec2(ang*1.7 + t*.6, t*.35)) - .5;
  float wob2 = fbm(vec2(ang*4. - t*1.3, t*.8)) - .5;
  float radius = .33 + .025*sin(t*1.4) + wob*(.05 + .16*level) + wob2*.06*level + think*.02*sin(ang*3. + t*4.);
  float d = r - radius;
  float body = smoothstep(.006, -.006, d);
  vec2 q = uv / max(radius, .01);
  float swirl = fbm(q*1.6 + vec2(t*.25, -t*.18) + wob*2.);
  vec3 col = mix(c1, c2, clamp(.5 + .55*q.y + .35*(swirl - .5), 0., 1.));
  float rim = pow(clamp(r / radius, 0., 1.), 6.);
  col += rim * .35;
  col += pow(max(0., 1. - length(q - vec2(-.35, .4))), 4.) * .45;
  float glow = exp(-max(d, 0.) * (18. - 8.*level)) * (.18 + .4*level) * (1. - body);
  vec3 outc = col * body + mix(c1, c2, .5) * glow;
  o = vec4(outc, body + glow);
}`;

function parse(color: string) {
  const c = document.createElement("canvas").getContext("2d")!;
  c.fillStyle = color;
  const hex = c.fillStyle as string;
  if (hex.startsWith("#")) return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const m = hex.match(/[\d.]+/g)!.map(Number);
  return [m[0]! / 255, m[1]! / 255, m[2]! / 255] as [number, number, number];
}

/** An audio-reactive liquid orb for voice interfaces, drawn in one WebGL2 pass. */
export function VoiceOrb({ level = 0, stream, state = "idle", size = 160, colors = ["#315bff", "#a5b8ff"], className }: VoiceOrbProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ level, state });
  live.current = { level, state };

  useEffect(() => {
    const el = canvas.current;
    const gl = el?.getContext("webgl2", { premultipliedAlpha: false, antialias: false, alpha: true });
    if (!el || !gl) { el?.parentElement?.setAttribute("data-fallback", ""); return; }
    const compile = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!;
    const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { el.parentElement?.setAttribute("data-fallback", ""); return; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (k: string) => gl.getUniformLocation(prog, k);
    const [uRes, uT, uLevel, uThink, uC1, uC2] = ["res", "t", "level", "think", "c1", "c2"].map(u);
    gl.uniform3fv(uC1!, parse(colors[0]));
    gl.uniform3fv(uC2!, parse(colors[1]));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    let analyser: AnalyserNode | null = null, ctx: AudioContext | null = null, data: Uint8Array<ArrayBuffer> | null = null;
    if (stream) {
      ctx = new AudioContext();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      data = new Uint8Array(analyser.fftSize);
    }

    const reduce = prefersReducedMotion();
    let frame = 0, visible = true, smooth = 0, think = 0, last = performance.now(), t = 0;
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; if (visible) frame = requestAnimationFrame(draw); });
    io.observe(el);
    function draw(now: number) {
      if (!visible || !el || !gl) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let target = live.current.level;
      if (analyser && data) {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += ((v - 128) / 128) ** 2;
        target = Math.min(1, Math.sqrt(sum / data.length) * 4);
      }
      const st = live.current.state;
      if (st === "idle") target *= 0.3;
      // Fast attack, slow release, like a VU meter.
      smooth += (target - smooth) * (1 - Math.exp(-(target > smooth ? 30 : 6) * dt));
      think += ((st === "thinking" ? 1 : 0) - think) * (1 - Math.exp(-5 * dt));
      t += dt * (reduce ? 0.15 : st === "speaking" ? 1.4 : st === "thinking" ? 1.1 : 0.7);
      const dpr = Math.min(2, devicePixelRatio || 1);
      const w = Math.round(el.clientWidth * dpr), hgt = Math.round(el.clientHeight * dpr);
      if (el.width !== w || el.height !== hgt) { el.width = w; el.height = hgt; }
      gl.viewport(0, 0, w, hgt);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes!, w, hgt);
      gl.uniform1f(uT!, t);
      gl.uniform1f(uLevel!, reduce ? smooth * 0.3 : smooth);
      gl.uniform1f(uThink!, think);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      ctx?.close();
      gl.deleteBuffer(buf); gl.deleteProgram(prog); gl.deleteShader(vs); gl.deleteShader(fs);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [stream, colors[0], colors[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = { idle: "Voice assistant idle", listening: "Listening", thinking: "Thinking", speaking: "Speaking" }[state];
  return (
    <div className={cx("oc-orb", className)} data-state={state} role="img" aria-label={label}
      style={{ width: size, height: size, "--c1": colors[0], "--c2": colors[1], "--level": level } as React.CSSProperties}>
      <canvas ref={canvas} className="oc-orb__canvas" />
    </div>
  );
}
export default VoiceOrb;
