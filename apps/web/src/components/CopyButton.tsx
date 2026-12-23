"use client";
import { useState, type ReactNode } from "react";
import { Icon } from "./Icon";

/** Fires after anything is copied: the one moment the site may ask for a star. */
export const COPIED_EVENT = "outcraft:copied";

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    window.dispatchEvent(new Event(COPIED_EVENT));
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    if (ok) window.dispatchEvent(new Event(COPIED_EVENT));
    return ok;
  }
}

export function useCopy() {
  const [copied, setCopied] = useState(false);
  return {
    copied,
    copy: async (text: string) => {
      if (await copyText(text)) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
    },
  };
}

/** A pill that shows a command and copies it. */
export function CopyChip({ text, label, light = false, children }: { text: string; label?: string; light?: boolean; children?: ReactNode }) {
  const { copied, copy } = useCopy();
  return (
    <button type="button" className={`chip${light ? " chip--light" : ""}`} onClick={() => copy(text)} title={text}>
      <span className="sr-only">{label ?? "Copy command"}: </span>
      <span className="chip__text">{children ?? text}</span>
      <span className="chip__icon"><Icon name={copied ? "check" : "copy"} /></span>
      <span className="sr-only" aria-live="polite">{copied ? "Copied" : ""}</span>
    </button>
  );
}

export function CopyButton({ text, label, className = "btn btn--sm btn--ghost" }: { text: string; label: string; className?: string }) {
  const { copied, copy } = useCopy();
  return (
    <button type="button" className={className} onClick={() => copy(text)}>
      <Icon name={copied ? "check" : "copy"} />
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
