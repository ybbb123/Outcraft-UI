"use client";
import { cx, useControllable, useOcId } from "@outcraft/kit-core";
import { forwardRef } from "react";
import { useField } from "../field";
import "../base.css";
import "./style.css";

export interface CheckboxProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "value" | "defaultValue" | "defaultChecked"> {
  checked?: boolean | "indeterminate";
  defaultChecked?: boolean | "indeterminate";
  onCheckedChange?: (checked: boolean | "indeterminate") => void;
  /** Inline label rendered next to the box. */
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Submitted with forms when set. */
  name?: string;
  value?: string;
}

/** A checkbox whose tick draws itself; supports the indeterminate state. */
export const Checkbox = forwardRef<HTMLButtonElement, CheckboxProps>(function Checkbox(
  { checked, defaultChecked = false, onCheckedChange, label, description, name, value = "on", className, disabled, id, ...rest },
  ref,
) {
  const field = useField();
  const [state, setState] = useControllable(checked, defaultChecked, onCheckedChange);
  const inputId = useOcId("check", id ?? (label ? undefined : field?.id));
  const descId = description ? `${inputId}-desc` : undefined;
  const box = (
    <button
      ref={ref}
      type="button"
      role="checkbox"
      id={inputId}
      aria-checked={state === "indeterminate" ? "mixed" : state}
      aria-describedby={[descId, field?.describedBy].filter(Boolean).join(" ") || undefined}
      aria-invalid={field?.invalid || undefined}
      data-state={state === "indeterminate" ? "indeterminate" : state ? "checked" : "unchecked"}
      disabled={disabled ?? field?.disabled}
      className={cx("oc-checkbox oc-focus", !label && className)}
      onClick={() => setState(state === "indeterminate" ? true : !state)}
      {...rest}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path className="oc-checkbox__tick" d="M3.8 8.4l2.7 2.7 5.7-6.2" pathLength={1} />
        <path className="oc-checkbox__dash" d="M4.5 8h7" pathLength={1} />
      </svg>
      {name && <input type="hidden" name={name} value={state === true ? value : ""} />}
    </button>
  );
  if (!label) return box;
  return (
    <div className={cx("oc-choice", className)} data-disabled={disabled || undefined}>
      {box}
      <div className="oc-choice__text">
        <label htmlFor={inputId} className="oc-choice__label">{label}</label>
        {description && <p id={descId} className="oc-choice__desc">{description}</p>}
      </div>
    </div>
  );
});
export default Checkbox;
