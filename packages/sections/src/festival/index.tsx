"use client";
import type { Controller } from "@outcraft/core";
import { clothBanner } from "@outcraft/originals/cloth-banner";
import { OriginalCanvas } from "@outcraft/react";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import "../base.css";
import "./festival.css";

/** The Beaufort scale, as the festival sees it. The number is the slider's value. */
const FORCES = [
  ["Calm", "The flag’s asleep. You’ll have to guess who’s playing."],
  ["Light air", "You can read one name, if you tilt your head."],
  ["Light breeze", "It’s waking up."],
  ["Gentle breeze", "Kites are up in the top field."],
  ["Moderate breeze", "Perfect. You can read it from the car park."],
  ["Fresh breeze", "Hats off, one way or another."],
  ["Strong breeze", "Rain’s on the way. The music’s still on."],
  ["Near gale", "Your umbrella is no use to you now."],
  ["Gale", "That was somebody’s tent."],
  ["Strong gale", "Still on. Big Marjorie has played in worse."],
] as const;
const LAST = FORCES.length - 1, START = 4;

/** Width over height of `flag-wide.jpg` and `flag-tall.jpg`. */
const PRINT = { wide: 1100 / 720, tall: 760 / 700 };
const CLOTH = { hang: "flag", backdrop: "none", weight: 0.62, stiffness: 0.6, drape: 0.4, push: 1.6, sheen: 0.45, shadow: 0 } as const;
const CLOUDS = [[1, 4, 6, 40, 1], [2, 46, 23, 24, 0.7], [3, 78, 3, 46, 1.15], [2, 108, 34, 17, 0.5], [1, 22, 38, 15, 0.45]] as const; // picture, left, top, width, speed

const between = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const windAt = (force: number) => force < 3 ? force * 0.13 : 0.39 + (force - 3) * 0.24;

