"use client";
import type { Controller } from "@outcraft/core";
import { opticalGlass } from "@outcraft/originals/optical-glass";
import { OriginalCanvas } from "@outcraft/react";
import { useEffect, useRef, useState } from "react";
import { drawChart, WORDS, type Words } from "./chart";
import "../base.css";
import "./optician.css";

/** Three pairs to try. A second colour gives tortoiseshell. */
const PAIRS = [
  { id: "round", name: "Round, in tortoiseshell", frameA: "#2a1206", frameB: "#c8701c", icon: "M8 12a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M25 12a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M19 11q3-2.4 6 0" },
  { id: "square", name: "Square, in black", frameA: "#121214", frameB: "#121214", icon: "M6.5 8.5q0-2 2-2h8.500q2 0 2 2v6q0 3-3 3h-6.500q-3 0-3-3ZM25 8.500q0-2 2-2h8.500q2 0 2 2v6q0 3-3 3h-6.500q-3 0-3-3ZM19 9.500h6" },
  { id: "cat-eye", name: "Cat-eye, in blue", frameA: "#0b2a8f", frameB: "#2f62ff", icon: "M4.500 5.500q8 1 14 2.500q1.500 9-5 9.500q-7 0-9-12ZM39.500 5.500q-8 1-14 2.500q-1.500 9 5 9.500q7 0 9-12ZM18.500 10q3.500-1.500 7 0" },
] as const;

export function OpticianSection({ words = WORDS }: { words?: Words }) {
  const stage = useRef<HTMLDivElement>(null), chart = useRef<HTMLCanvasElement>(null), glass = useRef<Controller<typeof opticalGlass.schema> | null>(null);
  const [page, setPage] = useState<{ image: string; tall: boolean } | null>(null);
  const [plain, setPlain] = useState(false);                 // no WebGL
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(false);
  const [pair, setPair] = useState<(typeof PAIRS)[number]>(PAIRS[0]);
  const [blurred, setBlurred] = useState(false);

  // The page is drawn to fit the window, then handed to the glasses as a picture.
  useEffect(() => {
    const el = stage.current, canvas = chart.current;
    if (!el || !canvas) return;
    let url = "", timer = 0, gone = false;
    const draw = () => {
      const { width: w, height: h } = el.getBoundingClientRect();
      if (!w || !h) return;
      drawChart(canvas, w, h, Math.min(2.5, devicePixelRatio || 1), words);
      canvas.toBlob(blob => {
        if (!blob || gone) return;
        const old = url;
        url = URL.createObjectURL(blob);
        setPage({ image: url, tall: w <= h });
        if (old) setTimeout(() => URL.revokeObjectURL(old), 2000);
      });
    };
    draw();
    let first = true;
    const size = new ResizeObserver(() => { if (first) { first = false; return; } clearTimeout(timer); timer = window.setTimeout(draw, 160); });
    size.observe(el);
    return () => { gone = true; size.disconnect(); clearTimeout(timer); if (url) URL.revokeObjectURL(url); };
  }, [words]);

  // It arrives sharp and then slips out of focus, so you know what you have lost.
  const amount = page?.tall ? 0.3 : 0.46;
  useEffect(() => {
    if (!ready || plain) return;
    if (blurred) { glass.current?.set({ blur: amount }); return; }
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0; const from = performance.now() + 500;
    const step = (now: number) => {
      const t = calm ? 1 : Math.min(1, Math.max(0, (now - from) / 1500));
      glass.current?.set({ blur: amount * t * t * (3 - 2 * t) });
      if (t < 1) raf = requestAnimationFrame(step); else setBlurred(true);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `blurred` only says whether the arrival has played
  }, [ready, plain, amount]);
  useEffect(() => { glass.current?.set({ wear: on }); }, [on, ready]);
  useEffect(() => { glass.current?.set({ frames: pair.id, frameA: pair.frameA, frameB: pair.frameB }); }, [pair, ready]);

  // Without WebGL the browser blurs the page, and a sharp copy shows through two holes.
  const move = (e: React.PointerEvent) => {
    if (!plain) return;
    const r = e.currentTarget.getBoundingClientRect(), root = stage.current?.parentElement;
    root?.style.setProperty("--x", `${e.clientX - r.left}px`); root?.style.setProperty("--y", `${e.clientY - r.top}px`);
  };

  return (
    <section className="outcraft-section optician-section" aria-labelledby="optician-title" data-on={on || undefined} data-plain={plain || undefined}>
      <div className="optician-words">
        <h2 id="optician-title">Better with, or without?</h2>
        <p>Letters sharper on red? You may be short-sighted. Sharper on green? You may be long-sighted.</p>
        {words.small.map(line => <p key={line}>{line.charAt(0) + line.slice(1).toLowerCase()}</p>)}
      </div>
      <div className="optician-stage" ref={stage} onPointerMove={move} onPointerDown={move} aria-hidden="true">
        <canvas className="optician-chart" ref={chart} />
        {page && !plain ? (
          <OriginalCanvas
            original={opticalGlass}
            className="optician-glass"
            style={{ opacity: ready ? 1 : 0 }}
            maxDpr={2}
            onReady={c => { glass.current = c; setPlain(c.fallback); setTimeout(() => setReady(true), 120); }}
            params={{ image: page.image, shape: "glasses", size: 0.27, refraction: 1, dispersion: 0.5, iridescence: 0.3, speed: 1, home: page.tall ? [0.5, 0.45] : [0.655, 0.47] }}
          />
        ) : null}
        {plain && page ? <><img className="optician-sharp" src={page.image} alt="" /><svg className="optician-frame" viewBox="0 0 44 24"><path d={pair.icon} /></svg></> : null}
      </div>
      <div className="optician-bar">
        <button type="button" className="optician-wear" aria-pressed={on} onClick={() => setOn(o => !o)}>{on ? "Take them off" : "Put them on"}</button>
        <div className="optician-pairs" role="group" aria-label="Frames">
          {PAIRS.map(p => (
            <button key={p.id} type="button" aria-pressed={p.id === pair.id} aria-label={p.name} title={p.name} onClick={() => { setPair(p); setOn(false); }}>
              <svg viewBox="0 0 44 24" aria-hidden="true"><path d={p.icon} /></svg>
            </button>
          ))}
        </div>
        <a href="#book">Book an eye test</a>
      </div>
    </section>
  );
}
