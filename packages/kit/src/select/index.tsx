"use client";
import { cx, Portal, mergeRefs, useAnchor, useControllable, useDismiss, useGlide, useOcId, usePresence } from "@outcraft/kit-core";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "../_shared/icons";
import { scrollIntoList, useActiveList } from "../_shared/useList";
import { useField } from "../field";
import "../base.css";
import "./style.css";

export interface SelectOption { value: string; label: string; description?: string; icon?: React.ReactNode; disabled?: boolean }
export interface SelectGroup { label: string; options: SelectOption[] }

export interface SelectProps {
  options: Array<SelectOption | SelectGroup>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  "aria-label"?: string;
  name?: string;
  className?: string;
}

const isGroup = (o: SelectOption | SelectGroup): o is SelectGroup => "options" in o;

/**
 * The dropdown done properly: opens on click, Enter, Space or arrows; typeahead
 * jumps by label; the highlight glides between rows; the list grows out of the
 * trigger and caps itself to the space available; the chosen row is in view on
 * open; Escape and Tab close and return focus.
 */
export function Select({ options, value, defaultValue, onValueChange, placeholder = "Select…", disabled, size = "md", name, className, ...aria }: SelectProps) {
  const field = useField();
  const [current, setCurrent] = useControllable<string | undefined>(value, defaultValue, v => v !== undefined && onValueChange?.(v));
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const glide = useRef<HTMLSpanElement>(null);
  const rows = useRef<Array<HTMLDivElement | null>>([]);
  const id = useOcId("select", field?.id);
  const flat = useMemo(() => options.flatMap(o => (isGroup(o) ? o.options : [o])), [options]);
  const nav = useActiveList(flat, { typeahead: true, loop: false });
  const selected = flat.findIndex(o => o.value === current);
  const presence = usePresence<HTMLDivElement>(open);
  useAnchor(trigger, pop, presence.mounted, { side: "bottom", align: "start", offset: 6, matchWidth: true });
  useDismiss(pop, open, () => setOpen(false), { ignore: [trigger] });
  useGlide(list, glide, open ? rows.current[nav.active] : null, { axis: "y" });

  useEffect(() => {
    if (!open) return;
    const start = selected >= 0 ? selected : flat.findIndex(o => !o.disabled);
    nav.setActive(start);
    requestAnimationFrame(() => scrollIntoList(rows.current[start]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => { if (open) scrollIntoList(rows.current[nav.active]); }, [nav.active, open]);

  const choose = (i: number) => {
    const o = flat[i];
    if (!o || o.disabled) return;
    setCurrent(o.value);
    setOpen(false);
    trigger.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); setOpen(true); }
      else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
        // Closed typeahead changes the value directly, like a native select.
        nav.onKeyDown(e);
      }
      return;
    }
    if (e.key === "Enter" || (e.key === " " && !nav.typing())) { e.preventDefault(); choose(nav.active); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    nav.onKeyDown(e);
  };

  // Closed typeahead: commit the matched option.
  useEffect(() => {
    if (!open && nav.active >= 0 && flat[nav.active] && flat[nav.active]!.value !== current && document.activeElement === trigger.current) setCurrent(flat[nav.active]!.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.active]);

  const label = flat[selected];
  let index = -1;
  const renderOption = (o: SelectOption) => {
    const i = ++index;
    const isSel = i === selected;
    return (
      <div key={o.value} ref={el => { rows.current[i] = el; }} id={`${id}-opt-${i}`} role="option" aria-selected={isSel} aria-disabled={o.disabled || undefined}
        data-active={i === nav.active || undefined} className="oc-item oc-select__option"
        onPointerMove={() => { if (!o.disabled && nav.active !== i) nav.setActive(i); }}
        onClick={() => choose(i)}>
        {o.icon && <span className="oc-item__icon">{o.icon}</span>}
        <span className="oc-item__label">{o.label}{o.description && <span className="oc-item__desc">{o.description}</span>}</span>
        <Check className="oc-item__check" style={{ visibility: isSel ? "visible" : "hidden" }} />
      </div>
    );
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && nav.active >= 0 ? `${id}-opt-${nav.active}` : undefined}
        aria-label={aria["aria-label"]}
        aria-labelledby={aria["aria-label"] ? undefined : field ? `${field.labelId} ${id}` : undefined}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        disabled={disabled ?? field?.disabled}
        data-size={size}
        data-placeholder={!label || undefined}
        data-open={open || undefined}
        className={cx("oc-select oc-focus", className)}
        onClick={() => setOpen(!open)}
        onKeyDown={onKeyDown}
      >
        {label?.icon && <span className="oc-item__icon">{label.icon}</span>}
        <span className="oc-select__value">{label?.label ?? placeholder}</span>
        <ChevronDown className="oc-select__chevron" />
      </button>
      {name && <input type="hidden" name={name} value={current ?? ""} />}
      {presence.mounted && (
        <Portal>
          <div ref={mergeRefs(pop, presence.ref)} className="oc-pop oc-select__pop">
            <div ref={list} role="listbox" id={`${id}-list`} aria-labelledby={field?.labelId} aria-label={aria["aria-label"]} className="oc-list" tabIndex={-1}>
              <span ref={glide} className="oc-glide" aria-hidden="true" />
              {options.map((o, gi) => isGroup(o) ? (
                <div role="group" key={`g${gi}`} aria-labelledby={`${id}-g${gi}`}>
                  {gi > 0 && <div className="oc-sep" role="separator" />}
                  <div className="oc-group-label" id={`${id}-g${gi}`}>{o.label}</div>
                  {o.options.map(renderOption)}
                </div>
              ) : renderOption(o))}
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}
export default Select;
