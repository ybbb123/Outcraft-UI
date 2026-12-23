"use client";
import { globalStats, mount, resolve, type Schema } from "@outcraft/core";
import { getOriginal, originals } from "@outcraft/originals";
import { OriginalCanvas } from "@outcraft/react";
import { useEffect, useRef, useState } from "react";

/**
 * /lab?o=<slug>[&preset=name] one Original, full screen; add &tall to let its own content set the height
 * /lab?harness[&cycles=N] quality harness: fps + mount/update/dispose leak test for every Original.
 * The harness result is exposed as window.__outcraftProfile for automated runs.
 */
type Row = { slug: string; fps: number; p95FrameMs: number; liveDuring: number; leaked: number; domLeft: number; cycles: number; error?: string };

const total = (s: ReturnType<typeof globalStats>) => s.textures + s.targets + s.programs + s.buffers + s.geometries;
const frames = (n: number) => new Promise<number[]>(done => {
  const times: number[] = [];
  let last = performance.now();
  const tick = (t: number) => { times.push(t - last); last = t; if (times.length < n) requestAnimationFrame(tick); else done(times); };
  requestAnimationFrame(tick);
});

function randomParams(schema: Schema) {
  const out: Record<string, unknown> = {};
  for (const [k, p] of Object.entries(schema)) if (p.type === "number") out[k] = p.min + Math.random() * (p.max - p.min);
  return resolve(schema, out);
}

let started = false; // StrictMode runs effects twice in dev; two overlapping runs would skew the counts.

function Harness({ cycles }: { cycles: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("Starting…");

  useEffect(() => {
    if (started) return;
    started = true;
    (async () => {
      const results: Row[] = [];
      for (const original of originals) {
        setStatus(`Profiling ${original.name}…`);
        const baseline = total(globalStats());
        const row: Row = { slug: original.slug, fps: 0, p95FrameMs: 0, liveDuring: 0, leaked: 0, domLeft: 0, cycles };
        // DOM-driven Originals borrow and restyle elements; after dispose the host must be exactly as it was.
        const snapshot = () => `${host.current!.getAttribute("style") ?? ""}|${host.current!.innerHTML}`;
        const before = snapshot();
        try {
          for (let i = 0; i < cycles; i++) {
            const c = mount(host.current!, original, { context: "dedicated", quality: "high", onError: e => { row.error ??= String(e); } });
            await frames(i === 0 ? 150 : 3).then(times => {
              if (i !== 0) return;
              const sample = times.slice(30).sort((a, b) => a - b);
              row.fps = Math.round(1000 / (sample.reduce((a, b) => a + b, 0) / sample.length));
              row.p95FrameMs = Math.round(sample[Math.floor(sample.length * 0.95)]! * 10) / 10;
            });
            c.set(randomParams(original.schema as Schema) as never);
            await frames(2);
            row.liveDuring = Math.max(row.liveDuring, total(globalStats()) - baseline);
            c.dispose();
          }
          await frames(2);
          row.leaked = total(globalStats()) - baseline;
          if (snapshot() !== before) row.domLeft = host.current!.querySelectorAll("*").length || 1;
        } catch (e) {
          row.error = String(e);
        }
        results.push(row);
        setRows([...results]);
      }
      const profile = { at: new Date().toISOString(), userAgent: navigator.userAgent, dpr: devicePixelRatio, cycles, originals: results };
      (window as unknown as { __outcraftProfile: unknown }).__outcraftProfile = profile;
      setStatus(results.every(r => r.leaked === 0 && r.domLeft === 0 && !r.error) ? "Done. No leaks." : "Done. Problems found.");
    })();
  }, [cycles]);

  return (
    <div className="wrap" style={{ paddingTop: 40, paddingBottom: 80 }}>
      <h1 style={{ fontSize: "var(--step-3)", marginBottom: 8 }}>Quality harness</h1>
      <p style={{ color: "var(--stone)", marginBottom: 24 }} aria-live="polite">{status}</p>
      <div ref={host} style={{ position: "relative", width: 960, maxWidth: "100%", aspectRatio: "16 / 9", borderRadius: 14, overflow: "hidden", background: "var(--plate)" }} />
      <table className="prose" style={{ marginTop: 24, maxWidth: "none", width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Original", "FPS", "p95 frame", "Live GPU objects", "Leaked after " + cycles + " cycles", "DOM left behind"].map(h => <th key={h} style={{ textAlign: "left", padding: "8px 12px 8px 0" }}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.slug}>
              <td style={{ padding: "8px 12px 8px 0" }}>{r.slug}</td>
              <td>{r.fps}</td><td>{r.p95FrameMs} ms</td><td>{r.liveDuring}</td>
              <td style={{ color: r.leaked || r.error ? "#c62828" : undefined }}>{r.error ?? r.leaked}</td>
              <td style={{ color: r.domLeft ? "#c62828" : undefined }}>{r.domLeft}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Lab() {
  const [mode, setMode] = useState<{ slug?: string; preset?: string; harness?: number; tall?: boolean } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    setMode(q.has("harness") ? { harness: Math.max(1, Math.min(200, Number(q.get("cycles")) || 20)) } : { slug: q.get("o") ?? "particle-morph", preset: q.get("preset") ?? undefined, tall: q.has("tall") });
  }, []);
  if (!mode) return null;
  if (mode.harness) return <Harness cycles={mode.harness} />;
  const original = getOriginal(mode.slug!);
  if (!original) return null;
  return <OriginalCanvas original={original} preset={mode.preset} style={mode.tall ? undefined : { height: "100vh" }} onError={e => console.error(e)} />;
}
