"use client";
import type { Controller } from "@outcraft/core";
import { pageFlythrough } from "@outcraft/originals/page-flythrough";
import { OriginalCanvas } from "@outcraft/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ROUTE } from "./route";
import "../base.css";
import "./trail.css";

/** From the summit down, as they lie on the page. Positions and heights come from `route.ts`, which the map's script writes. */
const STOPS = [
  { id: "top", name: "The Great Aunt", text: "Sign the visitors’ book. It’s in the biscuit tin, under the big stone.", side: "right" },
  { id: "elbow", name: "The Elbow", text: "Hands out of pockets. It’s the only place on the hill you’ll need them.", side: "left" },
  { id: "tarn", name: "Cold Spoon Tarn", text: "Last water before the top. Six degrees in August, and people still swim.", side: "left" },
  { id: "hut", name: "Halfway Hut", text: "It isn’t halfway. It does have soup until three and 22 bunks.", side: "right" },
  { id: "trees", name: "Nephews’ Wood", text: "Two hours of shade. Follow the red paint, not the sheep.", side: "left" },
  { id: "park", name: "The car park", text: "Leave by eight. The last number 14 bus goes home at 18:40.", side: "right" },
] as const;
const at = (id: (typeof STOPS)[number]["id"]) => ROUTE.stops[id], metres = (v: number) => v.toLocaleString("en-GB") + " m";
const POINTS = ROUTE.path.slice(1).split("L").map(p => p.split(" ").map(Number) as [number, number]);
const CLIMB = at("top").metres - at("park").metres;
/** The page and the country round it, in page heights. Keep in step with LAND in `assets-src/trail/map.py`. */
const LAND = { landTall: 1.56, landTop: 0.3, relief: 0.35 } as const;

