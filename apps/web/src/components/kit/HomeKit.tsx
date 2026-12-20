"use client";
import { Button, Kbd, Menu, SegmentedControl, Select, Slider, StreamingText, Switch, toast, Tooltip } from "@outcraft/kit";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";

const LINE = "Every Kit component is keyboard-complete, springs with real momentum, and weighs under four kilobytes.";

/** Home chapter: a live board of Kit components, and ⌘K opening the site palette. */
export function HomeKit({ count }: { count: number }) {
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  // Stream the line once the board scrolls into view.
  useEffect(() => {
    const el = board.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting || started.current) return;
      started.current = true;
      setStreaming(true);
      let n = 0;
      const id = setInterval(() => {
        n += 3 + Math.round(Math.random() * 9);
        setText(LINE.slice(0, n));
        if (n >= LINE.length) { clearInterval(id); setStreaming(false); }
      }, 90);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section className="section home-kit" aria-labelledby="kit-title">
      <div className="wrap section__head">
        <h2 id="kit-title" className="reveal">And everything around them.</h2>
        <p className="reveal">The Originals are the showpiece. The Kit is the other {count}: dropdowns, menus, dialogs, toasts and the parts of an AI app, built with the same care and installed the same way.</p>
      </div>
      <div className="home-kit__board" ref={board}>
        <div className="home-kit__cell home-kit__cell--wide">
          <p className="home-kit__label">Streaming text</p>
          <div className="home-kit__stream"><StreamingText text={text} streaming={streaming} /></div>
        </div>
        <div className="home-kit__cell">
          <p className="home-kit__label">Select</p>
          <Select aria-label="Framework" defaultValue="next" options={[
            { value: "next", label: "Next.js", description: "App Router, RSC" },
            { value: "vite", label: "Vite", description: "React + TS" },
            { value: "rr", label: "React Router", description: "Framework mode" },
            { value: "astro", label: "Astro", description: "With React islands" },
          ]} />
        </div>
        <div className="home-kit__cell">
          <p className="home-kit__label">Menu</p>
          <Menu trigger={<Button variant="secondary">Actions</Button>} items={[
            { label: "Rename", shortcut: "R", onSelect: () => toast("Renamed") },
            { label: "Duplicate", shortcut: "⌘D", onSelect: () => toast.success("Duplicated") },
            { type: "submenu", label: "Move to", items: [{ label: "Drafts", onSelect: () => toast("Moved to Drafts") }, { label: "Archive", onSelect: () => toast("Archived") }] },
            { type: "separator" },
            { label: "Delete", danger: true, onSelect: () => toast.error("Deleted", { action: { label: "Undo", onClick: () => toast("Restored") } }) },
          ]} />
        </div>
        <div className="home-kit__cell">
          <p className="home-kit__label">Controls</p>
          <div className="home-kit__controls">
            <Switch label="Spring motion" defaultChecked />
            <Slider aria-label="Intensity" defaultValue={62} showValue />
            <SegmentedControl aria-label="Size" defaultValue="m" options={[{ value: "s", label: "S" }, { value: "m", label: "M" }, { value: "l", label: "L" }]} />
          </div>
        </div>
        <div className="home-kit__cell home-kit__cell--ink">
          <p className="home-kit__label">Command palette</p>
          <Tooltip content="Search the whole site" shortcut="⌘K">
            <button type="button" className="home-kit__k" onClick={() => window.dispatchEvent(new Event("outcraft:command"))}>
              Press <Kbd keys="mod+k" />
            </button>
          </Tooltip>
        </div>
      </div>
      <div className="wrap home-kit__cta">
        <Link className="btn" href="/kit">Browse the Kit <Icon name="arrow" /></Link>
        <Link className="btn btn--ghost" href="/kit/remix">Remix the theme</Link>
      </div>
    </section>
  );
}
