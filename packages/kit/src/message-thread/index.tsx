"use client";
import { cx } from "@outcraft/kit-core";
import { Children, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "../_shared/icons";
import "../base.css";
import "./style.css";

export interface MessageThreadProps {
  children: React.ReactNode;
  /** Distance from the bottom (px) that still counts as "following". */
  threshold?: number;
  className?: string;
  "aria-label"?: string;
}

/**
 * A scrolling conversation that sticks to the newest message only while the
 * reader is already at the bottom. Scroll up to read and it stops following;
 * a "Latest" button brings you back.
 */
export function MessageThread({ children, threshold = 80, className, ...aria }: MessageThreadProps) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState(true);
  const followRef = useRef(true);
  followRef.current = following;

  useLayoutEffect(() => {
    const el = box.current;
    if (el && followRef.current) el.scrollTop = el.scrollHeight;
  });
  useEffect(() => {
    const el = box.current, c = content.current;
    if (!el || !c) return;
    // Streaming grows messages without a React update here; follow those too.
    const ro = new ResizeObserver(() => { if (followRef.current) el.scrollTop = el.scrollHeight; });
    ro.observe(c);
    return () => ro.disconnect();
  }, []);

  const onScroll = () => {
    const el = box.current!;
    setFollowing(el.scrollHeight - el.scrollTop - el.clientHeight < threshold);
  };
  const jump = () => {
    const el = box.current!;
    el.scrollTo({ top: el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setFollowing(true);
  };

  return (
    <div className={cx("oc-thread", className)}>
      <div ref={box} className="oc-thread__scroll" onScroll={onScroll} role="log" aria-label={aria["aria-label"] ?? "Conversation"} aria-live="polite" tabIndex={0}>
        <div ref={content} className="oc-thread__content">{Children.toArray(children)}</div>
      </div>
      <button type="button" className="oc-thread__latest oc-focus" data-visible={!following || undefined} tabIndex={following ? -1 : 0} aria-hidden={following || undefined} onClick={jump}>
        <ChevronDown width={14} height={14} /> Latest
      </button>
    </div>
  );
}

export interface MessageProps {
  role: "user" | "assistant" | "system";
  children: React.ReactNode;
  /** Name or avatar node for the assistant. */
  author?: React.ReactNode;
  /** Actions shown on hover, e.g. copy and retry buttons. */
  actions?: React.ReactNode;
  className?: string;
}

/** One message. The user's sit in a bubble on the end side; the assistant's read as plain prose at full width. */
export function Message({ role, children, author, actions, className }: MessageProps) {
  return (
    <article className={cx("oc-message", className)} data-role={role} aria-label={role === "user" ? "You" : typeof author === "string" ? author : "Assistant"}>
      {author && role !== "user" && <div className="oc-message__author">{author}</div>}
      <div className="oc-message__body">{children}</div>
      {actions && <div className="oc-message__actions">{actions}</div>}
    </article>
  );
}
export default MessageThread;
