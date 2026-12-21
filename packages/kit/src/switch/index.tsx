"use client";
import { cx, useControllable, useOcId } from "@outcraft/kit-core";
import { forwardRef } from "react";
import { useField } from "../field";
import "../base.css";
import "../checkbox/style.css";
import "./style.css";

export interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "value" | "defaultValue" | "defaultChecked"> {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  size?: "sm" | "md";
  name?: string;
}

/** On/off switch. The thumb stretches while pressed and lands on a spring. */
export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { checked, defaultChecked = false, onCheckedChange, label, description, size = "md", name, className, disabled, id, ...rest },
  ref,
) {
  const field = useField();
  const [on, setOn] = useControllable(checked, defaultChecked, onCheckedChange);
  const switchId = useOcId("switch", id ?? (label ? undefined : field?.id));
  const descId = description ? `${switchId}-desc` : undefined;
  const control = (
    <button
      ref={ref}
      type="button"
      role="switch"
      id={switchId}
      aria-checked={on}
      aria-describedby={[descId, field?.describedBy].filter(Boolean).join(" ") || undefined}
      data-state={on ? "checked" : "unchecked"}
      data-size={size}
      disabled={disabled ?? field?.disabled}
      className={cx("oc-switch oc-focus", !label && className)}
      onClick={() => setOn(!on)}
      {...rest}
    >
      <span className="oc-switch__thumb" />
      {name && <input type="hidden" name={name} value={on ? "on" : ""} />}
    </button>
  );
  if (!label) return control;
  return (
    <div className={cx("oc-choice oc-choice--switch", className)} data-disabled={disabled || undefined}>
      <div className="oc-choice__text">
        <label htmlFor={switchId} className="oc-choice__label">{label}</label>
        {description && <p id={descId} className="oc-choice__desc">{description}</p>}
      </div>
      {control}
    </div>
  );
});
export default Switch;
