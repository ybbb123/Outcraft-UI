"use client";
import { cx } from "@outcraft/kit-core";
import "../base.css";
import "./style.css";

export interface SuggestionsProps {
  items: Array<string | { label: string; prompt?: string; icon?: React.ReactNode }>;
  onSelect: (prompt: string) => void;
  "aria-label"?: string;
  className?: string;
}

/** Prompt starters. They rise in with a short stagger and scroll sideways on small screens. */
export function Suggestions({ items, onSelect, className, ...aria }: SuggestionsProps) {
  return (
    <div role="group" aria-label={aria["aria-label"] ?? "Suggestions"} className={cx("oc-suggest", className)}>
      {items.map((it, i) => {
        const s = typeof it === "string" ? { label: it } : it;
        return (
          <button key={s.label} type="button" className="oc-suggest__chip oc-focus" style={{ "--i": i } as React.CSSProperties} onClick={() => onSelect(s.prompt ?? s.label)}>
            {s.icon}{s.label}
          </button>
        );
      })}
    </div>
  );
}
export default Suggestions;
