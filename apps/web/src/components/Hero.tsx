"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { particleMorph } from "@outcraft/originals";
import { OriginalCanvas } from "@outcraft/react";
import { CopyChip } from "./CopyButton";
import { Icon } from "./Icon";

/** Black, and the words. Scrolling lets go of them, and the paper of the gallery slides up over what is left. */
export function Hero() {
  const [portrait, setPortrait] = useState(false);
  const [scatter, setScatter] = useState(0);
  useEffect(() => {
    const fit = () => setPortrait(window.innerHeight > window.innerWidth);
    const scroll = () => {
      const t = Math.max(0, Math.min(1, window.scrollY / (window.innerHeight * 0.85)));
      setScatter(Math.round(t * t * (3 - 2 * t) * 40) / 40);
    };
    fit(); scroll();
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => { window.removeEventListener("resize", fit); window.removeEventListener("scroll", scroll); };
  }, []);
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__stage">
        <h1 id="hero-title" className="sr-only">Outcraft. Good isn’t good enough.</h1>
        <OriginalCanvas original={particleMorph} context="dedicated" params={{
          text: "Outcraft / Good isn’t\\ngood enough.", interval: 5.5, morphSpeed: 10, background: "#000000", dust: 0.02,
          size: portrait ? 1.04 : 0.98, offsetY: portrait ? 0.08 : 0.05, scatter,
        }} />
        <p className="hero__words" aria-hidden="true">Outcraft</p>
        {/* The paper covers these once you scroll, so keyboard focus brings them back into view. */}
        <div className="hero__copy" onFocus={() => { if (window.scrollY > window.innerHeight * 0.3) window.scrollTo({ top: 0 }); }} style={{ opacity: 1 - Math.min(1, scatter * 2.2) }}>
          <p>Interfaces worth stopping for.<br /><span>The part of your website people remember, with your own words and pictures.</span></p>
          <div className="hero__cta">
            <div className="hero__actions">
              <CopyChip text="npx outcraft@latest init" label="Copy install command">npx outcraft@latest init</CopyChip>
              <Link className="btn btn--paper" href="/sections">See the sections <Icon name="arrow" /></Link>
            </div>
            <p className="hero__then">Then add a section, like <code>npx outcraft add watch</code></p>
          </div>
        </div>
      </div>
    </section>
  );
}
