"use client";
import { cx, Portal, mergeRefs, useAnchor, useGlide, useOcId, usePresence } from "@outcraft/kit-core";
import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { useActiveList } from "../_shared/useList";
import "../base.css";
import "./style.css";

export interface SlashCommand { name: string; description?: string; icon?: React.ReactNode }

export interface PromptInputProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Called with the trimmed text on Enter or the send button. */
  onSubmit: (text: string) => void;
  /** While true the send button becomes Stop. */
  busy?: boolean;
  onStop?: () => void;
  placeholder?: string;
  /** Commands offered when the text starts with "/". */
  commands?: SlashCommand[];
  /** Chips shown above the text, e.g. <Attachment/> elements. */
  attachments?: React.ReactNode;
  /** Controls on the left of the toolbar: model picker, attach button. */
  tools?: React.ReactNode;
  /** Shown on the right of the toolbar before the send button, e.g. a TokenMeter. */
  meta?: React.ReactNode;
  maxRows?: number;
  disabled?: boolean;
  className?: string;
}

/**
 * The composer for chat and agent UIs. Enter sends, Shift+Enter breaks the
 * line, IME composition is respected, "/" opens a command menu, the field grows
 * to `maxRows`, and Send turns into Stop while a response is streaming.
 */
export const PromptInput = forwardRef<HTMLTextAreaElement, PromptInputProps>(function PromptInput(
  { value, defaultValue = "", onValueChange, onSubmit, busy, onStop, placeholder = "Ask anything…", commands = [], attachments, tools, meta, maxRows = 10, disabled, className },
  ref,
) {
  const [inner, setInner] = useState(defaultValue);
  const text = value ?? inner;
  const set = (v: string) => { if (value === undefined) setInner(v); onValueChange?.(v); };
  const area = useRef<HTMLTextAreaElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const glide = useRef<HTMLSpanElement>(null);
  const rows = useRef<Array<HTMLDivElement | null>>([]);
  const id = useOcId("prompt");
  const [dismissed, setDismissed] = useState(false);

  const slash = /^\/(\S*)$/.exec(text);
  const matches = useMemo(() => (slash ? commands.filter(c => c.name.toLowerCase().startsWith(slash[1]!.toLowerCase())) : []), [slash?.[1], commands]); // eslint-disable-line react-hooks/exhaustive-deps
  const menuOpen = !!slash && matches.length > 0 && !dismissed;
  const nav = useActiveList(matches.map(m => ({ label: m.name })), { loop: true });
  const presence = usePresence<HTMLDivElement>(menuOpen);
  useAnchor(shell, pop, presence.mounted, { side: "top", align: "start", offset: 8 });
  useGlide(list, glide, menuOpen ? rows.current[nav.active] : null, { axis: "y" });
  useEffect(() => { nav.setActive(menuOpen ? 0 : -1); }, [menuOpen, matches.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!slash) setDismissed(false); }, [slash]);

  // Auto-grow up to maxRows.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const line = parseFloat(getComputedStyle(el).lineHeight) || 22;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, line * maxRows)}px`;
    el.style.overflowY = el.scrollHeight > line * maxRows ? "auto" : "hidden";
  }, [text, maxRows]);

  const submit = () => {
    const t = text.trim();
    if (!t || busy || disabled) return;
    onSubmit(t);
    set("");
  };
  const pick = (c: SlashCommand | undefined) => { if (c) { set(`/${c.name} `); area.current?.focus(); } };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (menuOpen) {
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(matches[nav.active]); return; }
      if (e.key === "Escape") { e.preventDefault(); setDismissed(true); return; }
      if (nav.onKeyDown(e)) return;
    }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
  };

  const canSend = text.trim().length > 0 && !disabled;
  return (
    <div ref={shell} className={cx("oc-prompt", className)} data-disabled={disabled || undefined} data-busy={busy || undefined}
      onPointerDown={e => { if (!(e.target as HTMLElement).closest("button,a,input,textarea,[role=combobox]")) { e.preventDefault(); area.current?.focus(); } }}>
      {attachments && <div className="oc-prompt__attachments">{attachments}</div>}
      <textarea
        ref={mergeRefs(ref, area)}
        rows={1}
        className="oc-prompt__field"
        placeholder={placeholder}
        value={text}
        disabled={disabled}
        aria-label={placeholder}
        aria-controls={menuOpen ? `${id}-cmds` : undefined}
        aria-activedescendant={menuOpen && nav.active >= 0 ? `${id}-cmd-${nav.active}` : undefined}
        aria-autocomplete={commands.length ? "list" : undefined}
        onChange={e => set(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className="oc-prompt__bar">
        <div className="oc-prompt__tools">{tools}</div>
        <div className="oc-prompt__meta">
          {meta}
          {busy ? (
            <button type="button" className="oc-prompt__send oc-focus" data-stop="" aria-label="Stop generating" onClick={onStop}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4.5" y="4.5" width="7" height="7" rx="1.5" fill="currentColor" /></svg>
            </button>
          ) : (
            <button type="button" className="oc-prompt__send oc-focus" aria-label="Send" disabled={!canSend} onClick={submit}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3m0 0L3.5 7.5M8 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          )}
        </div>
      </div>
      {presence.mounted && (
        <Portal>
          <div ref={mergeRefs(pop, presence.ref)} className="oc-pop oc-prompt__cmds">
            <div ref={list} role="listbox" id={`${id}-cmds`} aria-label="Commands" className="oc-list">
              <span ref={glide} className="oc-glide" aria-hidden="true" />
              {matches.map((c, i) => (
                <div key={c.name} ref={el => { rows.current[i] = el; }} id={`${id}-cmd-${i}`} role="option" aria-selected={i === nav.active}
                  className="oc-item" onPointerDown={e => e.preventDefault()} onPointerMove={() => nav.setActive(i)} onClick={() => pick(c)}>
                  {c.icon && <span className="oc-item__icon">{c.icon}</span>}
                  <span className="oc-item__label"><b className="oc-prompt__cmd">/{c.name}</b>{c.description && <span className="oc-item__desc">{c.description}</span>}</span>
                </div>
              ))}
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
});
export default PromptInput;
