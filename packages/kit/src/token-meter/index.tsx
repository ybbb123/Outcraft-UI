"use client";
import { cx, useSpringValue } from "@outcraft/kit-core";
import { useRef } from "react";
import { Tooltip } from "../tooltip";
import "../base.css";
import "./style.css";

export interface TokenMeterProps {
  used: number;
  limit: number;
  /** "ring" is compact for toolbars; "bar" shows numbers inline. */
  variant?: "ring" | "bar";
  /** Fraction at which the meter warns, default 0.8. */
  warnAt?: number;
  label?: string;
  className?: string;
}

const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}K` : String(n));

/** Context window usage. Springs to new values; turns amber past `warnAt` and red when full. */
export function TokenMeter({ used, limit, variant = "ring", warnAt = 0.8, label = "Context used", className }: TokenMeterProps) {
  const ratio = limit > 0 ? Math.min(1, used / limit) : 0;
  const tone = ratio >= 1 ? "danger" : ratio >= warnAt ? "warning" : "normal";
  const el = useRef<HTMLDivElement>(null);
  useSpringValue(ratio, v => el.current?.style.setProperty("--oc-meter", String(Math.max(0, v))), { stiffness: 160, damping: 22, mass: 1 });
  const text = `${compact(used)} of ${compact(limit)} tokens`;
  const meter = (
    <div ref={el} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used} aria-valuetext={`${Math.round(ratio * 100)}% · ${text}`}
      className={cx("oc-meter", className)} data-variant={variant} data-tone={tone} tabIndex={variant === "ring" ? 0 : undefined}>
      {variant === "ring" ? (
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" className="oc-meter__track" /><circle cx="10" cy="10" r="8" pathLength={1} className="oc-meter__value" /></svg>
      ) : (
        <>
          <div className="oc-meter__row"><span>{label}</span><span className="oc-meter__num">{text}</span></div>
          <div className="oc-meter__bar"><div className="oc-meter__fill" /></div>
        </>
      )}
    </div>
  );
  return variant === "ring" ? <Tooltip content={`${Math.round(ratio * 100)}% · ${text}`}>{meter}</Tooltip> : meter;
}
export default TokenMeter;
