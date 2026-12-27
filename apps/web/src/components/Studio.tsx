"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { decodeParams, defaults, diff, encodeParams, type Controller, type Param, type Schema } from "@outcraft/core";
import { getOriginal } from "@outcraft/originals";
import { Select } from "@outcraft/kit";
import { OriginalCanvas } from "@outcraft/react";
import { sectionHref, sections } from "@/lib/sections";
import { COST_DETAIL, componentName, installCommand, SITE_URL } from "@/lib/site";
import { CopyButton, useCopy } from "./CopyButton";
import { Icon } from "./Icon";

type Values = Record<string, unknown>;
type Tab = "react" | "vanilla" | "preset" | "agent";
const ACRONYMS = new Set(["dna", "svg", "rgb", "obj", "glb"]);
const titleCase = (s: string) => ACRONYMS.has(s) ? s.toUpperCase() : s.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase()).trim();

export function Studio({ slug }: { slug: string }) {
  const original = getOriginal(slug)!;
  const home = sections.find(s => s.effect === slug);
  const schema = original.schema as Schema;
  const [values, setValues] = useState<Values>(() => defaults(schema));
  const [preset, setPreset] = useState<string | null>(Object.keys(original.presets)[0] ?? null);
  const [tab, setTab] = useState<Tab>("react");
  const [playing, setPlaying] = useState(true);
  const controller = useRef<Controller<Schema> | null>(null);
  const share = useCopy();

  // Hydrate from ?p= (encoded params) or ?preset= once on the client.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const encoded = q.get("p");
    const named = q.get("preset");
    if (encoded) { setValues(decodeParams(schema, encoded)); setPreset(null); }
    else if (named && original.presets[named]) applyPreset(named);
    else { const first = Object.keys(original.presets)[0]; if (first) applyPreset(first); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // Keep the URL shareable without adding history entries.
  useEffect(() => {
    const encoded = encodeParams(schema, values as never);
    const query = preset ? `?preset=${encodeURIComponent(preset)}` : encoded ? `?p=${encoded}` : "";
    const t = setTimeout(() => history.replaceState(null, "", `${location.pathname}${query}`), 250);
    return () => clearTimeout(t);
  }, [values, schema, preset]);

  function applyPreset(name: string) {
    setValues({ ...defaults(schema), ...original.presets[name] });
    setPreset(name);
  }

  const set = useCallback((key: string, value: unknown) => {
    setValues(v => ({ ...v, [key]: value }));
    setPreset(null);
  }, []);

  function randomize() {
    const next: Values = { ...values };
    for (const [key, param] of Object.entries(schema)) {
      if (param.advanced) continue;
      if (param.type === "number") {
        const t = 0.15 + Math.random() * 0.7;
        const raw = param.min + (param.max - param.min) * t;
        const step = param.step ?? 0.01;
        next[key] = Math.round(raw / step) * step;
      }
    }
    setValues(next);
    setPreset(null);
  }

  const changed = useMemo(() => diff(schema, values as never) as Values, [schema, values]);
  const groups = useMemo(() => {
    const map = new Map<string, [string, Param][]>();
    for (const [key, param] of Object.entries(schema)) {
      const g = param.advanced ? "__advanced" : param.group ?? "Settings";
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push([key, param]);
    }
    return [...map.entries()];
  }, [schema]);

  const code = useMemo(() => exportCode(tab, original, changed), [tab, original, changed]);
  const shareUrl = () => `${SITE_URL}/originals/${slug}${preset ? `?preset=${encodeURIComponent(preset)}` : Object.keys(changed).length ? `?p=${encodeParams(schema, values as never)}` : ""}`;

  return (
    <div className="studio">
      <section className="studio__stage" aria-label={`${original.name} live preview`}
        style={{ background: typeof values.background === "string" && !values.transparent ? values.background : original.fallback }}>
        <OriginalCanvas original={original} params={values as never} context="dedicated" paused={!playing} controllerRef={controller} />
        <div className="studio__stagebar">
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="glassbtn" onClick={() => setPlaying(p => !p)} aria-pressed={!playing}>
              <Icon name={playing ? "pause" : "play"} /><span className="glassbtn__label">{playing ? "Pause" : "Play"}</span>
            </button>
            <button type="button" className="glassbtn" onClick={randomize}><Icon name="shuffle" /><span className="glassbtn__label">Randomize</span></button>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="glassbtn" onClick={async () => {
              const blob = await controller.current?.snapshot();
              if (!blob) return;
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = `${slug}.png`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 2000);
            }}><Icon name="camera" /><span className="glassbtn__label">Snapshot</span></button>
            <button type="button" className="glassbtn" onClick={() => share.copy(shareUrl())}>
              <Icon name={share.copied ? "check" : "link"} /><span className="glassbtn__label" aria-live="polite">{share.copied ? "Link copied" : "Share"}</span>
            </button>
          </div>
        </div>
      </section>

      <aside className="panel" aria-label="Controls">
        <div className="panel__head">
          <h1>{original.name}</h1>
          <p>{original.tagline} {home ? <Link href={sectionHref(home.slug)} style={{ color: "var(--stone)" }}>See it in a finished section</Link> : <Link href="/sections" style={{ color: "var(--stone)" }}>See the finished sections</Link>}</p>
          <div className="pills" role="group" aria-label="Presets" style={{ marginTop: 6 }}>
            {Object.keys(original.presets).map(name => (
              <button key={name} type="button" className="pill" aria-pressed={preset === name} onClick={() => applyPreset(name)}>{titleCase(name)}</button>
            ))}
          </div>
        </div>

        <div className="panel__scroll">
          {groups.filter(([g]) => g !== "__advanced").map(([group, entries]) => (
            <div className="group" key={group}>
              <h2>{group}</h2>
              {entries.map(([key, param]) => <Control key={key} id={key} param={param} value={values[key]} onChange={v => set(key, v)} />)}
            </div>
          ))}
          {groups.some(([g]) => g === "__advanced") ? (
            <details className="disclosure">
              <summary>Advanced</summary>
              {groups.find(([g]) => g === "__advanced")![1].map(([key, param]) => <Control key={key} id={key} param={param} value={values[key]} onChange={v => set(key, v)} />)}
            </details>
          ) : null}
          <div className="group">
            <h2>Production notes</h2>
            <p style={{ fontSize: "0.86rem", color: "var(--stone)", marginBottom: 8 }}>{COST_DETAIL[original.cost]}</p>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.86rem", color: "var(--graphite)", display: "grid", gap: 6 }}>
              {original.guidance.notes.map(n => <li key={n}>{n}</li>)}
            </ul>
          </div>
        </div>

        <div className="export">
          <div className="tabs" role="tablist" aria-label="Export format">
            {(["react", "vanilla", "preset", "agent"] as Tab[]).map(t => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
                {{ react: "React", vanilla: "Vanilla", preset: "Preset", agent: "Agent prompt" }[t]}
              </button>
            ))}
          </div>
          <pre tabIndex={0} className="code code--light" role="tabpanel"><code>{code}</code></pre>
          <div className="export__actions">
            <CopyButton text={installCommand(slug)} label="Install command" className="btn btn--sm btn--ghost" />
            <CopyButton text={code} label={tab === "agent" ? "Copy prompt" : "Copy code"} className="btn btn--sm btn--cobalt" />
          </div>
        </div>
      </aside>
    </div>
  );
}

