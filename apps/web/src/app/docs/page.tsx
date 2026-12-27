import type { Metadata } from "next";
import Link from "next/link";
import type { Param } from "@outcraft/core";
import { CopyChip } from "@/components/CopyButton";
import { Icon } from "@/components/Icon";
import { listed, sectionHref, sections } from "@/lib/sections";
import { COST_DETAIL, MCP_URL, REPO_URL, SITE_URL, installCommand, studioHref } from "@/lib/site";

export const metadata: Metadata = {
  title: "Docs",
  description: "Add a finished section, put your own words and pictures in it, use an effect on its own, and let your coding agent do the same.",
};

const toc = [
  ["install", "Add a section"],
  ["words", "Change the words"],
  ["pictures", "Change the pictures"],
  ["cli", "The outcraft CLI"],
  ["agents", "Agents and MCP"],
  ["react", "Effects in React"],
  ["vanilla", "Without React"],
  ["presets", "Presets and sharing"],
  ["performance", "Performance and fallbacks"],
  ["reference", "Effect settings"],
  ["kit", "If you use the Kit"],
] as const;

const themeExample = `[data-oc-theme="light"], :root {
  --oc-accent: #0f9f6e;
  --oc-radius: 14px;
  --oc-font: ui-serif, Georgia, serif;
}`;

function range(param: Param) {
  switch (param.type) {
    case "number": return `${param.min} – ${param.max}${param.unit ?? ""}`;
    case "select": return param.options.join(" · ");
    case "vec2": return `[${param.min}, ${param.max}]²`;
    default: return param.type;
  }
}

