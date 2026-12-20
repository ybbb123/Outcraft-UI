"use client";
import {
  Avatar, AvatarGroup, Badge, Button, Card, CardBody, CardFooter, CardHeader, Checkbox, Field, Input, Menu, PromptInput,
  SegmentedControl, Select, Slider, Switch, Tabs, toast, TokenMeter, Tooltip,
} from "@outcraft/kit";
import { useEffect, useMemo, useState } from "react";
import { CopyButton } from "../CopyButton";

interface Theme { base: "light" | "dark"; accent: string; radius: number; neutral: "neutral" | "warm" | "cool"; density: "compact" | "regular" | "comfy"; font: "geist" | "system" | "serif" }

const DEFAULT: Theme = { base: "light", accent: "#315bff", radius: 10, neutral: "neutral", density: "regular", font: "geist" };
const SWATCHES = [
  ["Cobalt", "#315bff"], ["Violet", "#7c4dff"], ["Emerald", "#0f9f6e"], ["Tangerine", "#f2600c"], ["Rose", "#e5326b"], ["Graphite", "#3a3a3c"],
] as const;
const NEUTRALS = {
  light: { neutral: ["#f6f6f5", "#ededec"], warm: ["#f7f5f0", "#eeeae2"], cool: ["#f3f5f8", "#e8ecf2"] },
  dark: { neutral: ["#1d1d1f", "#27272a"], warm: ["#201e1b", "#2b2824"], cool: ["#1a1d22", "#242931"] },
} as const;
const FONTS = {
  geist: 'var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif',
  system: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  serif: 'ui-serif, "Iowan Old Style", "Palatino Linotype", Georgia, serif',
} as const;

