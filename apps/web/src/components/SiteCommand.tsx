"use client";
import { CommandPalette, Kbd, type CommandGroup } from "@outcraft/kit";
import { kit } from "@outcraft/kit/meta";
import { originals } from "@outcraft/originals";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { copyText } from "./CopyButton";
import { MCP_URL } from "@/lib/site";

/** ⌘K across the whole site, built from the Kit's own CommandPalette. */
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
      heading: "Originals",
      items: originals.map(o => ({ id: `o-${o.slug}`, label: o.name, hint: o.tagline, keywords: [...Object.values(o.tags).flat(), "effect", "webgl"], onSelect: () => router.push(`/originals/${o.slug}`) })),
    },
    {
      heading: "Kit",
      items: kit.map(k => ({ id: `k-${k.slug}`, label: k.name, hint: k.summary, keywords: k.keywords, onSelect: () => router.push(`/kit/${k.slug}`) })),
    },
    {
      heading: "Pages",
      items: [
        { label: "Home", onSelect: () => router.push("/") },
        { label: "All Originals", onSelect: () => router.push("/originals") },
        { label: "All Kit components", onSelect: () => router.push("/kit") },
        { label: "Remix the Kit theme", keywords: ["theme", "tokens", "colors", "dark"], onSelect: () => router.push("/kit/remix") },
        { label: "Docs", onSelect: () => router.push("/docs") },
        { label: "Archive", hint: "1,600+ third-party components, frozen", onSelect: () => router.push("/archive") },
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
      <button type="button" className="nav__search" onClick={() => setOpen(true)} aria-label="Search Originals, Kit and docs" aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <span className="nav__search-label">Search</span>
        <Kbd keys="mod+k" size="sm" />
      </button>
      <CommandPalette groups={groups} open={open} onOpenChange={setOpen} placeholder="Search Originals, Kit and pages…"
        footer={<span>{kit.length} components · {originals.length} Originals</span>} />
    </>
  );
}