export function FestivalSection({ files = "/outcraft/festival" }: { files?: string }) {
  const root = useRef<HTMLElement>(null), rain = useRef<HTMLCanvasElement>(null), tent = useRef<HTMLImageElement>(null), strips = useRef<HTMLDivElement>(null);
  const cloth = useRef<Controller<typeof clothBanner.schema> | null>(null), wanted = useRef(START);
  const [force, setForce] = useState(START);
  const [frame, setFrame] = useState<{ shape: "wide" | "tall"; size: number; place: [number, number] } | null>(null);
  const [still, setStill] = useState(false), [plain, setPlain] = useState(false);
  const name = useId(), whole = Math.round(force), [title, note] = FORCES[whole]!;
  useEffect(() => { wanted.current = force; }, [force]);

  // The pole stands between the words and the right edge, or on the left of an upright screen. The flag takes what is left.
  useEffect(() => {
    const el = root.current!, calm = matchMedia("(prefers-reduced-motion: reduce)");
    const fit = () => {
      const a = el.clientWidth / el.clientHeight, shape = a <= 1 ? "tall" : "wide", print = PRINT[shape];
      const slim = a < 0.6, left = shape === "tall" ? 0.12 : 0.4, room = (shape === "tall" ? 0.77 : 0.55) * a;
      const width = Math.min(room, (shape === "wide" ? 0.6 : slim ? 0.36 : 0.44) * print), height = width / print, top = shape === "wide" ? 0.075 : slim ? 0.375 : 0.3;
      el.style.setProperty("--pole", `${left * 100}cqw`); el.style.setProperty("--flag-w", `${width * 100}cqh`); el.style.setProperty("--flag-top", `${top * 100}cqh`); el.style.setProperty("--print", String(print));
      setFrame({ shape, size: +(width / Math.min(a, print) / 0.68).toFixed(3), place: [+(left + width / a / 2).toFixed(4), +(top + height / 2).toFixed(4)] });
      setStill(calm.matches);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el); calm.addEventListener("change", fit);
    return () => { watch.disconnect(); calm.removeEventListener("change", fit); };
  }, []);

  // One wind for everything: the flag, the clouds, the rain, the headline and the odd tent.
  useEffect(() => {
    const el = root.current!, canvas = rain.current!, pen = canvas.getContext("2d");
    const clouds = [...el.querySelectorAll<HTMLElement>(".festival-cloud")], x: number[] = CLOUDS.map(c => c[1]);
    let now = wanted.current, last = 0, t = 0, ceiling = 0, raf = 0, seen = true, nextTent = 0, stripped: HTMLElement[] = [];
    const drops = Array.from({ length: 260 }, () => [Math.random(), Math.random(), 0.5 + Math.random() * 0.5] as [number, number, number]);

    const paint = (dt: number) => {
      const w = el.clientWidth, h = el.clientHeight, storm = between(4.6, 8, now), gust = 0.5 + 0.35 * Math.sin(t * 0.83) * Math.sin(t * 0.37 + 1) + 0.15 * Math.sin(t * 1.9 + 0.4);
      el.style.setProperty("--storm", storm.toFixed(3));
      el.style.setProperty("--lean", (between(3, 9, now) * (4 + gust * 9)).toFixed(2));
      clouds.forEach((c, i) => {
        const [, , , width, speed] = CLOUDS[i]!;
        x[i]! += dt * speed * (0.25 + now * now * 0.34); if (x[i]! > 104) x[i] = -width * (w > h ? 1 : 2.2) - 4;
        c.style.transform = `translateX(${x[i]!.toFixed(3)}cqw)`;
      });
      ceiling = (ceiling + dt * (0.5 + now * now * 0.05)) % 100;
      el.style.setProperty("--ceiling", `${-50 + ceiling / 2}%`);
      cloth.current?.set({ wind: still ? Math.min(windAt(now), 0.9) : windAt(now), gusts: 0.35 + now * 0.04, light: 1.12 - storm * 0.34, glow: 0.8 - storm * 0.45 });
      // Rain comes in sideways.
      if (pen) {
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } else pen.clearRect(0, 0, w, h);
        const falling = between(5.2, 8.4, now);
        if (falling > 0 && !still) {
          const slant = 0.35 + now * 0.16 + gust * 0.4, n = Math.round(drops.length * falling * Math.min(1, w / 900 + 0.35));
          pen.strokeStyle = "rgb(226 236 248 / .42)"; pen.lineWidth = 1.2; pen.beginPath();
          for (let i = 0; i < n; i++) {
            const d = drops[i]!, fall = d[2] * 1.15 * dt; d[1] += fall; d[0] += fall * slant * h / w;
            if (d[1] > 1.05) { d[1] = -0.05; d[0] = Math.random() * 1.6 - 0.6; }
            if (d[0] > 1.02) d[0] -= 1.08;
            const long = 0.045 * d[2] * h, dx = d[0] * w, dy = d[1] * h; pen.moveTo(dx, dy); pen.lineTo(dx - long * slant, dy - long);
          }
          pen.stroke();
        }
      }
      // Somebody always forgets the pegs.
      if (now > 7.5 && t > nextTent && !still && tent.current?.animate) {
        nextTent = t + 6 + Math.random() * 5;
        const hop = (at: number, up: number, turn: number) => ({ offset: at, transform: `translate(${at * 125 - 20}cqw, ${-up}cqh) rotate(${turn}deg)` });
        tent.current.animate([{ ...hop(0, 2, 0), easing: "ease-out" }, { ...hop(0.2, 15, 150), easing: "ease-in" }, { ...hop(0.4, 1, 330), easing: "ease-out" }, { ...hop(0.62, 24, 560), easing: "ease-in" }, { ...hop(0.84, 4, 800), easing: "ease-out" }, hop(1, 12, 980)], { duration: 3400 });
      }
      // Without WebGL the flag is cut into upright strips and each is moved by hand.
      if (strips.current) {
        if (stripped[0]?.parentElement !== strips.current) stripped = [...strips.current.children] as HTMLElement[];
        const fly = between(0, 3.4, now), n = stripped.length;
        const { clientWidth: fw, clientHeight: fh } = strips.current, wide = fw / n, at = (u: number) => fh * (Math.sin(u * 9 - t * (2 + now * 0.9)) * u * (0.014 + now * 0.0035) + (1 - fly) * u * 1.2);
        let sx = 0;
        stripped.forEach((s, i) => {
          const u = i / n, swell = Math.cos(u * 9 - t * (2 + now * 0.9)), out = 0.1 + 0.9 * fly - Math.abs(swell) * 0.06 * fly, y = at(u);
          s.style.transform = `matrix(${(out * 1.05).toFixed(4)}, ${((at(u + 1 / n) - y) / wide).toFixed(4)}, 0, 1, ${sx.toFixed(2)}, ${y.toFixed(2)})`;
          s.style.filter = `brightness(${(1 - storm * 0.2 + swell * 0.13 * (0.4 + fly * 0.6)).toFixed(3)})`;
          sx += out * wide;
        });
      }
    };
    const loop = (ms: number) => {
      raf = 0;
      const dt = Math.min(0.05, (ms - last) / 1000 || 0); last = ms;
      if (!still) t += dt;
      now = still ? Math.round(wanted.current) : now + (wanted.current - now) * (1 - Math.exp(-dt * 2.4));
      paint(still ? 0 : dt);
      if (!still && seen && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    const watch = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; if (seen) wake(); });
    watch.observe(el); wake();
    document.addEventListener("visibilitychange", wake); el.addEventListener("festival:force", wake);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); document.removeEventListener("visibilitychange", wake); el.removeEventListener("festival:force", wake); };
  }, [still, plain, frame?.shape]);

  const turn = (to: number) => { const v = Math.min(LAST, Math.max(0, to)); wanted.current = v; setForce(v); if (still) root.current?.dispatchEvent(new Event("festival:force")); };
  const step = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (by) { e.preventDefault(); turn(Math.round(force) + by); }
  };

  return (
    <section className="outcraft-section festival-section" ref={root} aria-labelledby={`${name}-title`}>
      <div className="festival-sky" aria-hidden="true">
        <div className="festival-clouds">{CLOUDS.map(([picture, left, top, width], i) => <img key={i} className="festival-cloud" src={`${files}/cloud-${picture}.webp`} alt="" style={{ top: `${top}%`, width: `calc(${width}cqw * var(--puff, 1))`, transform: `translateX(${left}cqw)` }} />)}</div>
        <div className="festival-storm" style={{ backgroundImage: `url(${files}/storm.webp)` }} />
      </div>
      <div className="festival-hill" aria-hidden="true">
        {(["calm", "gale"] as const).map(sky => (
          <picture key={sky} className={`festival-${sky}`}>
            <source media="(max-aspect-ratio: 1/1)" srcSet={`${files}/${sky}-tall.webp`} /><img src={`${files}/${sky}-wide.webp`} alt="" />
          </picture>
        ))}
        <img ref={tent} className="festival-tent" src={`${files}/tent.webp`} alt="" />
      </div>
      {frame ? (
        <div className="festival-flag">
          {plain ? (
            <div className="festival-paper" ref={strips}>{Array.from({ length: 48 }, (_, i) => <i key={i} style={{ backgroundImage: `url(${files}/flag-${frame.shape}.jpg)`, backgroundPosition: `${(i / 47) * 100}% 0` }} />)}</div>
          ) : (
            <OriginalCanvas key={frame.shape} original={clothBanner} className="festival-cloth" maxDpr={1.75} onReady={c => { cloth.current = c; setPlain(c.fallback); }}
              params={{ ...CLOTH, image: `${files}/flag-${frame.shape}.jpg`, size: frame.size, place: frame.place }} />
          )}
        </div>
      ) : null}
      <canvas ref={rain} className="festival-rain" aria-hidden="true" />

      <div className="festival-words">
        <h2 id={`${name}-title`}><span>Rain or shine.</span> <span>Wind too.</span></h2>
        <p>Three days of music on top of Nettle Hill, 9&nbsp;to&nbsp;11&nbsp;July. We’ve never called one off.</p>
        <a href="#tickets">Get a ticket, £95</a>
      </div>
      <p className="festival-hidden">Playing at Tent Peg 27: Big Marjorie, Moth Committee, Cold Tea, Slow Ferry to Denise, Auntie Static, Goose Permit, Half a Ladder and Nine Kettles.</p>

      <div className="festival-wind">
        <label htmlFor={`${name}-wind`}>Turn up the wind</label>
        <output htmlFor={`${name}-wind`}><b>Force {whole}</b> {title}</output>
        <i className="festival-wedge" style={{ "--at": force / LAST } as CSSProperties} />
        <input id={`${name}-wind`} type="range" min={0} max={LAST} step={0.1} value={force}
          aria-valuetext={`Force ${whole}, ${title.toLowerCase()}. ${note}`} onChange={e => turn(+e.target.value)} onKeyDown={step} />
        <p>{note}</p>
      </div>
    </section>
  );
}
