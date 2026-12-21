"use client";
import { cx, move, useControllable, useGlide, useOcId } from "@outcraft/kit-core";
import { useRef } from "react";
import "../base.css";
import "./style.css";

export interface TabItem { value: string; label: React.ReactNode; content: React.ReactNode; disabled?: boolean; icon?: React.ReactNode }

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  "aria-label"?: string;
  /** "line" draws a gliding underline; "pill" a gliding chip. */
  variant?: "line" | "pill";
  /** Automatic activation (default) selects on arrow; manual waits for Enter or Space. */
  activation?: "automatic" | "manual";
  className?: string;
}

/** Tabs with roving focus and an indicator that glides on a spring. Panels keep their DOM so state survives switching. */
export function Tabs({ items, value, defaultValue, onValueChange, variant = "line", activation = "automatic", className, ...aria }: TabsProps) {
  const [current, setCurrent] = useControllable(value, defaultValue ?? items.find(i => !i.disabled)?.value ?? "", onValueChange);
  const list = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useOcId("tabs");
  const index = items.findIndex(i => i.value === current);
  useGlide(list, indicator, refs.current[index], { axis: variant === "line" ? "x" : "both" });

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const rtl = list.current?.closest<HTMLElement>("[dir]")?.dir === "rtl";
    const map: Record<string, number | "first" | "last"> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, Home: "first", End: "last" };
    const d = map[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const next = move(i, d, items.length, k => !!items[k]?.disabled);
    refs.current[next]?.focus();
    if (activation === "automatic") setCurrent(items[next]!.value);
  };

  return (
    <div className={cx("oc-tabs", className)} data-variant={variant}>
      <div ref={list} role="tablist" aria-label={aria["aria-label"]} className="oc-tabs__list">
        <span ref={indicator} className="oc-tabs__indicator" aria-hidden="true" />
        {items.map((t, i) => (
          <button key={t.value} ref={el => { refs.current[i] = el; }} type="button" role="tab" id={`${id}-tab-${i}`}
            aria-selected={i === index} aria-controls={`${id}-panel-${i}`} tabIndex={i === index ? 0 : -1} disabled={t.disabled}
            data-state={i === index ? "active" : "inactive"} className="oc-tabs__tab oc-focus"
            onClick={() => setCurrent(t.value)} onKeyDown={e => onKeyDown(e, i)}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>
      {items.map((t, i) => (
        <div key={t.value} role="tabpanel" id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} hidden={i !== index} tabIndex={0} className="oc-tabs__panel oc-focus">
          {t.content}
        </div>
      ))}
    </div>
  );
}
export default Tabs;
