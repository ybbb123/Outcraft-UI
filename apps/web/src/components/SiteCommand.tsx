"use client";
import { CommandPalette, Kbd, type CommandGroup } from "@outcraft/kit";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { copyText } from "./CopyButton";
import { listed, sectionHref, sections } from "@/lib/sections";
import { MCP_URL } from "@/lib/site";

/** ⌘K across the whole site, built from our own CommandPalette. */
export function SiteCommand() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mac, setMac] = useState(true);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), []);
  useEffect(() => {
    const openIt = () => setOpen(true);
    window.addEventListener("outcraft:command", openIt);
    return () => window.removeEventListener("outcraft:command", openIt);
  }, []);

  const groups = useMemo<CommandGroup[]>(() => [
    {
      heading: "Sections",
      items: sections.map(s => ({ id: `s-${s.slug}`, label: s.name, hint: s.say, keywords: [...s.keywords, s.headline, s.say], onSelect: () => router.push(sectionHref(s.slug)) })),
    },
    {
      heading: "Effects",
      items: listed.map(o => ({ id: `o-${o.slug}`, label: o.name, hint: o.tagline, keywords: [...Object.values(o.tags).flat(), "effect", "webgl", "studio"], onSelect: () => router.push(`/originals/${o.slug}`) })),
    },
    {
      heading: "Pages",
      items: [
        { label: "Home", onSelect: () => router.push("/") },
        { label: "All sections", onSelect: () => router.push("/sections") },
        { label: "Try it on your own site", hint: "Your page in the wind, tipped back or broken", keywords: ["preview", "url", "screenshot", "demo"], onSelect: () => router.push("/try") },
        { label: "The effects on their own", onSelect: () => router.push("/originals") },
        { label: "Docs", onSelect: () => router.push("/docs") },
      ],
    },
    {
      heading: "Actions",
      items: [
        { label: "Copy the MCP URL", keywords: ["agent", "claude", "codex", "cursor"], onSelect: () => void copyText(MCP_URL) },
        { label: "Copy “npx outcraft init”", keywords: ["install", "cli", "setup"], onSelect: () => void copyText("npx outcraft@latest init") },
      ],
    },
  ], [router]);

  return (
    <>
      <button type="button" className="nav__search" onClick={() => setOpen(true)} aria-label="Search sections, effects and docs" aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <span className="nav__search-label">Search</span>
        <Kbd keys="mod+k" size="sm" />
      </button>
      <CommandPalette groups={groups} open={open} onOpenChange={setOpen} placeholder="Search sections, effects and pages…"
        footer={<span>{sections.length} sections</span>} />
    </>
  );
}