export default function Docs() {
  return (
    <>
      <header className="page-head wrap">
        <h1>Docs</h1>
        <p>Put a section on your site, make it yours, or have your agent do both.</p>
      </header>
      <div className="doc wrap">
        <nav className="doc__toc" aria-label="On this page">
          {toc.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>
        <article className="prose">
          <h2 id="install">Add a section</h2>
          <p>
            Run <code>init</code> once; it finds your framework, source folder and path alias. Then add the section whose
            idea fits what you have to say.
          </p>
          <pre tabIndex={0} className="code code--light"><code>{`npx outcraft@latest init\n${installCommand("watch")}`}</code></pre>
          <p>Put it on a page and give it the full width. It sets its own height, colours and type.</p>
          <pre tabIndex={0} className="code code--light"><code>{`import { WatchSection } from "@/components/outcraft/sections/watch";

export default function Page() {
  return <WatchSection />;
}`}</code></pre>
          <p>You own all of it. It lands in your project, not in <code>node_modules</code>, and needs nothing beyond React:</p>
          <table className="doc__paths">
            <thead><tr><th>Where</th><th>What</th></tr></thead>
            <tbody>
              <tr><td><code>components/outcraft/sections/watch/</code></td><td>The section: one <code>.tsx</code> file, one CSS file and a README on making it yours.</td></tr>
              <tr><td><code>components/outcraft/liquid-cursor-reveal/</code></td><td>The effect it is built around.</td></tr>
              <tr><td><code>public/outcraft/watch/</code></td><td>Its pictures. They are ours, original, and free to keep.</td></tr>
              <tr><td><code>lib/outcraft/</code></td><td>The runtime every effect shares, installed once.</td></tr>
            </tbody>
          </table>

          <h2 id="words">Change the words</h2>
          <p>
            Every section’s words sit together in its <code>index.tsx</code>, and the README beside it says exactly where.
            Keep the headline short and let the effect prove it. If your headline works just as well with the effect
            taken away, another section probably fits better.
          </p>

          <h2 id="pictures">Change the pictures</h2>
          <p>
            Put yours in the section’s folder in <code>public/outcraft/</code> under the same names, or keep them anywhere
            and pass the address. If your site lives under a sub-path, include it.
          </p>
          <pre tabIndex={0} className="code code--light"><code>{`<WatchSection files="/images/our-watch" />`}</code></pre>
          <p>Each section’s page lists every picture, its shape and how to make it:</p>
          <table>
            <thead><tr><th>Section</th><th>What you need to make</th></tr></thead>
            <tbody>{sections.map(s => <tr key={s.slug}><td><Link href={`${sectionHref(s.slug)}#pictures`}>{s.name}</Link></td><td>{s.pictures.length ? `${s.pictures.length} ${s.pictures.some(p => p.file.endsWith(".mp3")) ? "sound file" : s.pictures.length === 1 ? "picture" : "files"}` : "Nothing"}</td></tr>)}</tbody>
          </table>

          <h2 id="cli">The outcraft CLI</h2>
          <table>
            <thead><tr><th>Command</th><th>Does</th></tr></thead>
            <tbody>
              <tr><td><code>init</code></td><td>Detects Next.js, Vite or React Router, your source folder and path alias, and writes <code>outcraft.json</code>.</td></tr>
              <tr><td><code>add &lt;name…&gt;</code></td><td>Writes the items, their pictures and everything they need, with imports set to your alias. Files you changed are kept unless you pass <code>--overwrite</code>.</td></tr>
              <tr><td><code>list [sections|originals|kit]</code></td><td>Everything you can add.</td></tr>
              <tr><td><code>diff [name…]</code></td><td>How your copies differ from the registry, line by line.</td></tr>
              <tr><td><code>update &lt;name…&gt;</code></td><td>Takes the registry’s version of your copies.</td></tr>
              <tr><td><code>preset &lt;effect&gt; [name]</code></td><td>Prints a preset’s settings as JSON.</td></tr>
            </tbody>
          </table>
          <p>
            Every command takes <code>--dry-run</code>, and <code>--registry</code> to point at a fork or a local folder.
            The registry is plain JSON at <code>/r/&lt;name&gt;.json</code>, described by{" "}
            <a href={`${SITE_URL}/r/schema.json`}>its schema</a>.
          </p>

          <h2 id="agents">Agents and MCP</h2>
          <p>
            Connect it once. Tell your agent what the page has to say and it finds the section that fits, tells you which
            pictures it needs, and puts the files in your project.
          </p>
          <div className="doc__chips">
            <CopyChip light text={`claude mcp add --transport http outcraft-ui ${MCP_URL}`} label="Copy Claude Code command">claude mcp add --transport http outcraft-ui {MCP_URL.replace("https://", "")}</CopyChip>
            <CopyChip light text={`codex mcp add outcraft-ui --url ${MCP_URL}`} label="Copy Codex command">codex mcp add outcraft-ui --url {MCP_URL.replace("https://", "")}</CopyChip>
          </div>
          <table>
            <thead><tr><th>Tool</th><th>Returns</th></tr></thead>
            <tbody>
              <tr><td><code>suggest</code></td><td>The section that fits a goal such as “we’re relaunching our site”, or an effect when no section does.</td></tr>
              <tr><td><code>list_sections</code></td><td>Every section: its idea, when to use it, when not to, and the pictures it needs.</td></tr>
              <tr><td><code>get_item</code></td><td>Everything about one section or effect.</td></tr>
              <tr><td><code>add</code></td><td>The exact files the CLI would write, for agents without a shell.</td></tr>
              <tr><td><code>get_preset</code></td><td>An effect’s preset, ready to pass as props.</td></tr>
            </tbody>
          </table>
          <p>
            Agents without MCP can read <a href={`${SITE_URL}/llms.txt`}>llms.txt</a>. Every item at{" "}
            <code>/r/&lt;name&gt;.json</code> carries the same guidance.
          </p>

          <h2 id="react">Effects in React</h2>
          <p>
            The <Link href="/originals">effects behind the sections</Link> also install on their own, for when you are
            designing the section yourself. Every setting is a typed prop. The effect fills its parent, so give the parent
            a size.
          </p>
          <pre tabIndex={0} className="code code--light"><code>{installCommand("ferrofluid")}</code></pre>
          <pre tabIndex={0} className="code code--light"><code>{`import { Ferrofluid } from "@/components/outcraft/ferrofluid";

export function Hero() {
  return (
    <section style={{ position: "relative", height: "100svh" }}>
      <Ferrofluid preset="noir" spikeHeight={0.9} />
      <h1 className="hero-title">Your headline stays real text</h1>
    </section>
  );
}`}</code></pre>
          <p>
            Components are client-only and safe to import from server components: nothing touches the browser until
            mount. Props update live without re-creating GPU resources. Besides its own settings, every effect accepts:
          </p>
          <table>
            <thead><tr><th>Prop</th><th>Default</th><th>What it does</th></tr></thead>
            <tbody>
              <tr><td><code>preset</code></td><td>—</td><td>Start from a named preset; explicit props win over it.</td></tr>
              <tr><td><code>context</code></td><td><code>"auto"</code></td><td><code>shared</code> draws many instances through one WebGL context; <code>dedicated</code> gives one its own. Auto picks dedicated for large hosts.</td></tr>
              <tr><td><code>quality</code></td><td><code>"auto"</code></td><td>Pin a tier (<code>low</code>, <code>medium</code>, <code>high</code>) or let the frame-time governor adapt resolution.</td></tr>
              <tr><td><code>paused</code></td><td><code>false</code></td><td>Stop the clock. Off-screen and hidden-tab pausing is automatic.</td></tr>
              <tr><td><code>interactive</code></td><td><code>true</code></td><td>Pointer, touch and arrow-key input.</td></tr>
              <tr><td><code>reducedMotion</code></td><td>system</td><td>Override <code>prefers-reduced-motion</code>.</td></tr>
              <tr><td><code>seed</code>, <code>time</code></td><td>—</td><td>Make output deterministic, for screenshots and visual tests.</td></tr>
              <tr><td><code>controllerRef</code></td><td>—</td><td>Imperative access: <code>set</code>, <code>play</code>, <code>pause</code>, <code>snapshot</code>, <code>stats</code>.</td></tr>
            </tbody>
          </table>

          <h2 id="vanilla">Without React</h2>
          <p>The engines are framework-agnostic. <code>mount</code> returns a controller; call <code>dispose</code> and every GPU object is released.</p>
          <pre tabIndex={0} className="code code--light"><code>{`import { mount } from "@/lib/outcraft/core";
import { ferrofluid } from "@/components/outcraft/ferrofluid/engine";

const controller = mount(document.querySelector("#stage")!, ferrofluid, {
  preset: "noir",
  params: { spikeHeight: 0.9 },
});

controller.set({ pulse: 120 });
// later
controller.dispose();`}</code></pre>

          <h2 id="presets">Presets and sharing</h2>
          <p>
            Every effect ships with named presets. In its <Link href={studioHref("ferrofluid")}>Studio</Link>, any change
            is encoded into the URL (only the values that differ from defaults), so a link is a complete, reproducible
            configuration. Export a preset as JSON and pass it straight back as props.
          </p>

          <h2 id="performance">Performance and fallbacks</h2>
          <ul>
            <li>One animation loop for the whole page; off-screen instances cost nothing.</li>
            <li>A frame-time governor lowers internal resolution before frames drop, and raises it back when there is headroom.</li>
            <li>Device tiers cap particle counts, simulation size and ray-march steps.</li>
            <li>Without WebGL2, a CSS rendition of the same palette is shown. With reduced motion, each effect holds a still frame or slows down. Sections go further: each has its own version for both cases, listed on its page.</li>
            <li>Lost GPU contexts are restored automatically.</li>
          </ul>
          <table>
            <thead><tr><th>Effect</th><th>GPU load</th></tr></thead>
            <tbody>{listed.map(o => <tr key={o.slug}><td>{o.name}</td><td>{COST_DETAIL[o.cost]}</td></tr>)}</tbody>
          </table>

          <h2 id="reference">Effect settings</h2>
          <p>Generated from each effect’s own definition, the same source the Studio and the MCP read.</p>
          {listed.map(o => (
            <section key={o.slug}>
              <h3 id={o.slug}><Link href={studioHref(o.slug)}>{o.name}</Link></h3>
              <p>{o.guidance.summary}</p>
              <table>
                <thead><tr><th>Prop</th><th>Default</th><th>Range</th></tr></thead>
                <tbody>
                  {Object.entries(o.schema as Record<string, Param>).map(([key, param]) => (
                    <tr key={key} title={param.description}>
                      <td><code>{key}</code></td>
                      <td><code>{JSON.stringify(param.default)}</code></td>
                      <td>{range(param)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ fontSize: "0.9rem", color: "var(--stone)" }}>Presets: {Object.keys(o.presets).join(", ")}</p>
            </section>
          ))}
          <h2 id="kit">If you use the Kit</h2>
          <p>
            Outcraft also made a <Link href="/kit">Kit</Link> of everyday components and an{" "}
            <Link href="/archive">Archive</Link> of other people’s. Neither is part of the catalogue any more. Their
            pages, install commands and MCP tools still work, so nothing you built on them breaks.
          </p>
          <h3 id="theming">Theming the Kit</h3>
          <p>
            The Kit reads about thirty <code>--oc-*</code> custom properties. Put <code>data-oc-theme="dark"</code> on any
            element for dark mode, or <code>"auto"</code> to follow the system, and override any token on any ancestor.
            The <Link href="/kit/remix">Remix</Link> page writes a theme for you.
          </p>
          <pre tabIndex={0} className="code code--light"><code>{themeExample}</code></pre>

          <p className="docs__star">
            <span><strong>That’s everything.</strong> If Outcraft saved you an afternoon, a star helps the next person find it.</span>
            <a className="btn btn--sm" href={REPO_URL}><Icon name="star" /> Star on GitHub</a>
          </p>
        </article>
      </div>
    </>
  );
}
