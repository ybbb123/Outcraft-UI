import type { Metadata } from "next";
import Link from "next/link";
import type { Param } from "@outcraft/core";
import { originals } from "@outcraft/originals";
import { CopyChip } from "@/components/CopyButton";
import { Icon } from "@/components/Icon";
import { COST_DETAIL, MCP_URL, REPO_URL, SITE_URL, installCommand, studioHref } from "@/lib/site";

export const metadata: Metadata = {
  title: "Docs",
  description: "Install Originals and Kit components with the outcraft CLI, theme the Kit, render Originals in React or plain TypeScript, and let your coding agent do the same.",
};

const toc = [
  ["install", "Install"],
  ["cli", "The outcraft CLI"],
  ["kit", "Using the Kit"],
  ["theming", "Theming"],
  ["react", "Originals in React"],
  ["vanilla", "Without React"],
  ["presets", "Presets and sharing"],
  ["performance", "Performance and fallbacks"],
  ["agents", "Agents and MCP"],
  ["reference", "Parameter reference"],
] as const;

const kitExample = `import { Select } from "@/components/outcraft/kit/select";

<Select
  placeholder="Region"
  options={[
    { value: "fra", label: "Frankfurt" },
    { value: "hnd", label: "Tokyo" },
  ]}
  onValueChange={setRegion}
/>`;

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
        <p>Everything you need to put Outcraft into production, and to let your agent do it for you.</p>
      </header>
      <div className="doc wrap">
        <nav className="doc__toc" aria-label="On this page">
          {toc.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>
        <article className="prose">
          <h2 id="install">Install</h2>
          <p>
            Everything installs as source with the <code>outcraft</code> CLI. You own the code: it lands in your project, not in{" "}
            <code>node_modules</code>. Run <code>npx outcraft init</code> once; it finds your framework, source folder and path
            alias. Each Original brings the shared runtime with it the first time.
          </p>
          <pre tabIndex={0} className="code code--light"><code>{`npx outcraft@latest init\n${installCommand("fluid-canvas")}\n${installCommand("select")}`}</code></pre>
          <p>
            That writes <code>components/outcraft/fluid-canvas/</code> (the engine and a React wrapper),{" "}
            <code>components/outcraft/kit/select/</code>, and <code>lib/outcraft/</code>: the shared runtime, installed
            once. There are no runtime dependencies beyond React.
          </p>

          <h2 id="cli">The outcraft CLI</h2>
          <table>
            <thead><tr><th>Command</th><th>Does</th></tr></thead>
            <tbody>
              <tr><td><code>init</code></td><td>Detects Next.js, Vite or React Router, your source folder and path alias, and writes <code>outcraft.json</code>.</td></tr>
              <tr><td><code>add &lt;name…&gt;</code></td><td>Writes the items and everything they require, rewriting runtime imports to your alias (or relative paths). Files you changed are kept unless you pass <code>--overwrite</code>.</td></tr>
              <tr><td><code>list [originals|kit]</code></td><td>Everything you can add, by category.</td></tr>
              <tr><td><code>diff [name…]</code></td><td>How your copies differ from the registry, line by line.</td></tr>
              <tr><td><code>update &lt;name…&gt;</code></td><td>Takes the registry’s version of your copies.</td></tr>
              <tr><td><code>preset &lt;original&gt; [name]</code></td><td>Prints a preset’s params as JSON.</td></tr>
            </tbody>
          </table>
          <p>
            Every command takes <code>--dry-run</code>, and <code>--registry</code> to point at a fork or a local folder.
            The registry is plain JSON at <code>/r/&lt;name&gt;.json</code>, described by{" "}
            <a href={`${SITE_URL}/r/schema.json`}>its schema</a>.
          </p>

          <h2 id="kit">Using the Kit</h2>
          <p>
            Each <Link href="/kit">Kit component</Link> is a folder with one <code>.tsx</code> file and one CSS file. Import
            it from where it landed; its styles come with it.
          </p>
          <pre tabIndex={0} className="code code--light"><code>{kitExample}</code></pre>
          <p>
            Components are controlled or uncontrolled with the same props (<code>value</code> or <code>defaultValue</code>,
            plus <code>onValueChange</code>). Popups render in a portal, carry your theme and text direction with them, and
            return focus where it came from. Each component’s page lists its keyboard map and accessibility notes.
          </p>

          <h2 id="theming">Theming</h2>
          <p>
            The Kit reads about thirty <code>--oc-*</code> custom properties. Put <code>data-oc-theme="dark"</code> on any
            element for dark mode, or <code>"auto"</code> to follow the system, and override any token on any ancestor.
            The <Link href="/kit/remix">Remix</Link> page writes a theme for you.
          </p>
          <pre tabIndex={0} className="code code--light"><code>{themeExample}</code></pre>

          <h2 id="react">Originals in React</h2>
          <p>Every parameter is a typed prop. The canvas fills its parent, so give the parent a size.</p>
          <pre tabIndex={0} className="code code--light"><code>{`import { FluidCanvas } from "@/components/outcraft/fluid-canvas";

export function Hero() {
  return (
    <section style={{ position: "relative", height: "100svh" }}>
      <FluidCanvas preset="aurora" curl={32} />
      <h1 className="hero-title">Your headline stays in the DOM</h1>
    </section>
  );
}`}</code></pre>
          <p>
            Components are client-only and safe to import from server components: nothing touches the browser until
            mount. Props update live without re-creating GPU resources. Besides the schema props, every Original accepts:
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
  preset: "mercury",
  params: { spikeHeight: 0.9 },
});

