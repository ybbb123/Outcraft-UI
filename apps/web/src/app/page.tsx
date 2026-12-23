import Link from "next/link";
import { CopyChip } from "@/components/CopyButton";
import { Hero } from "@/components/Hero";
import { Icon } from "@/components/Icon";
import { Plate } from "@/components/Plate";
import { HomeKit } from "@/components/kit/HomeKit";
import { kit } from "@outcraft/kit/meta";
import { originals } from "@outcraft/originals";
import { COST_LABEL, MCP_URL, studioHref } from "@/lib/site";

const guarantees = [
  { title: "Respects reduced motion", body: "Every Original either renders a still frame or slows to a gentle drift when the visitor asks for less motion." },
  { title: "Never a blank box", body: "Without WebGL2, a hand-tuned CSS fallback takes the canvas’s place. Errors fall back too, never break the page." },
  { title: "Sleeps off-screen", body: "One shared animation loop runs only what is visible, and stops when the tab is hidden." },
  { title: "Adapts to the device", body: "A frame-time governor lowers resolution on struggling GPUs and restores it when there is headroom. Device tiers set sensible particle and step counts." },
  { title: "Cleans up after itself", body: "Every texture, buffer and program is tracked and released on unmount. The lab page proves the count returns to zero." },
  { title: "One context for many", body: "Small instances share a single WebGL context, so a gallery of live works doesn’t hit the browser’s context limit." },
  { title: "SSR-safe, typed", body: "Nothing touches the DOM at import time. Params are typed from the same schema that drives the Studio." },
  { title: "Yours to change", body: "One command writes readable source into your repo. MIT licensed, no runtime dependencies, nothing to eject from." },
];

const agentExample = `{
  "tool": "compose",
  "arguments": { "brief": "landing page for an AI code-review tool, calm and premium" }
}
→ nav      menu, command, kbd
  hero     warped-grid
  features agentic-build · your real cards, built live
  proof    paper-fold
  pricing  card, segmented, badge
  install: npx outcraft add warped-grid agentic-build …`;

// The home page is a gallery in chapters; every other Original is one click away in the index below.
const chapters = [
  {
    id: "built-live", title: "The page builds itself.",
    body: "Effects that work on your real markup, not a picture of it. They borrow the elements, perform, and hand them back with text still selectable.",
    plates: [{ slug: "agentic-build", hint: "Click to rebuild" }, { slug: "page-flythrough", preset: "show reel", hint: "Press it, then scroll" }],
  },
  {
    id: "reveal", title: "Something underneath.",
    body: "A second image, a product, a hidden layer. The visitor finds it with the cursor, or watches it resolve.",
    plates: [{ slug: "liquid-cursor-reveal", light: true, hint: "Move to paint it on" }, { slug: "dot-matrix-reveal", hint: "Move to sharpen" }],
  },
  {
    id: "space", title: "Depth you can steer.",
    body: "Galleries and worlds in real perspective, driven by scroll, drag and keys.",
    plates: [{ slug: "spiral-gallery", hint: "Scroll or drag to travel" }],
  },
  {
    id: "matter", title: "Materials that answer back.",
    body: "Cloth, glass, magnetic liquid and ink, simulated every frame and tuned to hold 60 fps on a laptop.",
    plates: [{ slug: "ferrofluid", hint: "Move the magnet · press to surge" }, { slug: "cloth-banner", light: true, hint: "Push the cloth" }, { slug: "shatter", hint: "Tap the glass" }, { slug: "fluid-canvas", hint: "Drag to paint · click to burst" }],
  },
] as const;

export default function Home() {
  return (
    <>
      <Hero />
      <div className="home-paper">

      <section className="statement wrap" aria-label="What Outcraft is">
        <div className="statement__row">
          <p className="reveal">
            {originals.length} works, each a real program: <span>a fluid solver, a cloth simulation, glass that really breaks, a swarm of agents building your page.</span> Each ships as a component you can read, tune and own.
          </p>
          <div className="statement__aside reveal">
            <p>Play with each piece below. Then open it in the Studio, adjust it, and take home the code, a preset or an install command.</p>
            <Link className="btn btn--sm btn--ghost" href="/originals">See all Originals <Icon name="arrow" /></Link>
          </div>
        </div>
      </section>

      {chapters.map((chapter, i) => (
        <section className="chapter" key={chapter.id} aria-labelledby={`${chapter.id}-title`}>
          <header className="chapter__head wrap">
            <span className="chapter__no tabular" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
            <h2 id={`${chapter.id}-title`} className="reveal">{chapter.title}</h2>
            <p className="reveal">{chapter.body}</p>
          </header>
          <div className="works">
            {chapter.plates.map(plate => <Plate key={plate.slug} {...plate} />)}
          </div>
        </section>
      ))}

      <section className="section wrap" aria-labelledby="index-title">
        <div className="section__head">
          <h2 id="index-title" className="reveal">The whole collection.</h2>
          <p className="reveal">Every Original has a Studio: tune it live, share the link, copy React, vanilla code or a prompt for your agent.</p>
        </div>
        <ol className="collection">
          {originals.map((o, i) => (
            <li key={o.slug}>
              <Link href={studioHref(o.slug)} className="collection__item">
                <span className="collection__no tabular" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <span className="collection__name">{o.name}</span>
                <span className="collection__tagline">{o.tagline}</span>
                <span className="collection__meta">{o.dom ? "DOM + GPU" : "GPU"} · {COST_LABEL[o.cost]}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <HomeKit count={kit.length} />

      <section className="section wrap" aria-labelledby="ship-title">
        <div className="section__head">
          <h2 id="ship-title" className="reveal">Built to ship, not to demo.</h2>
          <p className="reveal">Spectacle is the easy half. Every Original meets the same production standard, enforced by one shared runtime rather than left as homework.</p>
        </div>
        <div className="guarantees">
          {guarantees.map(g => (
            <div className="guarantee reveal" key={g.title}>
              <h3>{g.title}</h3>
              <p>{g.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="agent-title">
        <div className="agent">
          <div className="agent__copy">
            <h2 id="agent-title">Your agent knows when to use it.</h2>
            <p>Every Original carries guidance written for coding agents: when it fits, when to avoid it, and how to layer it. Connect the MCP and hand it a whole page brief: it plans the sections, picks the effects and the Kit parts, and returns the files.</p>
            <div><Link className="btn btn--paper btn--sm" href="/docs#agents">Agent docs <Icon name="arrow" /></Link></div>
          </div>
          <div className="agent__code">
            <CopyChip text={`claude mcp add --transport http outcraft-ui ${MCP_URL}`} label="Copy Claude Code command">claude mcp add --transport http outcraft-ui {MCP_URL.replace("https://", "")}</CopyChip>
            <CopyChip text={`codex mcp add outcraft-ui --url ${MCP_URL}`} label="Copy Codex command">codex mcp add outcraft-ui --url {MCP_URL.replace("https://", "")}</CopyChip>
            <pre tabIndex={0} className="code" aria-label="Example MCP exchange (illustrative)"><code>{agentExample}</code></pre>
          </div>
        </div>
      </section>
      </div>
    </>
  );
}
