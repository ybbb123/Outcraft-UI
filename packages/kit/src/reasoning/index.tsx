"use client";
import { cx, useOcId, useSpringValue } from "@outcraft/kit-core";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "../_shared/icons";
import "../base.css";
import "./style.css";

export interface ReasoningProps {
  /** The model's reasoning text or any content. */
  children: React.ReactNode;
  /** True while the model is still thinking. */
  thinking?: boolean;
  /** Seconds spent thinking; measured automatically when omitted. */
  duration?: number;
  /** Open while thinking, collapse when done (default true). */
  autoCollapse?: boolean;
  className?: string;
}

/** Collapsible reasoning trace. While thinking, the label shimmers and the body streams; when done it folds away to "Thought for 6s". */
export function Reasoning({ children, thinking = false, duration, autoCollapse = true, className }: ReasoningProps) {
  const [open, setOpen] = useState(thinking);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef<number | null>(thinking ? performance.now() : null);
  const id = useOcId("reason");
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (thinking) { started.current ??= performance.now(); setOpen(true); return; }
    if (started.current !== null) setElapsed((performance.now() - started.current) / 1000);
    if (autoCollapse) setOpen(false);
  }, [thinking, autoCollapse]);

  useSpringValue(open ? 1 : 0, p => {
    const o = outer.current, n = inner.current;
    if (!o || !n) return;
    o.style.height = p >= 0.999 && open ? "auto" : `${Math.max(0, p) * n.offsetHeight}px`;
    o.style.opacity = String(Math.max(0, Math.min(1, p)));
  }, { stiffness: 320, damping: 34, mass: 1 });

  const secs = Math.max(1, Math.round(duration ?? elapsed));
  return (
    <div className={cx("oc-reasoning", className)} data-thinking={thinking || undefined}>
      <button type="button" className="oc-reasoning__toggle oc-focus" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="oc-reasoning__label">{thinking ? "Thinking" : `Thought for ${secs}s`}</span>
        <ChevronDown className="oc-reasoning__chevron" />
      </button>
      <div ref={outer} id={id} className="oc-reasoning__panel" aria-busy={thinking || undefined}>
        <div ref={inner} className="oc-reasoning__body">{children}</div>
      </div>
    </div>
  );
}
export default Reasoning;
