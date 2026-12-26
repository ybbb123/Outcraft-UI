"use client";
import { liquidCursorReveal } from "@outcraft/originals/liquid-cursor-reveal";
import { OriginalCanvas } from "@outcraft/react";
import { useEffect, useRef, useState } from "react";
import "../base.css";
import "./watch.css";

/** How the pictures were rendered, in dial radii: the frame is 6.4 tall and 0.47 as wide, the film 2.08 across. */
const FRAME = { height: 6.4, aspect: 0.47, film: 2.08 };

/** The hands show the visitor's own time, four beats to the second like the movement under them. */
function useTime(hands: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    const tick = () => {
      const now = new Date(), beat = still.matches ? 1000 : 250;
      const s = now.getSeconds() + Math.floor(now.getMilliseconds() / beat) * beat / 1000, m = now.getMinutes() + s / 60, h = (now.getHours() % 12) + m / 60;
      const style = hands.current?.style;
      style?.setProperty("--second", `${s * 6}deg`);
      style?.setProperty("--minute", `${m * 6}deg`);
      style?.setProperty("--hour", `${h * 30}deg`);
      timer = window.setTimeout(tick, beat - (Date.now() % beat));
    };
    tick();
    return () => clearTimeout(timer);
  }, [hands]);
}

export function WatchSection({ files = "/outcraft/watch" }: { files?: string }) {
  const stage = useRef<HTMLDivElement>(null), hands = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ size: 1, x: 0.5, y: 0.5 });
  const [film, setFilm] = useState(false);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [plain, setPlain] = useState(false);
  const [flood, setFlood] = useState(0);
  useTime(hands);

  // CSS decides where the watch sits; the effect draws it in exactly the same spot, under the hands.
  useEffect(() => {
    const measure = () => {
      const s = stage.current!.getBoundingClientRect(), h = hands.current!.getBoundingClientRect(), radius = h.width / 2;
      setPlace({
        size: radius * FRAME.height / Math.min(s.height, s.width / FRAME.aspect),
        x: (h.left + radius - s.left) / s.width,
        y: (h.top + radius - s.top) / s.height,
      });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(stage.current!);
    watch.observe(hands.current!);
    return () => watch.disconnect();
  }, []);

  // The photograph stays until the effect has the same picture to draw. The film is fetched last.
  useEffect(() => {
    let live = true;
    const picture = new Image();
    picture.crossOrigin = "anonymous";
    picture.src = `${files}/top.webp`;
    picture.decode().catch(() => {}).then(() => setTimeout(() => {
      if (!live) return;
      setReady(true);
      setFilm(!matchMedia("(prefers-reduced-motion: reduce)").matches);
    }, 250));
    return () => { live = false; };
  }, [files]);

  useEffect(() => {
    const to = open ? 1 : 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, last = performance.now();
    const step = (now: number) => {
      if (calm) return setFlood(to);
      const by = (now - last) / (open ? 1300 : 800);
      last = now;
      setFlood(f => (open ? Math.min(1, f + by * (0.35 + 1.3 * f)) : Math.max(0, f - by * (0.5 + f))));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const stop = setTimeout(() => cancelAnimationFrame(frame), 3500);
    return () => { cancelAnimationFrame(frame); clearTimeout(stop); };
  }, [open]);

  return (
    <section className="outcraft-section watch-section" data-flooded={(flood > 0.55 && !plain) || undefined} aria-labelledby="watch-title">
      <div className="watch-stage" ref={stage}>
        <img className="watch-photo" src={`${files}/top.webp`} alt="A steel watch with a plain white dial and a black strap" width={1804} height={3840} />
        <OriginalCanvas
          original={liquidCursorReveal}
          className="watch-liquid"
          style={{ opacity: ready && !plain ? 1 : 0 }}
          onReady={c => setPlain(c.fallback)}
          params={{
            source: "images", fit: "contain", top: `${files}/top.webp`, hidden: `${files}/${film ? "movement.mp4" : "movement.webp"}`,
            inset: FRAME.film / (FRAME.height * FRAME.aspect), ...place, open: flood,
            background: "#e3e6e8", behind: "#b3092c", trail: 1, brush: 0.17, linger: 1.7, wobble: 0.7, stretch: 0.5,
          }}
        />
        <div className="watch-hands" ref={hands} aria-hidden="true">
          {plain ? <img className="watch-movement" src={`${files}/movement.webp`} alt="" style={{ clipPath: `circle(${flood * 47}%)` }} /> : null}
          {["hour", "minute", "second"].map(name => <span key={name} data-hand={name}><img src={`${files}/${name}.webp`} alt="" /></span>)}
        </div>
      </div>
      <div className="watch-words">
        <h2 id="watch-title">It’s been running the whole time.</h2>
        <p>Twelve rubies, four beats a second, set to the time where you are. {plain ? "Open the case" : "Wipe the dial"} to see it work.</p>
        <button type="button" aria-pressed={open} onClick={() => setOpen(o => !o)}>{open ? "Close the case" : "Open the case"}</button>
      </div>
    </section>
  );
}
