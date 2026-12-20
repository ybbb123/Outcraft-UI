"use client";
import { cx, useControllable, useOcId, useSpringValue } from "@outcraft/kit-core";
import { useRef, useState } from "react";
import { useField } from "../field";
import "../base.css";
import "./style.css";

export interface SliderProps {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** Fires once when the user lets go. */
  onValueCommit?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Format the value for the tooltip and aria-valuetext. */
  format?: (value: number) => string;
  /** Show the value above the thumb while dragging. */
  showValue?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
  name?: string;
}

const snap = (v: number, min: number, max: number, step: number) => {
  const s = Math.round((v - min) / step) * step + min;
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Math.min(max, Math.max(min, Number(s.toFixed(decimals))));
};

/** A slider whose thumb follows the pointer on a spring and accepts every key the ARIA pattern defines. */
export function Slider({ value, defaultValue, onValueChange, onValueCommit, min = 0, max = 100, step = 1, format = v => String(v), showValue = true, disabled, className, name, ...aria }: SliderProps) {
  const field = useField();
  const [current, setCurrent] = useControllable(value, defaultValue ?? min, onValueChange);
  const [dragging, setDragging] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const id = useOcId("slider", field?.id);
  const pct = max === min ? 0 : (current - min) / (max - min);

  useSpringValue(pct, p => root.current?.style.setProperty("--oc-slider", String(Math.min(1, Math.max(0, p)))), { stiffness: 900, damping: 60, mass: 1 });

  const fromPointer = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    const rtl = root.current?.closest<HTMLElement>("[dir]")?.dir === "rtl";
    let t = (clientX - r.left) / r.width;
    if (rtl) t = 1 - t;
    return snap(min + t * (max - min), min, max, step);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (disabled || e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    root.current?.querySelector<HTMLElement>("[role=slider]")?.focus();
    setDragging(true);
    setCurrent(fromPointer(e.clientX));
  };
  const onPointerMove = (e: React.PointerEvent) => { if (dragging) setCurrent(fromPointer(e.clientX)); };
  const onPointerUp = () => { if (dragging) { setDragging(false); onValueCommit?.(current); } };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const big = Math.max(step, (max - min) / 10);
    const rtl = root.current?.closest<HTMLElement>("[dir]")?.dir === "rtl";
    const map: Record<string, number> = {
      ArrowRight: rtl ? -step : step, ArrowUp: step, ArrowLeft: rtl ? step : -step, ArrowDown: -step,
      PageUp: big, PageDown: -big,
    };
    let next: number | undefined;
    if (e.key in map) next = snap(current + map[e.key]! * (e.shiftKey ? 10 : 1), min, max, step);
    else if (e.key === "Home") next = min;
    else if (e.key === "End") next = max;
    if (next === undefined) return;
    e.preventDefault();
    setCurrent(next);
    onValueCommit?.(next);
  };

  return (
    <div ref={root} className={cx("oc-slider", className)} data-dragging={dragging || undefined} data-disabled={disabled || undefined}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
      <div ref={track} className="oc-slider__track"><div className="oc-slider__fill" /></div>
      <div
        role="slider"
        id={id}
        tabIndex={disabled ? -1 : 0}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current}
        aria-valuetext={format(current)}
        aria-disabled={disabled || undefined}
        aria-label={aria["aria-label"]}
        aria-labelledby={aria["aria-label"] ? undefined : field?.labelId}
        aria-describedby={field?.describedBy}
        className="oc-slider__thumb"
        onKeyDown={onKeyDown}
      >
        {showValue && <span className="oc-slider__value" aria-hidden="true">{format(current)}</span>}
      </div>
      {name && <input type="hidden" name={name} value={current} />}
    </div>
  );
}
export default Slider;
