import Link from "next/link";
import { CopyChip } from "@/components/CopyButton";
import { Hero } from "@/components/Hero";
import { Icon } from "@/components/Icon";
import { Plate } from "@/components/Plate";
import { HomeKit } from "@/components/kit/HomeKit";
import { kit } from "@outcraft/kit/meta";
import { MCP_URL } from "@/lib/site";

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
  "tool": "suggest_originals",
  "arguments": { "intent": "dark, luxurious hero for a music launch" }
}
→ ferrofluid · preset "pulse"
  install: npx outcraft add ferrofluid
  params:  { "pulse": 96, "strength": 1.2, "rimA": "#315bff" }
  notes:   "Place headlines in the top third, where the
            background is darkest."`;

export default function Home() {
  return (
    <>
      <Hero />

      <section className="statement wrap" aria-label="What Outcraft is">
        <div className="statement__row">
          <p className="reveal">
            Six works to start. Each one is a real GPU program: <span>a fluid solver, a particle system, a raymarcher.</span> Each is shipped as a component you can read, tune and own.
          </p>
          <div className="statement__aside reveal">
            <p>Play with each piece below. Then open it in the Studio, adjust it, and take home the code, a preset or an install command.</p>
            <Link className="btn btn--sm btn--ghost" href="/originals">See all Originals <Icon name="arrow" /></Link>
          </div>
        </div>
      </section>

      <div className="works">
        <Plate slug="fluid-canvas" hint="Drag to paint · click to burst" />
        <Plate slug="optical-glass" light hint="Move to steer the glass" />
        <Plate slug="elastic-type" light hint="Push, drag or click the type" />
        <Plate slug="ferrofluid" hint="Move the magnet · press to surge" />
        <Plate slug="portal-transition" hint="Click anywhere to open a portal" />
      </div>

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
            <p>Every Original carries guidance written for coding agents: when it fits, when to avoid it, and how to layer it. Connect the MCP and ask for a mood, not a component name.</p>
            <div><Link className="btn btn--paper btn--sm" href="/docs#agents">Agent docs <Icon name="arrow" /></Link></div>
          </div>
          <div className="agent__code">
            <CopyChip text={`claude mcp add --transport http outcraft-ui ${MCP_URL}`} label="Copy Claude Code command">claude mcp add --transport http outcraft-ui {MCP_URL.replace("https://", "")}</CopyChip>
            <CopyChip text={`codex mcp add outcraft-ui --url ${MCP_URL}`} label="Copy Codex command">codex mcp add outcraft-ui --url {MCP_URL.replace("https://", "")}</CopyChip>
            <pre tabIndex={0} className="code" aria-label="Example MCP exchange (illustrative)"><code>{agentExample}</code></pre>
          </div>
        </div>
      </section>
    </>
  );
}