controller.set({ pulse: 120 });
// later
controller.dispose();`}</code></pre>

          <h2 id="presets">Presets and sharing</h2>
          <p>
            Every Original ships named presets. In the <Link href={studioHref("particle-morph")}>Studio</Link>, any change
            is encoded into the URL (only the values that differ from defaults), so a link is a complete, reproducible
            configuration. Export a preset as JSON and pass it straight back as props.
          </p>

          <h2 id="performance">Performance and fallbacks</h2>
          <ul>
            <li>One animation loop for the whole page; off-screen instances cost nothing.</li>
            <li>A frame-time governor lowers internal resolution before frames drop, and raises it back when there is headroom.</li>
            <li>Device tiers cap particle counts, simulation size and ray-march steps.</li>
            <li>Without WebGL2, a CSS rendition of the same palette is shown. With reduced motion, each Original either holds a still frame or slows down, as its definition declares.</li>
            <li>Lost GPU contexts are restored automatically.</li>
          </ul>
          <table>
            <thead><tr><th>Original</th><th>GPU load</th></tr></thead>
            <tbody>{originals.map(o => <tr key={o.slug}><td>{o.name}</td><td>{COST_DETAIL[o.cost]}</td></tr>)}</tbody>
          </table>

          <h2 id="agents">Agents and MCP</h2>
          <p>
            Outcraft speaks MCP. Connect it once and your coding agent can browse the Originals, read their schemas and
            guidance, pick presets, find the right Kit component, and still search the archived third-party catalogue.
          </p>
          <div style={{ display: "grid", gap: 10, margin: "0 0 20px" }}>
            <CopyChip light text={`claude mcp add --transport http outcraft-ui ${MCP_URL}`} label="Copy Claude Code command">claude mcp add --transport http outcraft-ui {MCP_URL.replace("https://", "")}</CopyChip>
            <CopyChip light text={`codex mcp add outcraft-ui --url ${MCP_URL}`} label="Copy Codex command">codex mcp add outcraft-ui --url {MCP_URL.replace("https://", "")}</CopyChip>
          </div>
          <table>
            <thead><tr><th>Tool</th><th>Returns</th></tr></thead>
            <tbody>
              <tr><td><code>suggest_originals</code></td><td>Originals ranked for an intent such as “calm hero for a fintech landing page”, with a preset.</td></tr>
              <tr><td><code>list_originals</code></td><td>Every Original with tags, cost and presets.</td></tr>
              <tr><td><code>get_original</code></td><td>Schema, presets, install command, usage example and do/don’t guidance.</td></tr>
              <tr><td><code>get_preset</code></td><td>One preset as resolved params, ready to pass as props.</td></tr>
              <tr><td><code>list_kit</code></td><td>Kit components by category, or ranked for a need such as “dropdown with search”.</td></tr>
              <tr><td><code>get_kit_component</code></td><td>Install command, exports, keyboard map, accessibility notes and an example.</td></tr>
              <tr><td><code>search_components</code>, <code>get_component</code>, <code>get_install_plan</code>, <code>list_libraries</code></td><td>The <Link href="/archive">Archive</Link> of third-party components, unchanged.</td></tr>
            </tbody>
          </table>
          <p>
            Agents without MCP can read <a href={`${SITE_URL}/llms.txt`}>llms.txt</a>, and every registry item at{" "}
            <code>/r/&lt;slug&gt;.json</code> carries the same guidance.
          </p>

          <h2 id="reference">Parameter reference</h2>
          <p>Generated from each Original’s schema, the same source the Studio controls and the MCP read.</p>
          {originals.map(o => (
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
          <p className="docs__star">
            <span><strong>That’s everything.</strong> If Outcraft saved you an afternoon, a star helps the next person find it.</span>
            <a className="btn btn--sm" href={REPO_URL}><Icon name="star" /> Star on GitHub</a>
          </p>
        </article>
      </div>
    </>
  );
}