function Control({ id, param, value, onChange }: { id: string; param: Param; value: unknown; onChange(v: unknown): void }) {
  const label = param.label ?? titleCase(id);
  const inputId = `ctl-${id}`;
  const help = param.description ? <span className="sr-only">{param.description}</span> : null;
  switch (param.type) {
    case "number": {
      const n = Number(value);
      const pct = ((n - param.min) / (param.max - param.min)) * 100;
      const digits = (param.step ?? 0.01) >= 1 ? 0 : (param.step ?? 0.01) >= 0.1 ? 1 : 2;
      return (
        <div className="control" title={param.description}>
          <div className="control__row"><label htmlFor={inputId}>{label}</label><span className="control__value">{n.toFixed(digits)}{param.unit ?? ""}</span></div>
          <input id={inputId} className="range" type="range" min={param.min} max={param.max} step={param.step ?? 0.01} value={n}
            style={{ ["--p" as string]: `${pct}%` }} onChange={e => onChange(Number(e.target.value))} aria-describedby={param.description ? `${inputId}-d` : undefined} />
          {param.description ? <span id={`${inputId}-d`} className="sr-only">{param.description}</span> : null}
        </div>
      );
    }
    case "color":
      return (
        <div className="control">
          <div className="control__row">
            <label htmlFor={inputId}>{label}</label>
            <span className="color"><code>{String(value)}</code><input id={inputId} type="color" value={String(value)} onChange={e => onChange(e.target.value)} /></span>
          </div>
        </div>
      );
    case "boolean":
      return (
        <div className="control" title={param.description}>
          <div className="control__row" style={{ alignItems: "center" }}>
            <span id={`${inputId}-l`}>{label}</span>
            <button type="button" role="switch" className="switch" aria-checked={Boolean(value)} aria-labelledby={`${inputId}-l`} onClick={() => onChange(!value)} />
          </div>
          {help}
        </div>
      );
    case "select":
      return (
        <div className="control" title={param.description}>
          <div className="control__row"><span id={`${inputId}-l`}>{label}</span></div>
          {param.options.length > 5 ? (
            <Select aria-label={label} size="sm" className="control__select" value={String(value)} onValueChange={onChange}
              options={param.options.map(o => ({ value: o, label: titleCase(o).replace(/-(\w)/g, (_, c: string) => ` ${c.toUpperCase()}`) }))} />
          ) : (
            <div className="segmented" role="group" aria-labelledby={`${inputId}-l`}>
              {param.options.map(o => <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)}>{titleCase(o)}</button>)}
            </div>
          )}
          {help}
        </div>
      );
    case "text":
    case "image":
      return (
        <div className="control">
          <div className="control__row"><label htmlFor={inputId}>{label}</label></div>
          <input id={inputId} className="text-input" type={param.type === "image" ? "url" : "text"} value={String(value)}
            placeholder={param.type === "image" ? "https://… (CORS-enabled image)" : undefined}
            maxLength={param.type === "text" ? param.maxLength : undefined} onChange={e => onChange(e.target.value)} />
          {param.description ? <p style={{ fontSize: "0.78rem", color: "var(--stone)" }}>{param.description}</p> : null}
        </div>
      );
    case "vec2": {
      const [x, y] = value as [number, number];
      return (
        <div className="control">
          <div className="control__row"><span>{label}</span><span className="control__value">{x.toFixed(2)}, {y.toFixed(2)}</span></div>
          <input className="range" type="range" aria-label={`${label} x`} min={param.min} max={param.max} step={0.01} value={x} onChange={e => onChange([Number(e.target.value), y])} />
          <input className="range" type="range" aria-label={`${label} y`} min={param.min} max={param.max} step={0.01} value={y} onChange={e => onChange([x, Number(e.target.value)])} />
        </div>
      );
    }
  }
}

