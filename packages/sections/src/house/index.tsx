"use client";
import { thermalLens } from "@outcraft/originals/thermal-lens";
import { OriginalCanvas } from "@outcraft/react";
import { useCallback, useEffect, useRef, useState } from "react";
import "../base.css";
import "./house.css";

/**
 * What the camera can find. `wide` and `tall` say where it is in each picture (from the left, from the top, 0 to 1);
 * `reach` is how close the crosshair must come, as a share of the picture's height. Temperatures match the heat maps.
 */
const LEAKS = [
  { id: "roof", symptom: "Snow never settles on that patch", cause: "The loft hatch under it was never insulated.", celsius: 8, reach: 0.075, wide: [0.7117, 0.4038], tall: [0.6484, 0.4508] },
  { id: "hall", symptom: "The hall is always cold", cause: "Warm air runs out under the front door.", celsius: 15, reach: 0.045, wide: [0.5383, 0.7512], tall: [0.3516, 0.6273] },
  { id: "window", symptom: "One window fogs up every night", cause: "It’s the last one with a single pane.", celsius: 14, reach: 0.06, wide: [0.4305, 0.6762], tall: [0.1797, 0.5914] },
  { id: "radiator", symptom: "One radiator never warms the room", cause: "It’s warming the wall behind it.", celsius: 12, reach: 0.05, wide: [0.7023, 0.7138], tall: [0.6203, 0.6086] },
] as const;
const CAT = { reach: 0.035, wide: [0.509, 0.74], tall: [0.306, 0.62] } as const;
const ASPECT = { wide: 1.6, tall: 0.5 };
/** The heat maps run from black at -20 °C to white at 40 °C. */
const SCALE = { coldest: -20, hottest: 40, rangeFrom: -12, rangeTo: 27 };

type Reading = { x: number; y: number; celsius: number; by: "visitor" | "aim" | "tour" };

export function HouseSection({ files = "/outcraft/house" }: { files?: string }) {
  const stage = useRef<HTMLDivElement>(null), photo = useRef<HTMLImageElement>(null);
  const [frame, setFrame] = useState<"wide" | "tall" | null>(null);
  const [ready, setReady] = useState(false);
  const [plain, setPlain] = useState(false);          // no WebGL
  const [all, setAll] = useState(false);
  const [aimed, setAimed] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [found, setFound] = useState<readonly string[]>([]);
  const find = useCallback((id: string) => setFound(f => (f.includes(id) ? f : [...f, id])), []);

  // Upright screens get their own picture, so the effect has to know which one is showing.
  useEffect(() => {
    const upright = matchMedia("(max-aspect-ratio: 1/1)");
    const pick = () => setFrame(upright.matches ? "tall" : "wide");
    pick();
    upright.addEventListener("change", pick);
    return () => upright.removeEventListener("change", pick);
  }, []);

  // The camera says where it is looking, about twelve times a second.
  useEffect(() => {
    const el = stage.current;
    if (!el || !frame) return;
    const read = (e: Event) => {
      const at = (e as CustomEvent<Reading>).detail;
      if (photo.current?.complete) setReady(true);
      const near = (spot: { reach: number; wide: readonly [number, number]; tall: readonly [number, number] }) =>
        Math.hypot((at.x - spot[frame][0]) * ASPECT[frame], at.y - spot[frame][1]) < spot.reach * (frame === "tall" ? 0.7 : 1);
      const leak = LEAKS.find(near);
      setLive(leak?.id ?? null);
      if (at.by === "tour") return;
      if (at.by === "visitor") setAimed(null);
      if (leak) find(leak.id);
      if (near(CAT)) find("cat");
    };
    el.addEventListener("outcraft:reading", read);
    return () => el.removeEventListener("outcraft:reading", read);
  }, [frame, find]);

  const spots = frame ? (aimed ? LEAKS.filter(l => l.id === aimed) : LEAKS).map(l => l[frame].join(" ")).join(", ") : "";
  const last = LEAKS.find(l => l.id === found.filter(id => id !== "cat").at(-1));

  return (
    <section className="outcraft-section house-section" data-all={all || undefined} aria-labelledby="house-title">
      <div className="house-stage" ref={stage}>
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet={`${files}/tall.webp`} />
          <img ref={photo} src={`${files}/wide.webp`} crossOrigin="anonymous" alt="A red wooden house in the snow at dusk, every window lit. A patch of roof has no snow on it, and icicles hang below." />
        </picture>
        {frame && !plain ? (
          <OriginalCanvas
            key={frame}
            original={thermalLens}
            className="house-camera"
            style={{ opacity: ready ? 1 : 0, cursor: ready ? "none" : undefined }}
            onReady={c => setPlain(c.fallback)}
            params={{
              image: `${files}/${frame}.webp`, heat: `${files}/${frame}-heat.webp`, ...SCALE, autoRange: false, tour: spots,
              mode: all ? "full" : "lens", size: frame === "tall" ? 0.088 : 0.17, clearBelow: frame === "tall" ? 0.32 : 0.15, resolution: frame === "tall" ? 420 : 300, noise: 0.3, detail: 0.3, touch: 0, dim: 0.12,
            }}
          />
        ) : null}
        {plain ? <PlainHeat src={`${files}/${frame}-heat.webp`} shown={all} /> : null}
      </div>

      <div className="house-words">
        <h2 id="house-title">Your house is heating the&nbsp;street.</h2>
        <p>It’s −8 °C outside and 21 °C in. {found.includes("cat") ? "The cat is not a leak." : plain ? "Switch to heat to see where the difference goes." : "Move the camera to see where the difference goes."}</p>
        <button type="button" aria-pressed={all} onClick={() => setAll(a => !a)}>{all ? (plain ? "Back to normal light" : "Back to the camera") : "See it all in heat"}</button>
      </div>

      <ul className="house-leaks">
        {LEAKS.map(leak => {
          const done = found.includes(leak.id);
          return (
            <li key={leak.id} data-found={done || undefined} data-live={live === leak.id || undefined}>
              <button type="button" onClick={() => { setAimed(leak.id); if (plain) { find(leak.id); setAll(true); } }}>
                <strong>{leak.symptom}</strong>
                <span>{done ? leak.cause : "Show me why"}</span>
                {done ? <b>{leak.celsius} °C</b> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="house-said" role="status">{last ? `${last.symptom}. ${last.cause} ${last.celsius} degrees.` : ""}</p>
    </section>
  );
}

/** Without WebGL the button still works: the heat map, coloured by the browser. */
function PlainHeat({ src, shown }: { src: string; shown: boolean }) {
  return (
    <>
      <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
        <filter id="house-heat" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0 0 .3 .75 .95 .99 1 1" />
            <feFuncG type="table" tableValues="0 0 .05 .15 .45 .75 .98 .98" />
            <feFuncB type="table" tableValues=".06 .06 .5 .45 .1 .15 .88 .88" />
          </feComponentTransfer>
        </filter>
      </svg>
      <img className="house-plain" src={src} alt="" style={{ opacity: shown ? 1 : 0, filter: "url(#house-heat)" }} />
    </>
  );
}
