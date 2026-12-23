"use client";
import Link from "next/link";
import { useState } from "react";
import { getOriginal } from "@outcraft/originals";
import { OriginalCanvas } from "@outcraft/react";
import { COST_LABEL, installCommand, shortInstall, studioHref } from "@/lib/site";
import { CopyChip } from "./CopyButton";
import { Icon } from "./Icon";

const titleCase = (s: string) => s.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase()).trim();

/** One exhibited work: a live Original on a dark plate with its gallery wall label. */
export function Plate({ slug, light = false, hint, preset: start }: { slug: string; light?: boolean; hint?: string; preset?: string }) {
  const original = getOriginal(slug)!;
  const presets = Object.keys(original.presets);
  const [preset, setPreset] = useState(start ?? presets[0]!);
  const params = original.presets[preset];

  return (
    <article className="plate" aria-labelledby={`${slug}-title`}>
      <div className={`plate__work${light ? " plate__work--light" : ""}`}>
        <OriginalCanvas original={original} params={{ ...defaultsOf(original), ...params } as never} context="auto" />
        {hint ? <p className="plate__hint">{hint}</p> : null}
      </div>
      <div className="label reveal">
        <div className="label__title">
          <h3 id={`${slug}-title`}>{original.name}</h3>
          <p>{original.tagline}</p>
        </div>
        <div className="label__body">
          <p>{original.description}</p>
          <div className="pills" role="group" aria-label={`${original.name} presets`}>
            {presets.map(name => (
              <button key={name} type="button" className="pill" aria-pressed={name === preset} onClick={() => setPreset(name)}>
                {titleCase(name)}
              </button>
            ))}
          </div>
        </div>
        <div className="label__specs">
          <dl className="specs">
            <dt>Medium</dt><dd>{original.medium}</dd>
            <dt>Responds to</dt><dd>{original.tags.interaction.join(", ")}</dd>
            <dt>GPU load</dt><dd>{COST_LABEL[original.cost]}</dd>
            <dt>Parameters</dt><dd className="tabular">{Object.keys(original.schema).length} tunable, {presets.length} presets</dd>
          </dl>
          <div className="label__actions">
            <Link className="btn btn--sm" href={studioHref(slug, preset)}>Open in Studio <Icon name="arrow" /></Link>
            <CopyChip light text={installCommand(slug)} label="Copy install command">{shortInstall(slug)}</CopyChip>
          </div>
        </div>
      </div>
    </article>
  );
}

function defaultsOf(original: { schema: Record<string, { default: unknown }> }) {
  const out: Record<string, unknown> = {};
  for (const [k, p] of Object.entries(original.schema)) out[k] = p.default;
  return out;
}
