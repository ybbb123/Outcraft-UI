"use client";
import { cx, prefersReducedMotion } from "@outcraft/kit-core";
import { useEffect, useRef, useState } from "react";
import "../base.css";
import "./style.css";

export interface StreamingTextProps {
  /** The full text received so far. Grow it as tokens arrive. */
  text: string;
  /** True while more text may arrive; shows the caret. */
  streaming?: boolean;
  /** Base reveal speed in characters per second; it speeds up when a backlog builds. */
  speed?: number;
  className?: string;
  /** Render the revealed text yourself (e.g. markdown). Defaults to plain text with line breaks kept. */
  render?: (visible: string) => React.ReactNode;
  onRevealed?: () => void;
}

/**
 * Reveals streamed text at a steady, readable cadence regardless of how bursty
 * the network is. A backlog drains faster (proportionally), so the reveal never
 * falls far behind, and the newest characters fade in rather than pop.
 */
export function StreamingText({ text, streaming = false, speed = 90, className, render, onRevealed }: StreamingTextProps) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? text.length : 0));
  const pos = useRef(shown);
  const target = useRef(text.length);
  const live = useRef(streaming);
  target.current = text.length;
  live.current = streaming;

  useEffect(() => {
    if (prefersReducedMotion()) { pos.current = text.length; setShown(text.length); return; }
    if (pos.current > text.length) pos.current = text.length; // text was replaced
    let frame = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const backlog = target.current - pos.current;
      if (backlog > 0) {
        // Drain a backlog in about 0.6 s, never slower than `speed`.
        const rate = Math.max(speed, backlog / 0.6);
        pos.current = Math.min(target.current, pos.current + rate * dt);
        setShown(Math.floor(pos.current));
        frame = requestAnimationFrame(tick);
      } else if (!live.current) onRevealed?.();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, speed, onRevealed]);

  const visible = text.slice(0, shown);
  // The newest characters ramp up in opacity, so the edge of the text reads like ink, not a typewriter.
  const tailLen = Math.min(12, visible.length);
  const settled = visible.slice(0, visible.length - tailLen), tail = visible.slice(visible.length - tailLen);
  const done = !streaming && shown >= text.length;
  return (
    <div className={cx("oc-stream", className)} data-streaming={!done || undefined} aria-live="off">
      {render ? render(visible) : <>{settled}{done ? tail : [...tail].map((c, i) => <span key={i} style={{ opacity: 0.25 + (0.75 * (i + 1)) / tailLen }}>{c}</span>)}</>}
      {!done && <span className="oc-stream__caret" aria-hidden="true" />}
      <span className="oc-sr" aria-live="polite">{done ? text : ""}</span>
    </div>
  );
}
export default StreamingText;
