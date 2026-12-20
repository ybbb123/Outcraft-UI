"use client";
import { cx, move, useControllable, useGlide, useOcId } from "@outcraft/kit-core";
import { useRef } from "react";
import "../base.css";
import "./style.css";

export interface SegmentedOption { value: string; label: React.ReactNode; icon?: React.ReactNode; disabled?: boolean; "aria-label"?: string }

export interface SegmentedControlProps {
  options: SegmentedOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  "aria-label": string;
  size?: "sm" | "md";
  /** Stretch segments to fill the width. */
  block?: boolean;
  className?: string;
}

/** Single choice from a few options; the thumb glides between segments on a spring. */
export function SegmentedControl({ options, value, defaultValue, onValueChange, size = "md", block, className, ...aria }: SegmentedControlProps) {
  const [current, setCurrent] = useControllable(value, defaultValue ?? options[0]?.value ?? "", onValueChange);
  const container = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const index = options.findIndex(o => o.value === current);
  const id = useOcId("seg");
  useGlide(container, thumb, refs.current[index], { axis: "x" });

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const rtl = container.current?.closest<HTMLElement>("[dir]")?.dir === "rtl";
    const map: Record<string, number | "first" | "last"> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, Home: "first", End: "last" };
    const d = map[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const next = move(i, d, options.length, k => !!options[k]?.disabled);
    refs.current[next]?.focus();
    setCurrent(options[next]!.value);
  };

  return (
    <div ref={container} role="radiogroup" aria-label={aria["aria-label"]} className={cx("oc-segmented", className)} data-size={size} data-block={block || undefined}>
      <span ref={thumb} className="oc-segmented__thumb" aria-hidden="true" />
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={el => { refs.current[i] = el; }}
          id={`${id}-${i}`}
          type="button"
          role="radio"
          aria-checked={i === index}
          aria-label={o["aria-label"]}
          tabIndex={i === index || (index < 0 && i === 0) ? 0 : -1}
          disabled={o.disabled}
          data-state={i === index ? "on" : "off"}
          className="oc-segmented__item oc-focus"
          onClick={() => setCurrent(o.value)}
          onKeyDown={e => onKeyDown(e, i)}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
export default SegmentedControl;