/** Relative luminance, to pick readable text on the accent. */
function luminance(hex: string) {
  const v = hex.replace("#", "").match(/../g)?.map(h => parseInt(h, 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) ?? [0, 0, 0];
  return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;
}

export function tokens(t: Theme): Record<string, string> {
  const dark = t.base === "dark";
  const [s2, s3] = NEUTRALS[t.base][t.neutral];
  const h = { compact: 32, regular: 36, comfy: 42 }[t.density];
  return {
    "--oc-accent": t.accent,
    "--oc-accent-ink": `color-mix(in oklab, ${t.accent} ${dark ? "70%, white" : "82%, black"})`,
    "--oc-accent-tint": `color-mix(in oklab, ${t.accent} ${dark ? "18%" : "10%"}, ${dark ? "transparent" : "white"})`,
    "--oc-on-accent": luminance(t.accent) > 0.45 ? "#101010" : "#ffffff",
    "--oc-surface-2": s2,
    "--oc-surface-3": s3,
    "--oc-radius-sm": `${Math.round(t.radius * 0.7)}px`,
    "--oc-radius": `${t.radius}px`,
    "--oc-radius-lg": `${Math.round(t.radius * 1.6)}px`,
    "--oc-control-h": `${h}px`,
    "--oc-font": FONTS[t.font],
  };
}

function css(t: Theme) {
  const body = Object.entries(tokens(t)).map(([k, v]) => `  ${k}: ${v};`).join("\n");
  return `/* Outcraft Kit theme. Load after kit/base.css. */\n[data-oc-theme="${t.base}"]${t.base === "light" ? ", :root" : ""} {\n${body}\n}\n`;
}

const encode = (t: Theme) => btoa(JSON.stringify(t)).replace(/=+$/, "");
function decode(s: string): Theme | null {
  try { const t = JSON.parse(atob(s)); return t && typeof t.accent === "string" && /^#[0-9a-f]{6}$/i.test(t.accent) ? { ...DEFAULT, ...t } : null; } catch { return null; }
}

export function Remix() {
  const [t, setT] = useState<Theme>(DEFAULT);
  const set = <K extends keyof Theme>(k: K, v: Theme[K]) => setT(prev => ({ ...prev, [k]: v }));
  // Read the theme from the link once, then keep the link in step. Writing waits
  // for the read, or a fresh mount would overwrite a shared link with the default.
  const [ready, setReady] = useState(false);
  useEffect(() => { const d = decode(location.hash.slice(1)); if (d) setT(d); setReady(true); }, []);
  useEffect(() => { if (ready) history.replaceState(null, "", `#${encode(t)}`); }, [t, ready]);
  const vars = useMemo(() => tokens(t), [t]);
  const output = css(t);

  const download = () => {
    const url = URL.createObjectURL(new Blob([output], { type: "text/css" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "outcraft-theme.css" });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="remix">
      <aside className="remix__panel" aria-label="Theme controls">
        <div className="remix__group">
          <h2>Base</h2>
          <SegmentedControl block aria-label="Base" value={t.base} onValueChange={v => set("base", v as Theme["base"])} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
        </div>
        <div className="remix__group">
          <h2 id="accent-label">Accent</h2>
          <div className="remix__swatches" role="radiogroup" aria-labelledby="accent-label">
            {SWATCHES.map(([name, hex]) => (
              <button key={hex} type="button" role="radio" aria-checked={t.accent.toLowerCase() === hex} aria-label={name} className="remix__swatch" style={{ background: hex }} onClick={() => set("accent", hex)} />
            ))}
            <label className="remix__swatch remix__swatch--custom" title="Custom colour">
              <span className="sr-only">Custom accent colour</span>
              <input type="color" value={t.accent} onChange={e => set("accent", e.target.value)} />
            </label>
          </div>
        </div>
        <div className="remix__group">
          <h2>Corners</h2>
          <Slider aria-label="Corner radius" min={0} max={20} value={t.radius} onValueChange={v => set("radius", v)} format={v => `${v}px`} showValue />
        </div>
        <div className="remix__group">
          <h2>Neutrals</h2>
          <SegmentedControl block aria-label="Neutrals" value={t.neutral} onValueChange={v => set("neutral", v as Theme["neutral"])} options={[{ value: "neutral", label: "Neutral" }, { value: "warm", label: "Warm" }, { value: "cool", label: "Cool" }]} />
        </div>
        <div className="remix__group">
          <h2>Density</h2>
          <SegmentedControl block aria-label="Density" value={t.density} onValueChange={v => set("density", v as Theme["density"])} options={[{ value: "compact", label: "Compact" }, { value: "regular", label: "Regular" }, { value: "comfy", label: "Comfy" }]} />
        </div>
        <div className="remix__group">
          <h2>Type</h2>
          <SegmentedControl block aria-label="Typeface" value={t.font} onValueChange={v => set("font", v as Theme["font"])} options={[{ value: "geist", label: "Geist" }, { value: "system", label: "System" }, { value: "serif", label: "Serif" }]} />
        </div>
        <div className="remix__export">
          <pre tabIndex={0} className="code code--light"><code>{output}</code></pre>
          <div className="remix__export-actions">
            <CopyButton text={output} label="Copy CSS" className="btn btn--sm" />
            <button type="button" className="btn btn--sm btn--ghost" onClick={download}>Download</button>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => setT(DEFAULT)}>Reset</button>
          </div>
          <p className="muted">The link in your address bar keeps this theme. Share it.</p>
        </div>
      </aside>

      <section className="remix__preview" data-oc-theme={t.base} style={vars as React.CSSProperties} aria-label="Preview">
        <Preview />
      </section>
    </div>
  );
}

function Preview() {
  const [notify, setNotify] = useState(true);
  return (
    <div className="remix__app">
      <Card className="remix__settings">
        <CardHeader title="Project settings" description="Changes save as you go." />
        <CardBody>
          <Tabs aria-label="Settings" items={[
            { value: "general", label: "General", content: (
              <div className="remix__form">
                <Field label="Project name"><Input defaultValue="Northwind launch" clearable /></Field>
                <Field label="Region" hint="Where builds run."><Select defaultValue="fra" options={[{ value: "sfo", label: "San Francisco" }, { value: "iad", label: "Washington, D.C." }, { value: "fra", label: "Frankfurt" }, { value: "hnd", label: "Tokyo" }]} /></Field>
                <Switch label="Email me when a build fails" checked={notify} onCheckedChange={setNotify} />
                <Checkbox label="Preview deployments for every branch" defaultChecked />
                <div>
                  <p className="remix__label">Build concurrency</p>
                  <Slider aria-label="Build concurrency" min={1} max={8} defaultValue={3} showValue />
                </div>
              </div>
            ) },
            { value: "members", label: "Members", content: (
              <div className="remix__members">
                {[["Ada Lovelace", "Owner"], ["Alan Turing", "Editor"], ["Grace Hopper", "Viewer"]].map(([n, r]) => (
                  <div key={n} className="remix__member"><Avatar name={n!} size={28} /><span>{n}</span><Badge tone={r === "Owner" ? "accent" : "neutral"}>{r}</Badge></div>
                ))}
              </div>
            ) },
          ]} />
        </CardBody>
        <CardFooter>
          <Menu trigger={<Button variant="ghost">More</Button>} items={[{ label: "Duplicate", shortcut: "⌘D", onSelect: () => toast("Duplicated") }, { label: "Transfer…", onSelect: () => {} }, { type: "separator" }, { label: "Delete project", danger: true, onSelect: () => toast.error("Not today") }]} />
          <div style={{ display: "flex", gap: 8 }}>
            <Button variant="secondary">Cancel</Button>
            <Button variant="primary" onClick={() => toast.success("Saved", { description: "Your settings are live." })}>Save</Button>
          </div>
        </CardFooter>
      </Card>
      <div className="remix__side">
        <Card>
          <CardBody>
            <div className="remix__status">
              <div><Badge tone="success" dot="live">Live</Badge><p>Production</p></div>
              <AvatarGroup people={[{ name: "Ada Lovelace" }, { name: "Alan Turing" }, { name: "Grace Hopper" }]} size={26} />
            </div>
            <div className="remix__row">
              <SegmentedControl size="sm" aria-label="Range" defaultValue="7d" options={[{ value: "24h", label: "24h" }, { value: "7d", label: "7d" }, { value: "30d", label: "30d" }]} />
              <Tooltip content="Deploys this week"><Badge tone="accent">+12%</Badge></Tooltip>
            </div>
            <div style={{ marginTop: 18 }}><TokenMeter variant="bar" used={88_000} limit={200_000} /></div>
          </CardBody>
        </Card>
        <PromptInput onSubmit={text => toast(`Sent: ${text}`)} placeholder="Ask the project…" />
      </div>
    </div>
  );
}
