"use client";
import { cx, useControllable, useOcId, useSpringValue } from "@outcraft/kit-core";
import { useRef, useState } from "react";
import { ChevronDown } from "../_shared/icons";
import "../base.css";
import "./style.css";

export interface AccordionItem { value: string; title: React.ReactNode; content: React.ReactNode; disabled?: boolean }

export interface AccordionProps {
  items: AccordionItem[];
  /** "single" keeps one open; "multiple" lets several stay open. */
  type?: "single" | "multiple";
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Heading level for the triggers, default 3. */
  level?: 2 | 3 | 4 | 5 | 6;
  className?: string;
}

/** Disclosure sections. Height animates on a spring from the measured content, so it never clips or jumps. */
export function Accordion({ items, type = "single", value, defaultValue = [], onValueChange, level = 3, className }: AccordionProps) {
  const [open, setOpen] = useControllable(value, defaultValue, onValueChange);
  const id = useOcId("acc");
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const toggle = (v: string) => {
    const isOpen = open.includes(v);
    setOpen(type === "single" ? (isOpen ? [] : [v]) : isOpen ? open.filter(x => x !== v) : [...open, v]);
  };
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const n = items.length;
    const target = { ArrowDown: (i + 1) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    refs.current[target]?.focus();
  };
  const H = `h${level}` as "h3";
  return (
    <div className={cx("oc-accordion", className)}>
      {items.map((item, i) => {
        const isOpen = open.includes(item.value);
        return (
          <div key={item.value} className="oc-accordion__item" data-state={isOpen ? "open" : "closed"}>
            <H className="oc-accordion__heading">
              <button ref={el => { refs.current[i] = el; }} type="button" id={`${id}-t${i}`} aria-expanded={isOpen} aria-controls={`${id}-p${i}`}
                disabled={item.disabled} className="oc-accordion__trigger oc-focus" onClick={() => toggle(item.value)} onKeyDown={e => onKeyDown(e, i)}>
                <span>{item.title}</span>
                <ChevronDown className="oc-accordion__chevron" />
              </button>
            </H>
            <Panel id={`${id}-p${i}`} labelledBy={`${id}-t${i}`} open={isOpen}>{item.content}</Panel>
          </div>
        );
      })}
    </div>
  );
}

function Panel({ id, labelledBy, open, children }: { id: string; labelledBy: string; open: boolean; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [initiallyOpen] = useState(open);
  useSpringValue(open ? 1 : 0, p => {
    const o = outer.current, n = inner.current;
    if (!o || !n) return;
    if (open || p > 0.001) o.hidden = false;
    const h = n.offsetHeight;
    o.style.height = p >= 0.999 && open ? "auto" : `${Math.max(0, p) * h}px`;
    o.style.opacity = String(Math.min(1, Math.max(0, p * 1.4)));
    if (p <= 0.001 && !open) o.hidden = true;
  }, { stiffness: 380, damping: 36, mass: 1 });
  return (
    <div ref={outer} id={id} role="region" aria-labelledby={labelledBy} className="oc-accordion__panel" hidden={!initiallyOpen}>
      <div ref={inner} className="oc-accordion__content">{children}</div>
    </div>
  );
}
export default Accordion;