function jsxValue(v: unknown) {
  if (typeof v === "string") return JSON.stringify(v);
  return `{${JSON.stringify(v)}}`;
}

function exportCode(tab: Tab, original: ReturnType<typeof getOriginal> & {}, changed: Values) {
  const name = componentName(original);
  const engine = original.slug.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  const entries = Object.entries(changed);
  if (tab === "react") {
    const props = entries.map(([k, v]) => `      ${k}=${jsxValue(v)}`).join("\n");
    return `// ${installCommand(original.slug)}
import { ${name} } from "@/components/outcraft/${original.slug}";

export function Hero() {
  return (
    <${name}
      style={{ height: "100svh" }}${props ? `\n${props}` : ""}
    />
  );
}`;
  }
  if (tab === "vanilla") {
    const params = JSON.stringify(changed, null, 2).replace(/\n/g, "\n  ");
    return `import { mount } from "@/lib/outcraft/core";
import { ${engine} } from "@/components/outcraft/${original.slug}/engine";

const controller = mount(document.querySelector("#hero"), ${engine}, {
  params: ${params},
});

// controller.set({ … })  ·  controller.pause()  ·  controller.dispose()`;
  }
  if (tab === "preset") {
    return JSON.stringify({ $schema: `${SITE_URL}/r/preset.schema.json`, original: original.slug, version: original.version, params: changed }, null, 2);
  }
  return `Add the Outcraft "${original.name}" Original to this project.

1. Install it: ${installCommand(original.slug)}
2. Render <${name} /> from "@/components/outcraft/${original.slug}" inside a container with an explicit height.
3. Use exactly these params (everything else stays at its default):
${JSON.stringify(changed, null, 2)}

Guidance from Outcraft:
- ${original.guidance.summary}
${original.guidance.notes.map(n => `- ${n}`).join("\n")}
Avoid: ${original.guidance.avoid.join("; ")}.
The canvas is decorative (aria-hidden); keep real text content in the DOM.`;
}
