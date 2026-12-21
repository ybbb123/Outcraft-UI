"use client";
import { cx, move, useControllable, useOcId } from "@outcraft/kit-core";
import { useRef } from "react";
import { useField } from "../field";
import "../base.css";
import "../checkbox/style.css";
import "./style.css";

export interface RadioOption { value: string; label: React.ReactNode; description?: React.ReactNode; disabled?: boolean }

export interface RadioGroupProps {
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Accessible name when there is no Field label. */
  "aria-label"?: string;
  orientation?: "vertical" | "horizontal";
  name?: string;
  disabled?: boolean;
  className?: string;
}

/** Radio group with roving focus: Tab enters once, arrows move and select. */
export function RadioGroup({ options, value, defaultValue, onValueChange, orientation = "vertical", name, disabled, className, ...aria }: RadioGroupProps) {
  const field = useField();
  const [current, setCurrent] = useControllable<string | undefined>(value, defaultValue, v => v !== undefined && onValueChange?.(v));
  const id = useOcId("radio");
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const isDisabled = (i: number) => !!(disabled || options[i]?.disabled);
  const selected = options.findIndex(o => o.value === current);
  const tabStop = selected >= 0 ? selected : move(-1, "first", options.length, isDisabled);

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const delta = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    const rtl = (e.currentTarget as HTMLElement).closest<HTMLElement>("[dir]")?.dir === "rtl" && (e.key === "ArrowLeft" || e.key === "ArrowRight");
    const next = move(i, rtl ? -delta : delta, options.length, isDisabled);
    refs.current[next]?.focus();
    setCurrent(options[next]!.value);
  };

  return (
    <div role="radiogroup" aria-labelledby={aria["aria-label"] ? undefined : field?.labelId} aria-label={aria["aria-label"]} aria-describedby={field?.describedBy} id={field?.id} aria-orientation={orientation} className={cx("oc-radio-group", className)} data-orientation={orientation}>
      {options.map((o, i) => {
        const itemId = `${id}-${i}`;
        const checked = o.value === current;
        return (
          <div key={o.value} className="oc-choice" data-disabled={isDisabled(i) || undefined}>
            <button
              ref={el => { refs.current[i] = el; }}
              type="button"
              role="radio"
              id={itemId}
              aria-checked={checked}
              aria-describedby={o.description ? `${itemId}-desc` : undefined}
              data-state={checked ? "checked" : "unchecked"}
              tabIndex={i === tabStop ? 0 : -1}
              disabled={isDisabled(i)}
              className="oc-radio oc-focus"
              onClick={() => setCurrent(o.value)}
              onKeyDown={e => onKeyDown(e, i)}
            />
            <div className="oc-choice__text">
              <label htmlFor={itemId} className="oc-choice__label">{o.label}</label>
              {o.description && <p id={`${itemId}-desc`} className="oc-choice__desc">{o.description}</p>}
            </div>
          </div>
        );
      })}
      {name && <input type="hidden" name={name} value={current ?? ""} />}
    </div>
  );
}
export default RadioGroup;
