"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { particleMorph } from "@outcraft/originals";
import { OriginalCanvas } from "@outcraft/react";
import { installCommand, shortInstall } from "@/lib/site";
import { CopyChip } from "./CopyButton";
import { Icon } from "./Icon";

export function Hero() {
  // Lift the particle form clear of the headline: further on tall screens.
  const [layout, setLayout] = useState({ offsetY: 0.3, size: 0.86 });
  useEffect(() => {
    const fit = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setLayout(portrait ? { offsetY: 0.5, size: 0.92 } : { offsetY: 0.4, size: 0.74 });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__work">
        <OriginalCanvas original={particleMorph} context="dedicated" params={{ text: "Outcraft / Good isn’t / good enough.", cycle: true, sequence: "text, torus-knot, dna, galaxy", interval: 4.5, ...layout }} />
        <div className="hero__copy">
          <div className="hero__lede">
            <h1 id="hero-title">Components AI can’t write.</h1>
            <p>Real-time effects (cursor swarms that build your page, liquid reveals, 3D fly-throughs, particles, cloth and glass) packaged as components you own, tune in the browser and hand to your coding agent.</p>
            <div className="hero__actions">
              <Link className="btn btn--cobalt" href="/originals">Explore the Originals <Icon name="arrow" /></Link>
              <CopyChip text={installCommand("particle-morph")} label="Copy install command">{shortInstall("particle-morph")}</CopyChip>
            </div>
          </div>
          <p className="hero__label">
            <strong>Particle Morph</strong>
            Up to 300,000 GPU particles<br />Words, then objects · press to skip
          </p>
        </div>
      </div>
    </section>
  );
}
