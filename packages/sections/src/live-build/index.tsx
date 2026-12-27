"use client";
import { agenticBuild } from "@outcraft/originals/agentic-build";
import { OriginalCanvas } from "@outcraft/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import "../base.css";
import "./live-build.css";

/** One set of words, five designs. Each is a block of CSS in build.css; add your own there and name it here. */
const STYLES = [
  { id: "first", ask: "The first one" },
  { id: "louder", ask: "Louder" },
  { id: "calmer", ask: "Calmer" },
  { id: "newspaper", ask: "A newspaper" },
  { id: "dark", ask: "After dark" },
] as const;
type Style = (typeof STYLES)[number]["id"];

/** What the log keeps track of. An element belongs to a piece through data-piece. */
const PIECES = { headline: "The headline", sentence: "The sentence under it", times: "The two times", buttons: "The buttons", list: "This list" } as const;
type Piece = keyof typeof PIECES;

const CREW = ["Nova", "Atlas", "Echo", "Kite", "Juno"];

const clock = (t: number) => new Date(t).toLocaleTimeString("en-GB");
const rightNow = () => Date.now();
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function LiveBuildSection() {
  const section = useRef<HTMLElement>(null), sheet = useRef<HTMLDivElement>(null), refocus = useRef(false), effect = useRef<{ dispose(): void } | null>(null);
  const [style, setStyle] = useState<Style>("first");
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<"waiting" | "building" | "done">("waiting");
  const [hurry, setHurry] = useState(false);
  const [began, setBegan] = useState(0);           // the browser knows when this visit started, so the first time on the page is true
  const [simple, setSimple] = useState(false);     // built without motion
  const [now, setNow] = useState(0);
  const [log, setLog] = useState<Partial<Record<Piece, { by: string; at: string }>>>({});

  useEffect(() => {
    const el = section.current!;
    let left = new Map<Piece, number>();
    const building = () => {
      left = new Map();
      for (const part of el.querySelectorAll<HTMLElement>("[data-piece]")) left.set(part.dataset.piece as Piece, (left.get(part.dataset.piece as Piece) ?? 0) + 1);
      setBegan(b => b || performance.timeOrigin); setLog({}); setPhase("building"); setNow(Date.now());
      sheet.current!.hidden = true;
    };
    const piece = (e: Event) => {
      const { element, agent } = (e as CustomEvent<{ element: HTMLElement; agent: string }>).detail, id = element.dataset.piece as Piece | undefined;
      if (!id) return;
      left.set(id, (left.get(id) ?? 1) - 1);
      if (left.get(id) === 0) setLog(l => ({ ...l, [id]: { by: agent, at: clock(Date.now()) } }));
    };
    const built = () => {
      setNow(Date.now()); setPhase("done"); setHurry(false);
      if (refocus.current) { refocus.current = false; el.querySelector<HTMLElement>("[aria-pressed=true]")?.focus({ preventScroll: true }); }
    };
    el.addEventListener("outcraft:building", building);
    el.addEventListener("outcraft:piece", piece);
    el.addEventListener("outcraft:built", built);
    return () => { el.removeEventListener("outcraft:building", building); el.removeEventListener("outcraft:piece", piece); el.removeEventListener("outcraft:built", built); };
  }, []);

  // Without motion or WebGL the page is still built in front of you: finished pieces appear one at a time, and nothing moves.
  const steps = useRef<ReturnType<typeof setTimeout>[]>([]);
  const quietly = useCallback(() => {
    steps.current.forEach(clearTimeout);
    const parts = [...section.current!.querySelectorAll<HTMLElement>("[data-oc-part]")];
    const show = (id?: string) => parts.forEach(part => { if (!id || part.dataset.piece === id || part.querySelector(`[data-piece="${id}"]`)) part.style.visibility = ""; });
    parts.forEach(part => { part.style.visibility = "hidden"; });
    setSimple(true); setBegan(b => b || performance.timeOrigin); setLog({}); setPhase("building"); setNow(Date.now());
    const ids = Object.keys(PIECES) as Piece[];
    steps.current = ids.map((id, i) => setTimeout(() => {
      show(id);
      setLog(l => ({ ...l, [id]: { by: CREW[i]!, at: clock(Date.now()) } }));
      if (i === ids.length - 1) { show(); setNow(Date.now()); setPhase("done"); }
    }, 600 * (i + 1)));
  }, []);
  useEffect(() => () => steps.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (phase !== "building") return;
    const el = section.current!;
    let stuck = 0;
    const moved = () => { stuck = 0; };
    el.addEventListener("outcraft:piece", moved);
    const timer = setInterval(() => {
      setNow(Date.now());
      // Never leave half a page: if the build stops while it is on screen, finish it without the animation.
      const box = el.getBoundingClientRect();
      if (document.hidden || el.dataset.plain || still() || box.bottom < 0 || box.top > innerHeight) return;
      if ((stuck += 200) < 8000) return;
      el.dataset.plain = "true";
      effect.current?.dispose();
      quietly();
    }, 200);
    return () => { clearInterval(timer); el.removeEventListener("outcraft:piece", moved); };
  }, [phase, quietly]);

  const ask = async (next: Style, from: HTMLElement) => {
    if (phase !== "done") return;
    setBegan(rightNow()); setHurry(false);
    if (still() || section.current!.dataset.plain) { flushSync(() => { setStyle(next); setRun(r => r + 1); }); quietly(); return; }
    refocus.current = from.matches(":focus-visible");
    // A new sheet of paper is dragged out from the button that asked for it.
    const area = section.current!.getBoundingClientRect(), b = from.getBoundingClientRect(), paper = sheet.current!;
    paper.dataset.style = next; paper.hidden = false;
    if (area.top < 0) section.current!.scrollIntoView({ block: "start", behavior: "smooth" });
    await paper.animate([
      { left: `${b.left - area.left}px`, top: `${b.top - area.top}px`, width: `${b.width}px`, height: `${b.height}px` },
      { left: "0px", top: "0px", width: `${area.width}px`, height: `${area.height}px` },
    ], { duration: 620, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" }).finished.catch(() => {});
    flushSync(() => { setStyle(next); setRun(r => r + 1); });
  };

  const time = (t: number) => (t ? clock(t) : "00:00:00");
  return (
    <section className="outcraft-section build-section" ref={section} data-style={style} data-phase={phase} aria-labelledby="build-title">
      <OriginalCanvas
        original={agenticBuild}
        params={{ agents: CREW.length, names: CREW.join(", "), loop: false, hud: false, speed: hurry ? 3 : 0.9, build: run }}
        onReady={c => { effect.current = c; if (c.fallback) section.current!.dataset.plain = "true"; if (c.fallback || still()) quietly(); }}
      >
        <div className="build-page">
          <h2 id="build-title" data-oc-part="" data-oc-build="type" data-piece="headline">This page wasn’t here when <span>you arrived.</span></h2>
          <p className="build-lead" data-oc-part="" data-oc-build="type" data-piece="sentence">Agents just built it in front of you, on the real page. Ask for something different and watch them start&nbsp;again.</p>
          <dl className="build-times" data-oc-part="" data-oc-build="block">
            <div data-oc-part="" data-oc-build="block" data-piece="times"><dt>{run ? "You asked at" : "You arrived at"}</dt><dd>{time(began)}</dd></div>
            <div data-oc-part="" data-oc-build="block" data-piece="times" data-clock=""><dt>{phase === "done" ? "It was finished at" : "It is now"}</dt><dd>{time(now)}</dd></div>
          </dl>
          <div className="build-ask" role="group" aria-labelledby="build-ask">
            <h3 id="build-ask" data-oc-part="" data-oc-build="type" data-piece="buttons">Build it again, but</h3>
            {STYLES.map(s => (
              <button key={s.id} type="button" data-oc-part="" data-piece="buttons" aria-pressed={s.id === style} onClick={e => ask(s.id, e.currentTarget)}>{s.ask}</button>
            ))}
          </div>
          <ol className="build-log" data-oc-part="" data-oc-build="block" aria-label="Who built what, and when">
            {(Object.keys(PIECES) as Piece[]).map(id => (
              <li key={id} data-oc-part="" data-oc-build="type" data-piece="list"><b>{PIECES[id]}</b><span>{log[id]?.by ?? "…"}</span><time>{log[id]?.at ?? "…"}</time></li>
            ))}
          </ol>
        </div>
      </OriginalCanvas>
      <div className="build-sheet" ref={sheet} hidden aria-hidden="true"><i /><i /><i /><i /></div>
      {phase === "building" && !simple ? <button type="button" className="build-hurry" disabled={hurry} onClick={() => setHurry(true)}>{hurry ? "Hurrying" : "Hurry up"}</button> : null}
      <p className="build-said" role="status">{phase === "building" ? "The page is being built." : phase === "done" && run ? `Finished: ${STYLES.find(s => s.id === style)!.ask}.` : ""}</p>
      <noscript><style>{".build-section .build-page { visibility: visible !important }"}</style></noscript>
    </section>
  );
}
