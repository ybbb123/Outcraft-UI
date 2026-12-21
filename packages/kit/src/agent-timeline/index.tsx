"use client";
import { cx } from "@outcraft/kit-core";
import { useEffect, useState } from "react";
import "../base.css";
import "../_shared/shared.css";
import "./style.css";

export interface AgentStep {
  id: string;
  title: React.ReactNode;
  detail?: React.ReactNode;
  status: "pending" | "running" | "done" | "error" | "skipped";
  startedAt?: number;
  durationMs?: number;
}

export interface AgentTimelineProps { steps: AgentStep[]; className?: string; "aria-label"?: string }

const fmt = (ms: number) => (ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`);

/** What an agent is doing, step by step. The rail fills as steps finish; the running step pulses and counts up. */
export function AgentTimeline({ steps, className, ...aria }: AgentTimelineProps) {
  const [now, setNow] = useState(0);
  const running = steps.some(s => s.status === "running");
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [running]);
  return (
    <ol className={cx("oc-timeline", className)} aria-label={aria["aria-label"] ?? "Agent steps"}>
      {steps.map(s => (
        <li key={s.id} className="oc-timeline__step" data-status={s.status} aria-current={s.status === "running" ? "step" : undefined}>
          <span className="oc-timeline__node" aria-hidden="true" />
          <div className="oc-timeline__text">
            <div className="oc-timeline__title">
              {s.title}
              <span className="oc-sr"> — {s.status}</span>
              {(s.status === "running" && s.startedAt) || s.durationMs !== undefined ? (
                <span className="oc-timeline__time">{s.status === "running" && s.startedAt ? fmt(Math.max(0, now - s.startedAt)) : fmt(s.durationMs!)}</span>
              ) : null}
            </div>
            {s.detail && <div className="oc-timeline__detail">{s.detail}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
export default AgentTimeline;
