"use client";
import { announce, cx, useOcId } from "@outcraft/kit-core";
import { useRef, useState } from "react";
import { Close } from "../_shared/icons";
import "../base.css";
import "./style.css";

export interface DropZoneProps {
  onFiles: (files: File[]) => void;
  /** e.g. "image/*,.pdf" */
  accept?: string;
  multiple?: boolean;
  /** Max size per file in bytes. */
  maxSize?: number;
  disabled?: boolean;
  children?: React.ReactNode;
  className?: string;
}

const matches = (file: File, accept?: string) => !accept || accept.split(",").map(s => s.trim()).some(a =>
  a.startsWith(".") ? file.name.toLowerCase().endsWith(a.toLowerCase()) : a.endsWith("/*") ? file.type.startsWith(a.slice(0, -1)) : file.type === a);

/** Drop files or press to browse. Rejections are explained, not silently dropped. */
export function DropZone({ onFiles, accept, multiple = true, maxSize, disabled, children, className }: DropZoneProps) {
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const id = useOcId("drop");

  const take = (list: FileList | null) => {
    if (!list) return;
    const files = [...list].slice(0, multiple ? undefined : 1);
    const bad = files.filter(f => !matches(f, accept) || (maxSize && f.size > maxSize));
    const good = files.filter(f => !bad.includes(f));
    const msg = bad.length ? `${bad.length} file${bad.length > 1 ? "s" : ""} skipped: ${bad.map(f => (maxSize && f.size > maxSize ? `${f.name} is too large` : `${f.name} is not an accepted type`)).join(", ")}` : null;
    setError(msg);
    if (msg) announce(msg, "assertive");
    if (good.length) { onFiles(good); announce(`${good.length} file${good.length > 1 ? "s" : ""} added`); }
  };

  return (
    <div className={cx("oc-drop", className)} data-over={over || undefined} data-disabled={disabled || undefined}
      onDragEnter={e => { e.preventDefault(); if (!disabled && ++depth.current === 1) setOver(true); }}
      onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = disabled ? "none" : "copy"; }}
      onDragLeave={() => { if (--depth.current === 0) setOver(false); }}
      onDrop={e => { e.preventDefault(); depth.current = 0; setOver(false); if (!disabled) take(e.dataTransfer.files); }}>
      <button type="button" className="oc-drop__button oc-focus" disabled={disabled} onClick={() => input.current?.click()} aria-describedby={error ? `${id}-err` : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="oc-drop__icon"><path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></svg>
        {children ?? <><span className="oc-drop__title">Drop files or <u>browse</u></span><span className="oc-drop__hint">{accept ? accept.replaceAll(",", ", ") : "Any file"}{maxSize ? ` · up to ${Math.round(maxSize / 1_048_576)} MB` : ""}</span></>}
      </button>
      <input ref={input} type="file" hidden accept={accept} multiple={multiple} onChange={e => { take(e.target.files); e.target.value = ""; }} />
      {error && <p id={`${id}-err`} className="oc-drop__error">{error}</p>}
    </div>
  );
}

export interface AttachmentProps { name: string; size?: number; preview?: string; progress?: number; onRemove?: () => void }

/** A file chip for prompt inputs and messages, with an upload progress ring. */
export function Attachment({ name, size, preview, progress, onRemove }: AttachmentProps) {
  const ext = name.split(".").pop()?.toUpperCase().slice(0, 4) ?? "FILE";
  return (
    <span className="oc-attach" data-uploading={progress !== undefined && progress < 1 || undefined} style={{ "--progress": progress ?? 1 } as React.CSSProperties}>
      {preview ? <img src={preview} alt="" className="oc-attach__thumb" /> : <span className="oc-attach__ext" aria-hidden="true">{ext}</span>}
      <span className="oc-attach__text"><span className="oc-attach__name">{name}</span>{size !== undefined && <span className="oc-attach__size">{size > 1_048_576 ? `${(size / 1_048_576).toFixed(1)} MB` : `${Math.ceil(size / 1024)} KB`}</span>}</span>
      {onRemove && <button type="button" className="oc-attach__remove oc-focus" aria-label={`Remove ${name}`} onClick={onRemove}><Close width={12} height={12} /></button>}
    </span>
  );
}
export default DropZone;