export function TrailSection({ files = "/outcraft/trail" }: { files?: string }) {
  const root = useRef<HTMLElement>(null), here = useRef<SVGGElement>(null), height = useRef<HTMLElement>(null), place = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false), [plain, setPlain] = useState(false);
  const flight = useRef(0);
  const params = useMemo(() => ({
    open: open && !plain, button: "none", time: 2.4, tilt: 74, curve: 0.15, distance: 1.3, ground: 0.5, look: 1, notes: false, index: false, grid: 0, objects: 0,
    map: `${files}/land.webp`, heights: `${files}/heights.webp`, light: `${files}/light.webp`, ...LAND, trail: "#e0103a", backdrop: "none", space: "#dfe9f2",
  } as const), [files, open, plain]);

  // You are the red dot: it walks the path as the page goes by.
  useEffect(() => {
    const el = root.current!;
    let raf = 0;
    const walk = () => {
      raf = 0;
      const box = el.getBoundingClientRect(), long = el.offsetHeight, y = ((window.innerHeight * 0.52 - box.top) / long) * 1000;
      // The path wanders, so take the furthest point along it that is already below the reader's eye.
      let i = POINTS.findIndex(p => p[1] <= y);
      if (i < 0) i = POINTS.length - 1;
      const [px, py] = POINTS[i]!, up = ROUTE.heights[Math.min(ROUTE.heights.length - 1, Math.round(i / 7))]!;
      here.current?.setAttribute("transform", `translate(${px} ${py})`);
      if (height.current) height.current.textContent = metres(i >= POINTS.length - 1 ? at("top").metres : up);
      const next = STOPS.find(s => at(s.id).along <= i / (POINTS.length - 1) + 0.03) ?? STOPS[STOPS.length - 1]!;
      if (place.current) place.current.textContent = next.name;
    };
    const ask = () => { raf ||= requestAnimationFrame(walk); };
    walk();
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
  }, []);

  // No heights, no mountain: show the photograph of it, as browsers without WebGL do.
  useEffect(() => {
    let here = true;
    for (const name of ["land", "heights"]) Object.assign(new Image(), { crossOrigin: "anonymous", fetchPriority: "low", onerror: () => { if (here) setPlain(true); }, src: `${files}/${name}.webp` });
    return () => { here = false; };
  }, [files]);

  // A sign or the Escape key can lay the map flat too.
  useEffect(() => {
    const el = root.current!, heard = (e: Event) => { cancelAnimationFrame(flight.current); setOpen((e as CustomEvent<{ open: boolean }>).detail.open); };
    const stop = () => cancelAnimationFrame(flight.current);
    el.addEventListener("outcraft:toggle", heard);
    addEventListener("wheel", stop, { passive: true }); addEventListener("touchstart", stop, { passive: true });
    return () => { stop(); el.removeEventListener("outcraft:toggle", heard); removeEventListener("wheel", stop); removeEventListener("touchstart", stop); };
  }, []);

  /** The whole climb is seen from the bottom of it, so the page walks you down there while it tips. */
  const tip = () => {
    setOpen(!open);
    cancelAnimationFrame(flight.current);
    if (open || plain) return;
    const from = window.scrollY, to = from + root.current!.getBoundingClientRect().bottom - window.innerHeight, t0 = performance.now(), long = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 2600;
    const fly = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / long)), e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      window.scrollTo({ top: from + (to - from) * e, behavior: "instant" });
      if (t < 1) flight.current = requestAnimationFrame(fly);
    };
    flight.current = requestAnimationFrame(fly);
  };

  return (
    <section ref={root} className="outcraft-section trail-section" data-open={open} data-plain={plain} aria-labelledby="trail-title">
      <div className="trail-sky" aria-hidden="true"><b>See the <i>whole climb.</i></b></div>
      <OriginalCanvas original={pageFlythrough} params={params} className="trail-host" maxDpr={1.75} onReady={(c: Controller<typeof pageFlythrough.schema>) => setPlain(c.fallback)}>
        <div className="trail-page">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet={`${files}/map-tall.webp`} />
            <img src={`${files}/map-wide.webp`} alt="" className="trail-map" />
          </picture>
          <svg className="trail-route" viewBox="-208.333 0 416.667 1000" aria-hidden="true">
            <path d={ROUTE.path} className="trail-casing" />
            <path d={ROUTE.path} className="trail-line" data-oc-route="" />
            <g ref={here}><circle r="5.2" className="trail-halo" /><circle r="2.7" className="trail-here" /></g>
          </svg>
          <header className="trail-head" data-oc-flat="">
            <h1 id="trail-title">See the whole climb.</h1>
            <p>You’re at the top. The car park is {ROUTE.km} km down the page, and {metres(CLIMB)} below you.</p>
          </header>
          <ol className="trail-stops" aria-label="Stops, from the summit down">
            {STOPS.map(s => {
              const p = at(s.id);
              return (
                <li key={s.id} style={{ "--x": p.x, "--y": p.y } as CSSProperties} data-side={s.side}>
                  <i data-oc-sign={`${s.name}|${metres(p.metres)}`} data-oc-beside={s.id === "top" ? "" : undefined} />
                  <div data-oc-flat="">
                    <h2>{s.name}</h2><span>{metres(p.metres)}</span>
                    <p>{s.text}</p>
                    {s.id === "hut" && <a href="#book">Book a bunk, £28</a>}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </OriginalCanvas>
      {plain && open && (
        <div className="trail-view">
          <picture><source media="(max-aspect-ratio: 1/1)" srcSet={`${files}/view-tall.jpg`} /><img src={`${files}/view-wide.jpg`} alt="The whole mountain from the car park, with the path in red all the way to the top." /></picture>
        </div>
      )}
      <div className="trail-bar">
        <p><b ref={height}>{metres(at("top").metres)}</b><span ref={place}>{STOPS[0].name}</span></p>
        <button type="button" onClick={tip}>{open ? "Lay the map flat" : "Tip the map back"}</button>
      </div>
    </section>
  );
}
