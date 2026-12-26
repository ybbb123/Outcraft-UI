"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ComponentType } from "react";

/** Each section is its own download, so a page carries only the ones on it. */
const LIVE: Record<string, ComponentType> = {
  watch: dynamic(() => import("@outcraft/sections/watch").then(m => m.WatchSection)),
  house: dynamic(() => import("@outcraft/sections/house").then(m => m.HouseSection)),
  "live-build": dynamic(() => import("@outcraft/sections/live-build").then(m => m.LiveBuildSection)),
  bass: dynamic(() => import("@outcraft/sections/bass").then(m => m.BassSection)),
  optician: dynamic(() => import("@outcraft/sections/optician").then(m => m.OpticianSection)),
  relaunch: dynamic(() => import("@outcraft/sections/relaunch").then(m => m.RelaunchSection)),
  festival: dynamic(() => import("@outcraft/sections/festival").then(m => m.FestivalSection)),
  trail: dynamic(() => import("@outcraft/sections/trail").then(m => m.TrailSection)),
};

/** The section itself, on its own page. */
export function SectionStage({ slug }: { slug: string }) {
  const Live = LIVE[slug]!;
  return <div className="stage" data-section={slug}><Live /></div>;
}

/** The same section on a wall with others: it loads as you approach and packs up once you are well past. */
export function HungSection({ slug }: { slug: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const el = host.current!;
    const come = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { setHeight(undefined); setNear(true); } }, { rootMargin: "110% 0px" });
    // Its height stays behind, so nothing on the page moves when it goes.
    const go = new IntersectionObserver(([e]) => { if (!e!.isIntersecting) { setHeight(el.offsetHeight); setNear(false); } }, { rootMargin: "320% 0px" });
    come.observe(el); go.observe(el);
    return () => { come.disconnect(); go.disconnect(); };
  }, []);
  const Live = LIVE[slug]!;
  return <div ref={host} className="stage stage--hung" data-section={slug} style={height ? { height } : undefined}>{near ? <Live /> : null}</div>;
}
