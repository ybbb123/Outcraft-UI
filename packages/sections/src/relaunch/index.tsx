"use client";
import { shatter } from "@outcraft/originals/shatter";
import { OriginalCanvas } from "@outcraft/react";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import "../base.css";
import "./relaunch.css";

/**
 * Your old site is a screenshot (`old-wide.jpg` 16:10, `old-tall.jpg` 390:844) printed on glass.
 * Your new site is the real page underneath it: change anything inside `.relaunch-new`.
 */
const GLASS = { after: "clear", mode: "manual", shards: 46, thickness: 2.4, force: 1.05, spin: 0.85, hang: 0.8, gravity: 1, gloss: 0.9, shadow: 0.85, edge: "#a9f0d8" } as const;
const THROW = 300; // ms from your hand to the glass

export function RelaunchSection({ files = "/outcraft/relaunch" }: { files?: string }) {
  const stage = useRef<HTMLDivElement>(null), ball = useRef<HTMLImageElement>(null), title = useRef<HTMLHeadingElement>(null), throwIt = useRef<HTMLButtonElement>(null);
  const [frame, setFrame] = useState<"wide" | "tall" | null>(null);
  const [still, setStill] = useState(false);       // reduced motion
  const [plain, setPlain] = useState(false);       // no WebGL
  const [broken, setBroken] = useState(false);     // what the visitor has asked for
  const [lifted, setLifted] = useState(false);     // the glass has taken over from the picture under it
  const [at, setAt] = useState<[number, number]>([0.5, 0.45]);
  const thrown = useRef(false);

  useEffect(() => {
    const upright = matchMedia("(max-aspect-ratio: 1/1)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
    const pick = () => { setFrame(upright.matches ? "tall" : "wide"); setStill(calm.matches); };
    pick();
    upright.addEventListener("change", pick); calm.addEventListener("change", pick);
    return () => { upright.removeEventListener("change", pick); calm.removeEventListener("change", pick); };
  }, []);

  // The real page shows from the moment the glass gives way, not before.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const gone = () => setLifted(true);
    el.addEventListener("outcraft:break", gone);
    return () => el.removeEventListener("outcraft:break", gone);
  }, []);
  // If the glass never breaks (a picture that won't load, a lost graphics card), the page must still arrive.
  useEffect(() => {
    if (!broken || lifted || plain || still) return;
    const late = setTimeout(() => setPlain(true), 2500);
    return () => clearTimeout(late);
  }, [broken, lifted, plain, still]);

  const hold = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !ball.current || thrown.current || broken) return;
    const box = stage.current!.getBoundingClientRect();
    ball.current.style.translate = `${e.clientX - box.left}px ${e.clientY - box.top}px`;
    ball.current.dataset.held = "";
  };
  const drop = () => { if (!thrown.current && ball.current) delete ball.current.dataset.held; };

  const bowl = useCallback((clientX?: number, clientY?: number) => {
    const box = stage.current!.getBoundingClientRect(), view = stage.current!.parentElement!.getBoundingClientRect(), el = ball.current;
    if (thrown.current) return;
    const x = (clientX ?? view.left + view.width / 2) - box.left, y = (clientY ?? view.top + view.height * 0.42) - box.top;
    const hit = () => { setAt([x / box.width, y / box.height]); setBroken(true); title.current?.focus({ preventScroll: true }); };
    if (still || !el?.animate) return hit();
    thrown.current = true;
    el.style.translate = `${x}px ${y}px`;
    const held = "held" in el.dataset, away = held ? 1 : 2.6;
    delete el.dataset.held;
    // Up towards you first, then away into the glass, and on through it.
    el.animate([
      { opacity: held ? 1 : 0, transform: `translateY(${held ? 0 : 60}cqh) scale(${away}) rotate(0deg)`, easing: "cubic-bezier(.3,0,.7,1)" },
      { opacity: 1, transform: `translateY(${held ? 3 : 10}cqh) scale(${held ? 1.5 : 1.8}) rotate(50deg)`, offset: 0.4, easing: "cubic-bezier(.5,0,.9,.6)" },
      { opacity: 1, transform: "translateY(0) scale(.62) rotate(260deg)" },
    ], { duration: THROW }).onfinish = () => {
      hit();
      el.animate([{ opacity: 1, transform: "scale(.62) rotate(260deg)" }, { opacity: 0, transform: "scale(.3) rotate(420deg)" }], { duration: 170 }).onfinish = () => { thrown.current = false; };
    };
  }, [still]);

  const mend = () => { setBroken(false); if (plain || still) setLifted(false); requestAnimationFrame(() => throwIt.current?.focus({ preventScroll: true })); };
  const calm = plain || still;

  return (
    <section className="outcraft-section relaunch-section" data-broken={broken || undefined} data-calm={still || undefined} aria-labelledby="relaunch-title">
      <div className="relaunch-new" ref={el => { if (el) el.inert = !broken; }}>
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet={`${files}/tall.webp`} />
          <img src={`${files}/wide.webp`} alt="A dark red bowling ball bursting through ten white pins in a pink room. The pins fly out in every direction." />
        </picture>
        <div className="relaunch-words">
          <h2 id="relaunch-title" ref={title} tabIndex={-1}>The old one had to&nbsp;go.</h2>
          <p>Sunset Bowl has a new website. It’s the same eight lanes and the same terrible coffee, but now you can book on your phone.</p>
          <div className="relaunch-do">
            <a href="#book">Book a lane</a>
            <button type="button" onClick={mend}>Put the old one back</button>
          </div>
        </div>
      </div>

      <div className="relaunch-old" ref={stage} data-lifted={(broken && calm) || (lifted && !calm) || undefined} onPointerMove={hold} onPointerLeave={drop} onClick={(e: MouseEvent) => { if (!broken) bowl(e.clientX, e.clientY); }}>
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet={`${files}/old-tall.jpg`} />
          <img src={`${files}/old-wide.jpg`} crossOrigin="anonymous" alt={broken ? "" : "Sunset Bowl’s old website: rainbow lettering, a visitor counter, a sign saying the page is under construction, and a booking form you have to fax."} />
        </picture>
        <img ref={ball} className="relaunch-ball" src={`${files}/ball.webp`} alt="" />
        {frame && !calm ? <OriginalCanvas key={frame} original={shatter} className="relaunch-glass" onReady={c => setPlain(c.fallback)} params={{ ...GLASS, images: `${files}/old-${frame}.jpg`, broken, at }} /> : null}
        {frame && plain && !still ? <Pieces src={`${files}/old-${frame}.jpg`} at={at} broken={broken} /> : null}
      </div>
      {broken ? null : <button type="button" ref={throwIt} className="relaunch-throw" onClick={() => bowl()}>Throw a ball at it</button>}
      <p className="relaunch-said" role="status">{broken ? "The old website is broken. The new one is here." : ""}</p>
    </section>
  );
}

