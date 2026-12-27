"use client";
import type { Controller } from "@outcraft/core";
import { clothBanner } from "@outcraft/originals/cloth-banner";
import { pageFlythrough } from "@outcraft/originals/page-flythrough";
import { shatter } from "@outcraft/originals/shatter";
import { OriginalCanvas } from "@outcraft/react";
import { useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { cutUp, topOf, type Part, type Picture, type Piece } from "@/lib/picture";

interface StageProps { picture: Picture; waiting: boolean }

/** The top of the page in the shape the stage asks for, remade when the stage changes shape. */
function useTop(picture: Picture, shape: (stage: number) => number) {
  const host = useRef<HTMLDivElement>(null), [src, setSrc] = useState("");
  const [aspect, setAspect] = useState(0), ask = useRef(shape);
  useEffect(() => {
    const el = host.current!, look = () => setAspect(old => { const now = ask.current(el.clientWidth / Math.max(1, el.clientHeight)); return Math.abs(now / (old || 9e9) - 1) > 0.04 ? now : old; });
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!aspect) return;
    let gone = false, url = "";
    topOf(picture, aspect).then(u => { if (gone) URL.revokeObjectURL(u); else setSrc(url = u); }).catch(() => {});
    // The effect may still be reading the old one when the new one arrives.
    return () => { gone = true; if (url) setTimeout(() => URL.revokeObjectURL(url), 4000); };
  }, [picture, aspect]);
  return { host, src };
}

const useCalm = () => {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)"), read = () => setCalm(q.matches);
    read(); q.addEventListener("change", read);
    return () => q.removeEventListener("change", read);
  }, []);
  return calm;
};

const NoGl = () => <p className="try__nogl">WebGL is off in this browser, so this is the picture without the effect.</p>;

export function ClothStage({ picture, waiting }: StageProps) {
  const id = useId(), [wind, setWind] = useState(0.6), [plain, setPlain] = useState(false);
  const { host, src } = useTop(picture, stage => (stage > 1 ? 1.6 : 0.72));
  return (
    <>
      <div ref={host} className="try__host">
        {src && plain ? <img className="try__plain" src={src} alt={`The top of ${picture.name}`} /> : null}
        {src && !plain ? <OriginalCanvas original={clothBanner} className="try__fill" context="dedicated" interactive maxDpr={2} label={`The top of ${picture.name}, printed on cloth`} onReady={c => setPlain(c.fallback)}
          params={{ image: src, hang: "banner", size: 1.04, place: [0.5, 0.5], wind: waiting ? Math.max(wind, 1.3) : wind, gusts: 0.7, drape: 0.32, push: 1.5, sheen: 0.35, glow: 0.6, light: 1.12, shadow: 0.75, background: "#dfe3e8" }} /> : null}
      </div>
      {plain ? <NoGl /> : (
        <div className="try__bar">
          <label htmlFor={`${id}-wind`}>Wind</label>
          <input id={`${id}-wind`} className="range" type="range" min={0} max={2} step={0.05} value={wind} style={{ "--p": `${wind * 50}%` } as CSSProperties} onChange={e => setWind(Number(e.target.value))}
            aria-valuetext={wind < 0.15 ? "Calm" : wind < 0.8 ? "Breeze" : wind < 1.5 ? "Strong wind" : "Gale"} />
        </div>
      )}
    </>
  );
}

function Cut({ piece }: { piece: Piece }) {
  const at = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = at.current!;
    el.width = piece.canvas.width; el.height = piece.canvas.height;
    el.getContext("2d")!.drawImage(piece.canvas, 0, 0);
  }, [piece]);
  const pc = (v: number) => `${v * 100}%`;
  return <canvas ref={at} data-oc-slab={piece.solid ? "" : undefined} style={{ left: pc(piece.left), top: pc(piece.top), width: pc(piece.width), height: pc(piece.height) }} />;
}

export function FlyStage({ picture }: StageProps) {
  const [parts, setParts] = useState<{ key: number; parts: Part[] } | null>(null), [open, setOpen] = useState(false), [plain, setPlain] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); const t = setTimeout(() => setParts(old => ({ key: (old?.key ?? 0) + 1, parts: cutUp(picture) })), 30); return () => clearTimeout(t); }, [picture]);
  // It lies flat long enough to be recognised, then goes.
  useEffect(() => { if (!parts) return; const t = setTimeout(() => setOpen(true), 1100); return () => clearTimeout(t); }, [parts]);
  useEffect(() => {
    const el = host.current!, heard = (e: Event) => setOpen((e as CustomEvent<{ open: boolean }>).detail.open);
    el.addEventListener("outcraft:toggle", heard);
    return () => el.removeEventListener("outcraft:toggle", heard);
  }, []);
  return (
    <>
      <div ref={host} className="try__host" role="group" aria-label={`A picture of ${picture.name}`}>
        {parts ? (
          <OriginalCanvas key={parts.key} original={pageFlythrough} className="try__fill" context="dedicated" interactive maxDpr={2} onReady={(c: Controller<typeof pageFlythrough.schema>) => setPlain(c.fallback)}
            params={{ open, button: "none", notes: false, index: false, reel: true, time: 1.2, raise: 34, tilt: 62, distance: 0.5, space: "#0b0c0e" }}>
            <div className="try__page">
              {parts.parts.map((part, i) => (
                <div key={i} data-oc-part="" data-oc-color={part.color} style={{ background: part.color, aspectRatio: String(part.ratio) }}>
                  {part.pieces.map((p, j) => <Cut key={j} piece={p} />)}
                </div>
              ))}
            </div>
          </OriginalCanvas>
        ) : null}
      </div>
      {plain ? <NoGl /> : <div className="try__bar"><button type="button" className="btn btn--paper" onClick={() => setOpen(!open)}>{open ? "Lay it flat" : "Tip it back"}</button></div>}
    </>
  );
}

export function BreakStage({ picture }: StageProps) {
  const { host, src } = useTop(picture, stage => stage), calm = useCalm();
  const [broken, setBroken] = useState(false), [at, setAt] = useState<[number, number]>([0.5, 0.45]), [plain, setPlain] = useState(false);
  useEffect(() => setBroken(false), [picture]);
  const hit = (e: MouseEvent) => {
    if (broken) return;
    const box = host.current!.getBoundingClientRect();
    setAt([(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]);
    setBroken(true);
  };
  const still = calm || plain;
  return (
    <>
      <div className="try__behind" aria-hidden={!broken}><p>The old one had to&nbsp;go.</p></div>
      <div ref={host} className="try__host" data-broken={broken} onClick={hit}>
        {src && still ? <img className="try__plain try__plain--full" src={src} alt={broken ? "" : `The top of ${picture.name}`} data-gone={broken} /> : null}
        {src && !calm && !plain ? <OriginalCanvas original={shatter} className="try__fill" context="dedicated" interactive={false} maxDpr={2} label={broken ? undefined : `The top of ${picture.name}, printed on glass`} onReady={c => setPlain(c.fallback)}
          params={{ images: src, after: "clear", mode: "manual", broken, at, shards: 70, thickness: 2.2, force: 1.05, spin: 0.9, hang: 0.9, gloss: 0.9, shadow: 0.85, edge: "#a9f0d8" }} /> : null}
      </div>
      <div className="try__bar"><button type="button" className="btn btn--paper" onClick={() => { if (!broken) setAt([0.5, 0.45]); setBroken(!broken); }}>{broken ? "Put it back" : "Break it"}</button></div>
    </>
  );
}
