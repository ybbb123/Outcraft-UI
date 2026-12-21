"use client";
import { cx, useOcId } from "@outcraft/kit-core";
import { useEffect, useState } from "react";
import { Check, ChevronDown, Close } from "../_shared/icons";
import "../base.css";
import "../_shared/shared.css";
import "./style.css";

export type ToolStatus = "pending" | "running" | "done" | "error";

export interface ToolCallProps {
  /** Tool name, e.g. "search_web". */
  name: string;
  /** Short human description, e.g. "Searching for “ferrofluid shader”". */
  title?: React.ReactNode;
  status: ToolStatus;
  /** Arguments; objects are pretty-printed. */
  input?: unknown;
  /** Result or error; objects are pretty-printed. */
  output?: unknown;
  /** Start time (ms epoch) for the live elapsed counter. */
  startedAt?: number;
  /** Final duration in ms, shown when done. */
  durationMs?: number;
  defaultOpen?: boolean;
  className?: string;
}

const pretty = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v, null, 2));
const fmt = (ms: number) => (ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)}s`);

/** A tool invocation with live status, elapsed time and collapsible input and output. */
export function ToolCall({ name, title, status, input, output, startedAt, durationMs, defaultOpen = false, className }: ToolCallProps) {
  const [open, setOpen] = useState(defaultOpen);
  // Starts at startedAt so the server and first client render agree ("0ms").
  const [now, setNow] = useState(() => startedAt ?? 0);
  const id = useOcId("tool");
  useEffect(() => {
    if (status !== "running" || !startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [status, startedAt]);
  const time = status === "running" && startedAt ? fmt(Math.max(0, now - startedAt)) : durationMs !== undefined ? fmt(durationMs) : null;
  const label = { pending: "Queued", running: "Running", done: "Done", error: "Failed" }[status];

  return (
    <div className={cx("oc-tool", className)} data-status={status}>
      <button type="button" className="oc-tool__head oc-focus" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="oc-tool__status" aria-hidden="true">
          {status === "running" && <svg viewBox="0 0 16 16" className="oc-spin"><path d="M8 2a6 6 0 1 1-6 6" /></svg>}
          {status === "done" && <Check />}
          {status === "error" && <Close />}
        </span>
        <span className="oc-tool__title">{title ?? <code>{name}</code>}</span>
        <span className="oc-sr">{label}</span>
        {time && <span className="oc-tool__time">{time}</span>}
        <ChevronDown className="oc-tool__chevron" />
      </button>
      <div id={id} className="oc-tool__body" hidden={!open}>
        {title && <div className="oc-tool__name"><code>{name}</code></div>}
        {input !== undefined && <section><h4 className="oc-tool__label">Input</h4><pre className="oc-tool__code">{pretty(input)}</pre></section>}
        {output !== undefined && <section><h4 className="oc-tool__label">{status === "error" ? "Error" : "Output"}</h4><pre className="oc-tool__code" data-error={status === "error" || undefined}>{pretty(output)}</pre></section>}
      </div>
    </div>
  );
}
export default ToolCall;