/** Without WebGL the browser cuts the picture up itself, along the same kind of cracks. */
function Pieces({ src, at: [x, y], broken }: { src: string; at: [number, number]; broken: boolean }) {
  const pieces = useMemo(() => {
    const rays = 9, rings = [0, 0.12, 0.34, 1.6], wobble = (n: number) => (Math.sin(n * 91.7) * 43758.5) % 1;
    const point = (ring: number, ray: number) => {
      const a = ((ray % rays) + wobble((ray % rays) + 3) * 0.3) / rays * Math.PI * 2, r = rings[ring]! * (ring > 0 && ring < 3 ? 1 + wobble(ring * 17 + (ray % rays)) * 0.3 : 1);
      return `${((x + Math.cos(a) * r) * 100).toFixed(2)}% ${((y + Math.sin(a) * r) * 100).toFixed(2)}%`;
    };
    return rings.slice(1).flatMap((_, k) => Array.from({ length: rays }, (_, j) => {
      const a = ((j + 0.5) / rays) * Math.PI * 2;
      return { clip: `polygon(${point(k, j)}, ${point(k + 1, j)}, ${point(k + 1, j + 1)}, ${point(k, j + 1)})`, move: `translate(${(Math.cos(a) * 16).toFixed(1)}cqw, ${(130 + Math.sin(a) * 20).toFixed(1)}cqh) rotate(${(wobble(j * 7 + k) * 50).toFixed(0)}deg)`, delay: k * 90 + Math.abs(wobble(j + k * 5)) * 160 };
    }));
  }, [x, y]);
  return <div className="relaunch-pieces" aria-hidden="true">{pieces.map((p, i) => <i key={i} style={{ backgroundImage: `url(${src})`, clipPath: p.clip, transform: broken ? p.move : "none", transitionDelay: `${p.delay}ms` }} />)}</div>;
}
