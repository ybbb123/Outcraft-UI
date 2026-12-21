"use client";
import { cx, mergeRefs, useControllable, useIsoLayoutEffect, useOcId } from "@outcraft/kit-core";
import { createContext, forwardRef, useContext, useRef } from "react";
import { Close } from "../_shared/icons";
import "../base.css";
import "./style.css";

interface FieldCtx { id: string; labelId: string; describedBy?: string; invalid: boolean; required?: boolean; disabled?: boolean }
const FieldContext = createContext<FieldCtx | null>(null);
export const useField = () => useContext(FieldContext);

export interface FieldProps {
  label: React.ReactNode;
  hint?: React.ReactNode;
  /** Error message; marks the control invalid and is announced. */
  error?: React.ReactNode;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  children: React.ReactNode;
}

/** Label, hint and error wired to one control by id and aria-describedby. */
export function Field({ label, hint, error, required, disabled, id, className, children }: FieldProps) {
  const base = useOcId("field", id);
  const hintId = hint ? `${base}-hint` : undefined;
  const errorId = error ? `${base}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <FieldContext.Provider value={{ id: base, labelId: `${base}-label`, describedBy, invalid: !!error, required, disabled }}>
      <div className={cx("oc-field", className)} data-invalid={!!error || undefined} data-disabled={disabled || undefined}>
        <label className="oc-field__label" id={`${base}-label`} htmlFor={base}>
          {label}
          {required && <span className="oc-field__req" aria-hidden="true">*</span>}
        </label>
        {children}
        {error ? <p className="oc-field__error" id={errorId} role="alert">{error}</p> : hint ? <p className="oc-field__hint" id={hintId}>{hint}</p> : null}
      </div>
    </FieldContext.Provider>
  );
}

function useFieldProps<T extends { id?: string; disabled?: boolean; required?: boolean }>(props: T) {
  const field = useField();
  return {
    id: props.id ?? field?.id,
    disabled: props.disabled ?? field?.disabled,
    required: props.required ?? field?.required,
    "aria-invalid": field?.invalid || undefined,
    "aria-describedby": field?.describedBy,
  };
}

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "prefix" | "size"> {
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  /** Shows a clear button when there is a value. */
  clearable?: boolean;
  onValueChange?: (value: string) => void;
  size?: "sm" | "md" | "lg";
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { prefix, suffix, clearable, onValueChange, className, size = "md", value, defaultValue, onChange, ...rest },
  ref,
) {
  const inner = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useControllable<string>(value as string | undefined, (defaultValue as string) ?? "", onValueChange);
  const a11y = useFieldProps(rest);
  return (
    <div className={cx("oc-input oc-focus-within", className)} data-size={size} data-disabled={a11y.disabled || undefined} data-invalid={a11y["aria-invalid"]} onPointerDown={e => { if (e.target === e.currentTarget) { e.preventDefault(); inner.current?.focus(); } }}>
      {prefix && <span className="oc-input__affix">{prefix}</span>}
      <input
        ref={mergeRefs(ref, inner)}
        className="oc-input__control"
        value={current}
        onChange={e => { setCurrent(e.target.value); onChange?.(e); }}
        {...rest}
        {...a11y}
      />
      {clearable && current && !a11y.disabled && (
        <button type="button" className="oc-input__clear" aria-label="Clear" onClick={() => { setCurrent(""); inner.current?.focus(); }}>
          <Close width={14} height={14} />
        </button>
      )}
      {suffix && <span className="oc-input__affix">{suffix}</span>}
    </div>
  );
});

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Grow with content up to this many rows, default 12. */
  maxRows?: number;
  onValueChange?: (value: string) => void;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { maxRows = 12, rows = 3, className, onValueChange, value, defaultValue, onChange, ...rest },
  ref,
) {
  const inner = useRef<HTMLTextAreaElement>(null);
  const [current, setCurrent] = useControllable<string>(value as string | undefined, (defaultValue as string) ?? "", onValueChange);
  const a11y = useFieldProps(rest);
  useIsoLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    const line = parseFloat(cs.lineHeight) || 20;
    const chrome = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    el.style.height = "auto";
    const border = el.offsetHeight - el.clientHeight;
    el.style.height = `${Math.min(el.scrollHeight + border, line * maxRows + chrome)}px`;
    el.style.overflowY = el.scrollHeight + border > line * maxRows + chrome ? "auto" : "hidden";
  }, [current, maxRows]);
  return (
    <textarea
      ref={mergeRefs(ref, inner)}
      rows={rows}
      className={cx("oc-textarea oc-focus", className)}
      value={current}
      onChange={e => { setCurrent(e.target.value); onChange?.(e); }}
      {...rest}
      {...a11y}
    />
  );
});
