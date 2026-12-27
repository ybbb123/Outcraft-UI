"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { getSection, sectionHref } from "@/lib/sections";
import { readPicture, type Picture } from "@/lib/picture";

/** Each effect is its own download. */
const STAGES = {
  cloth: dynamic(() => import("./stages").then(m => m.ClothStage)),
  fly: dynamic(() => import("./stages").then(m => m.FlyStage)),
  break: dynamic(() => import("./stages").then(m => m.BreakStage)),
};
type Kind = keyof typeof STAGES;

const EFFECTS: { id: Kind; label: string; section: string; line: string }[] = [
  { id: "cloth", label: "Hang it in the wind", section: "festival", line: "Push it with your cursor or your finger. For real, print one thing worth reading on it, not a whole page." },
  { id: "fly", label: "Tip it back", section: "trail", line: "Here it is a picture, cut up. For real it works on the page itself, so the links and forms still do." },
  { id: "break", label: "Break it", section: "relaunch", line: "Press anywhere on the glass. For real, your new site is the page behind it." },
];
const OURS = "/try/ours.webp", OWN = "this site";
const isKind = (v: string): v is Kind => v in STAGES;

export function TryIt({ byAddress }: { byAddress: boolean }) {
  const id = useId(), stage = useRef<HTMLDivElement>(null), top = useRef<HTMLDivElement>(null), asking = useRef<AbortController | null>(null);
  const [kind, setKind] = useState<Kind>("cloth");
  const [picture, setPicture] = useState<Picture | null>(null);
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [said, setSaid] = useState("");
  const [over, setOver] = useState(false);

  useEffect(() => { const h = location.hash.slice(1); if (isKind(h)) setKind(h); }, []);
  // Until someone brings a page, it shows ours.
  useEffect(() => {
    let gone = false;
    fetch(OURS).then(r => r.blob()).then(b => readPicture(b, OWN)).then(p => { if (!gone) setPicture(now => now ?? p); }).catch(() => {});
    return () => { gone = true; asking.current?.abort(); };
  }, []);

  const show = useCallback((p: Picture) => {
    setPicture(p); setProblem(""); setSaid(`Showing ${p.name}.`);
    const box = stage.current!.getBoundingClientRect();
    if (box.top < 76 || box.bottom > innerHeight) top.current!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  async function ask(e: FormEvent) {
    e.preventDefault();
    const url = address.trim();
    if (!url) { setProblem("Type your address first, like yoursite.com."); return; }
    asking.current?.abort();
    const mine = asking.current = new AbortController();
    const name = url.replace(/^https?:\/\//i, "").replace(/\/$/, "").slice(0, 60);
    setBusy(name); setProblem(""); setSaid(`Opening ${name}.`);
    try {
      const answer = await fetch("/api/capture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, phone: innerWidth < 600 }), signal: mine.signal });
      if (!answer.ok || !answer.headers.get("content-type")?.startsWith("image/")) {
        const why = await answer.json().catch(() => null) as { message?: string } | null;
        throw new Error(why?.message ?? "We couldn’t open that site just now. A screenshot works just as well.");
      }
      const p = await readPicture(await answer.blob(), name);
      if (!mine.signal.aborted) show(p);
    } catch (fault) {
      if (mine.signal.aborted) return;
      setSaid(""); setProblem(fault instanceof TypeError ? "We couldn’t reach our server. Check your connection, or use a screenshot." : (fault as Error).message);
    } finally { if (asking.current === mine) { asking.current = null; setBusy(""); } }
  }

  const take = useCallback(async (file: File | null | undefined) => {
    if (!file) return;
    asking.current?.abort(); asking.current = null; setBusy("");
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") { setSaid(""); setProblem("Use a picture file: PNG, JPG or WebP."); return; }
    if (file.size > 30e6) { setSaid(""); setProblem("That picture is over 30 MB. A smaller one will look the same here."); return; }
    try { show(await readPicture(file, "your screenshot")); } catch (fault) { setSaid(""); setProblem((fault as Error).message); }
  }, [show]);

  useEffect(() => {
    const paste = (e: ClipboardEvent) => { const f = [...e.clipboardData?.files ?? []].find(f => f.type.startsWith("image/")); if (f) { e.preventDefault(); void take(f); } };
    addEventListener("paste", paste);
    return () => removeEventListener("paste", paste);
  }, [take]);

  const effect = EFFECTS.find(e => e.id === kind)!, section = getSection(effect.section)!, Stage = STAGES[kind];
  const file = <input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" aria-describedby={`${id}-note`} onChange={e => { void take(e.target.files?.[0]); e.target.value = ""; }} />;
  const pick = (k: Kind) => { setKind(k); history.replaceState(null, "", `#${k}`); };

  return (
    <div className="try">
      <header className="try__head wrap">
        <h1>Try it on your own&nbsp;site.</h1>
        {byAddress ? <form className="try__form" onSubmit={ask} noValidate>
          <label htmlFor={`${id}-url`}>Your site’s address</label>
          <div className="try__field" data-wrong={Boolean(problem)}>
            <input id={`${id}-url`} type="text" inputMode="url" autoComplete="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="yoursite.com" maxLength={2000}
              value={address} onChange={e => { setAddress(e.target.value); if (problem) setProblem(""); }} aria-describedby={`${id}-note`} aria-invalid={Boolean(problem) || undefined} />
            <button type="submit" className="btn btn--cobalt" aria-disabled={Boolean(busy)} onClick={e => { if (busy) e.preventDefault(); }}>{busy ? "Opening…" : "Show me"}</button>
          </div>
          <p id={`${id}-note`} className="try__note" role={problem ? "alert" : undefined} data-wrong={Boolean(problem)}>
            {problem || (busy ? `Opening ${busy}. Most sites take about five seconds.` : "We open it once and take a picture. Nothing on your site changes.")}
          </p>
          <label className="try__upload">{file}<span>Use a screenshot instead</span></label>
        </form> : <div className="try__form">
          <p className="try__how">Take a screenshot of your home page, then choose it here.<span> Pasting it or dropping it on the preview works too.</span></p>
          <label className="try__upload btn btn--cobalt">{file}<span>Choose a screenshot</span></label>
          <p id={`${id}-note`} className="try__note" role={problem ? "alert" : undefined} data-wrong={Boolean(problem)}>{problem || "It never leaves your browser."}</p>
        </div>}
      </header>

      <div ref={top} className="try__top">
        <div className="try__picks" role="group" aria-label="What to do with it">
        {EFFECTS.map(e => <button key={e.id} type="button" aria-pressed={kind === e.id} onClick={() => pick(e.id)}>{e.label}</button>)}
        </div>
        <p className="try__tag"><b>Effect preview</b> <span>{picture && picture.name !== OWN ? picture.name : "Our own site, until you add yours"}</span></p>
      </div>

      <div ref={stage} className="try__stage" data-kind={kind} data-busy={Boolean(busy)} data-over={over}
        onDragOver={e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
        onDrop={e => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}>
        {picture ? <Stage key={kind} picture={picture} waiting={Boolean(busy)} /> : null}
        <p className="try__drop" aria-hidden="true">Drop your screenshot</p>
      </div>
      <p className="try__said" role="status">{said}</p>

      <div className="try__after wrap">
        <div>
          <h2>{section.name}, the finished section</h2>
          <p>{effect.line}</p>
          <Link href={sectionHref(section.slug)} className="btn">See {section.name}</Link>
        </div>
        <div>
          <h2>What happens to your page</h2>
          <p>{byAddress ? "A browser run by Cloudflare opens it once and sends back one picture. We keep neither the address nor the picture. A screenshot you choose yourself never leaves your browser."
            : "Your screenshot is opened and drawn on your own device. We never receive it, and it is gone when you close the page."}</p>
        </div>
      </div>
    </div>
  );
}
