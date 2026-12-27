"use client";
import Link from "next/link";
import { defaults, type Schema } from "@outcraft/core";
import { OriginalCanvas } from "@outcraft/react";
import { listed } from "@/lib/sections";
import { COST_LABEL, studioHref } from "@/lib/site";

const LIGHT = new Set(["optical-glass", "liquid-cursor-reveal", "cloth-banner", "ferrofluid"]);

/** The effects behind the sections, live and on their own. */
export function Explore() {
  return (
    <div className="gallery">
      {listed.map(o => {
        const first = Object.keys(o.presets)[0];
        const params = { ...defaults(o.schema as Schema), ...(first ? o.presets[first] : {}), ...o.presets["show reel"] };
        return (
          <Link key={o.slug} href={studioHref(o.slug)} className="card">
            <div className="card__work" style={LIGHT.has(o.slug) ? { background: "var(--mist)" } : undefined}>
              <OriginalCanvas original={o} params={params as never} context="shared" interactive />
            </div>
            <div className="card__meta">
              <div>
                <h2>{o.name} <span className="card__arrow" aria-hidden="true">→</span></h2>
                <p>{o.tagline}</p>
              </div>
              <span className="cost">{COST_LABEL[o.cost]} GPU load</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
