"use client";
import type { Controller } from "@outcraft/core";
import { ferrofluid } from "@outcraft/originals/ferrofluid";
import { OriginalCanvas } from "@outcraft/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createSound, type Sound } from "./sound";
import "../base.css";
import "./bass.css";

/** One bar at 76 beats a minute. The file has a spare bar at each end. */
const BAR = (60 / 76) * 4;
/** What your finger can play, left to right: F minor, from C1 to C2, so it fits the music. */
const NOTES = [32.7, 34.65, 38.89, 43.65, 51.91, 58.27, 65.41];
const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const nameOf = (hertz: number) => { const n = Math.round(12 * Math.log2(hertz / 440) + 69); return `${NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`; };

export function BassSection({ music = "/outcraft/bass/loop.mp3" }: { music?: string }) {
  const root = useRef<HTMLElement>(null), liquid = useRef<Controller<typeof ferrofluid.schema> | null>(null), sound = useRef<Sound | null>(null);
  const number = useRef<HTMLElement>(null), says = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(false), [bass, setBass] = useState(true), [begun, setBegun] = useState(false), [failed, setFailed] = useState(false);
  const [plain, setPlain] = useState(false);            // no WebGL
  const live = useRef({ playing, bass });
  useEffect(() => { live.current = { playing, bass }; }, [playing, bass]);

  // Browsers only allow sound after a press, so nothing is made until then.
  const ready = () => { setBegun(true); return (sound.current ??= createSound(music, BAR, BAR * 9)); };
  async function toggle() {
    if (playing) { sound.current?.stop(); setPlaying(false); return; }
    setPlaying(true); setFailed(false);
    try { await ready().play(); } catch { setPlaying(false); setFailed(true); }
  }

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const upright = matchMedia("(max-aspect-ratio: 1/1)");
    let raf = 0, power = 0, spacing = 5, shown = 0, wrote = "", then = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - then) / 1000), low = sound.current?.listen() ?? { level: 0, hertz: 0 };
      then = now;
      // Up with the note, down a little slower, the way the liquid drains back. Reduced motion follows the tune, not each beat.
      power += (low.level - power) * (1 - Math.exp(-dt * (calm.matches ? 1.1 : low.level > power ? 30 : 9)));
      // Low notes pull up a few thick spikes, higher ones many fine spikes.
      if (low.hertz) spacing += (Math.max(3.4, Math.min(6.8, 1.7 + low.hertz * 0.075)) - spacing) * (1 - Math.exp(-dt * (calm.matches ? 1 : 7)));
      const big = upright.matches ? 1.35 : 1;    // tall screens show the pool from further away
      liquid.current?.set({ strength: 0.2 + power * 1.3, density: spacing, spikeHeight: (0.52 + power * 0.34) * big, radius: 0.72 * big });
      root.current?.style.setProperty("--power", power.toFixed(3));
      if (now - shown < 90) return;
      shown = now;
      const silent = !low.hertz, text = silent ? "0" : String(Math.round(low.hertz));
      if (text === wrote || !number.current || !says.current) return;
      wrote = text; number.current.textContent = text;
      says.current.textContent = silent ? (live.current.playing && !live.current.bass ? "no bass" : "nothing low") : nameOf(low.hertz);
    };
    raf = requestAnimationFrame(tick);
    // Nobody wants music from something they have scrolled past.
    const seen = new IntersectionObserver(([e]) => { if (!e!.isIntersecting && live.current.playing) { sound.current?.stop(); setPlaying(false); } });
    if (root.current) seen.observe(root.current);
    return () => { cancelAnimationFrame(raf); seen.disconnect(); sound.current?.close(); sound.current = null; };
  }, []);

  const held = useRef(false);
  const pitch = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); return NOTES[Math.max(0, Math.min(NOTES.length - 1, Math.floor(((e.clientX - r.left) / r.width) * NOTES.length)))]!; };
  const let_go = () => { if (held.current) { held.current = false; sound.current?.release(); } };

  return (
    <section className="outcraft-section bass-section" ref={root} data-plain={plain || undefined} aria-labelledby="bass-title">
      <div
        className="bass-stage"
        onPointerDown={e => { if (e.button) return; held.current = true; ready().press(pitch(e)); }}
        onPointerMove={e => { if (held.current) sound.current?.press(pitch(e)); }}
        onPointerUp={let_go} onPointerCancel={let_go} onPointerLeave={let_go}
      >
        <OriginalCanvas
          original={ferrofluid}
          className="bass-liquid"
          maxDpr={1.5}
          onReady={c => { liquid.current = c; setPlain(c.fallback); }}
          params={{ background: "#ff4a1c", rimA: "#ffe9dc", rimB: "#ffd0a8", film: 0.1, tilt: 0.3, drag: 0.6, reach: 0.4 }}
        />
        {plain ? <PlainCrown /> : null}
      </div>

      <h2 id="bass-title">This is what bass looks&nbsp;like.</h2>

      <div className="bass-words">
        <p>Most phones and laptops can’t play notes this low. Our speaker goes down to 24&nbsp;Hz, so you hear what you’re seeing.</p>
        <div className="bass-buttons">
          <button type="button" className="bass-play" onPointerEnter={() => { void fetch(music, { priority: "low" } as RequestInit).catch(() => {}); }} onClick={toggle}>
            <svg viewBox="0 0 20 20" aria-hidden="true">{playing ? <path d="M4 3h4.4v14H4zM11.6 3H16v14h-4.4z" /> : <path d="M4 2.4 17.6 10 4 17.6z" />}</svg>
            {playing ? "Pause" : "Play"}
          </button>
          {playing ? <button type="button" className="bass-cut" aria-pressed={!bass} onClick={() => { sound.current?.bass(!bass); setBass(!bass); }}>{bass ? "Take the bass out" : "Put the bass back"}</button> : null}
        </div>
        <p className="bass-hint" role="status">{failed ? "The music didn’t load. Press the liquid to play it yourself." : begun ? "" : "Or press the liquid and slide, to play it yourself."}</p>
      </div>

      <p className="bass-now" aria-hidden="true"><b ref={number}>0</b><span>Hz<br /><i ref={says}>nothing low</i></span></p>
    </section>
  );
}

/** Without WebGL: the same crown, drawn from the side and stretched by the same measurement. */
function PlainCrown() {
  const spikes = Array.from({ length: 15 }, (_, i) => { const a = (i - 7) / 7, tall = 1 - a * a * 0.72; return { x: 200 + a * 118, lean: a * 62, tall: 118 * tall }; });
  return (
    <svg className="bass-plain" viewBox="0 0 400 220" aria-hidden="true">
      <ellipse cx="200" cy="190" rx="170" ry="20" />
      <g>{spikes.map(s => <path key={s.x} d={`M${s.x - 13} 192Q${s.x - 3} ${186 - s.tall * 0.45} ${s.x + s.lean} ${186 - s.tall}Q${s.x + 3} ${186 - s.tall * 0.45} ${s.x + 13} 192Z`} />)}</g>
    </svg>
  );
}
