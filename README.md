<div align="center">
  <a href="https://ybc-ui-components.vercel.app/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/lockup-dark.svg">
      <img src="apps/web/public/brand/lockup-light.svg" width="420" alt="Outcraft">
    </picture>
  </a>
  <h1>Components AI can’t write.</h1>
  <p>Twenty-one real-time effects (cursor swarms that build your page, 3D fly-throughs, liquid reveals, particles, fluids, glass, cloth, shatter) packaged as React components you own, tune in a Studio and hand to your coding agent. Plus the Kit: 35 accessible, spring-animated components for everything around them, AI interfaces included.</p>
  <p>
    <a href="https://ybc-ui-components.vercel.app/"><strong>See them live →</strong></a> ·
    <a href="https://ybc-ui-components.vercel.app/docs">Docs</a> ·
    <a href="#for-coding-agents">Connect your agent</a>
  </p>
  <p>
    <a href="https://github.com/ybbb123/Outcraft-UI/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/ybbb123/Outcraft-UI/actions/workflows/ci.yml/badge.svg"></a>
    <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-101010?style=flat"></a>
  </p>
</div>

## Why this exists

Coding agents can produce a competent button, card or modal in seconds. They cannot produce a stable fluid simulation, 300,000 particles morphing between typefaces, physically based glass with chromatic dispersion, or a studio-lit ferrofluid that holds 60 fps on a laptop and cleans up after itself. Those take weeks of shader work, performance tuning and edge-case hardening.

Outcraft does that work once, properly, and gives you the source.

## The Originals

Twenty-one of them. Three of them (Agentic Build, Page Fly-through and Paper Fold) animate your real markup and hand it back, so text stays selectable and links keep working.

| | What it is | Try it |
|---|---|---|
| **Agentic Build** | A crew of named cursors builds your real page, element by element. | [Studio](https://ybc-ui-components.vercel.app/originals/agentic-build) |
| **Liquid Cursor Reveal** | Paint liquid across a plaster study and find the finished piece beneath it. | [Studio](https://ybc-ui-components.vercel.app/originals/liquid-cursor-reveal) |
| **Page Fly-through** | Your sections stand up on a road through space, and the camera drives you from one to the next. | [Studio](https://ybc-ui-components.vercel.app/originals/page-flythrough) |
| **Spiral Gallery** | Your work on sheets of paper, winding through space. Grab it, fling it, open one. | [Studio](https://ybc-ui-components.vercel.app/originals/spiral-gallery) |
| **Dot Matrix Reveal** | An LED wall of glowing dots that sparks, blooms and resolves into the real thing. | [Studio](https://ybc-ui-components.vercel.app/originals/dot-matrix-reveal) |
| **Liquid Distortion** | Pull a finger through the picture. It swirls, refracts and heals. | [Studio](https://ybc-ui-components.vercel.app/originals/liquid-distortion) |
| **Particle Morph** | Hundreds of thousands of particles that become your words. | [Studio](https://ybc-ui-components.vercel.app/originals/particle-morph) |
| **Warped Grid** | A flat, perfect grid, printed on something elastic. | [Studio](https://ybc-ui-components.vercel.app/originals/warped-grid) |
| **Thermal Lens** | Hold an infrared camera over the picture and see what is still warm. | [Studio](https://ybc-ui-components.vercel.app/originals/thermal-lens) |
| **Slit-Scan Scroll** | Scroll turns the page like a tower, and every row turns a moment late. | [Studio](https://ybc-ui-components.vercel.app/originals/slit-scan-scroll) |
| **Paper Fold** | Your sections arrive folded like a map and open crease by crease. | [Studio](https://ybc-ui-components.vercel.app/originals/paper-fold) |
| **Ink Bleed Type** | Your words in wet ink. It wicks into the fibres and blooms. | [Studio](https://ybc-ui-components.vercel.app/originals/ink-bleed-type) |
| **Shatter** | Tap the glass. The picture breaks, hangs in the air, and falls away to the next. | [Studio](https://ybc-ui-components.vercel.app/originals/shatter) |
| **Cloth Banner** | Your print on real cloth, moving in the wind and swaying from your cursor. | [Studio](https://ybc-ui-components.vercel.app/originals/cloth-banner) |
| **Pixel Sort Transition** | One picture comes apart into sorted light, and the same pixels build the next. | [Studio](https://ybc-ui-components.vercel.app/originals/pixel-sort-transition) |
| **Field Lines** | Thousands of steel filings, combed by the magnet under your cursor. | [Studio](https://ybc-ui-components.vercel.app/originals/field-lines) |
| **Fluid Canvas** | Real fluid dynamics you can paint with. | [Studio](https://ybc-ui-components.vercel.app/originals/fluid-canvas) |
| **Optical Glass** | Physically inspired glass that bends whatever sits behind it. | [Studio](https://ybc-ui-components.vercel.app/originals/optical-glass) |
| **Elastic Type** | Typography with mass, momentum and a sense of humour. | [Studio](https://ybc-ui-components.vercel.app/originals/elastic-type) |
| **Portal Transition** | An opening tears through the picture, and the next room is behind it. | [Studio](https://ybc-ui-components.vercel.app/originals/portal-transition) |
| **Ferrofluid** | Black magnetic liquid on a studio table. It rises, and spikes, under your cursor. | [Studio](https://ybc-ui-components.vercel.app/originals/ferrofluid) |

## Quick start

```bash
npx outcraft@latest init
npx outcraft@latest add fluid-canvas
```

```tsx
import { FluidCanvas } from "@/components/outcraft/fluid-canvas";

export function Hero() {
  return (
    <section style={{ position: "relative", height: "100svh" }}>
      <FluidCanvas preset="aurora" curl={32} />
      <h1>Your headline stays in the DOM.</h1>
    </section>
  );
}
```

The code lands in your project (`components/outcraft/`, plus a shared runtime in `lib/outcraft/`). No package to keep in sync and no runtime dependencies beyond React. Prefer plain TypeScript? `mount(element, engine, { preset })` works anywhere.

## The Kit

Everything around the Originals, built to the same standard: 35 React components with zero runtime dependencies, each under 4 KB gzipped with its CSS.

- **Selection:** Select, Combobox, Menu with submenus, Context menu, Command palette
- **Overlays:** Dialog, Sheet (drag to dismiss), Popover, Tooltip, Toast
- **Inputs:** Button, Field/Input/Textarea, Checkbox, Radio group, Switch, Slider, Segmented control
- **Layout:** Tabs, Accordion, Card, Badge, Avatar, Kbd
- **AI interfaces:** Prompt input, Message thread, Streaming text, Reasoning, Tool call, Citation, Model picker, Agent timeline, Token meter, Drop zone, Voice orb, Suggestions

Every one follows its WAI-ARIA pattern and is keyboard-tested in a real browser with axe. Motion runs on springs that keep their velocity when interrupted, popups grow out of whatever opened them, and reduced motion, right-to-left text and touch all work. Theme the whole set with about thirty `--oc-*` tokens, or [remix it in the browser](https://ybc-ui-components.vercel.app/kit/remix).

```bash
npx outcraft@latest add select command toast
```

## Built to ship, not to demo

- **One schema per Original** drives the typed props, the Studio controls, the URL-encoded presets, the docs, the registry and the MCP answers. Nothing is described twice, so nothing drifts.
- **One animation loop, one shared WebGL context.** Put a dozen Originals on a page; off-screen ones cost nothing.
- **Adaptive quality.** Device tiers cap particle counts and ray-march steps, and a frame-time governor trades resolution for frame rate before you notice.
- **Leak-free by test.** Every GPU object is counted. The [quality harness](https://ybc-ui-components.vercel.app/lab?harness) mounts, updates and disposes each Original repeatedly and checks the count returns to zero.
- **Small.** Every Original is measured against a 40 KB gzipped code budget, and most are a fraction of it; the shared runtime is about 13 KB. Pictures some of them use (a few hundred KB at most) load lazily, and you can host them yourself. Measured on every build by `npm run registry`.
- **Accessible and resilient.** Reduced motion is honoured per Original, keyboard arrows drive the pointer, lost GPU contexts are restored, and browsers without WebGL2 get a CSS rendition.

### Bundled pictures

Some Originals come with their own renders, made in Blender for Outcraft (scripts in [`assets-src`](assets-src)). By default they load from the Outcraft site. To host them yourself, copy `apps/web/public/assets/originals/<slug>/` (and `series/` beside it, which several share) to your server and set the origin before mounting:

```js
globalThis.OUTCRAFT_ASSET_BASE = "https://your.cdn"; // or "" for the same origin
```

Passing your own images avoids them altogether.

## For coding agents

Outcraft speaks MCP. Your agent can hand it a whole brief (“landing page for an AI code-review tool, calm and premium”) and get back a section plan, the Original and Kit components for each section, a matching theme and the files to write.

```bash
claude mcp add --transport http outcraft-ui https://ybc-ui-components.vercel.app/mcp
```

```bash
codex mcp add outcraft-ui --url https://ybc-ui-components.vercel.app/mcp
```

<details>
<summary>Cursor and other HTTP MCP clients</summary>

```json
{ "mcpServers": { "outcraft-ui": { "url": "https://ybc-ui-components.vercel.app/mcp" } } }
```

Prefer stdio? `codex mcp add outcraft-ui -- npx --yes --package=github:ybbb123/Outcraft-UI outcraft-ui-mcp` runs the same server locally. The old `ybc-ui-mcp` command, server aliases and archive component IDs keep working. Review the repository before executing remote packages.
</details>

| Tool | Does |
|---|---|
| `compose` | Turns a page brief into a section plan: each section's job, its Original (or none, on purpose), its Kit components, one install command. |
| `suggest` | Ranks Originals and Kit components for one goal. |
| `get_item` | Any item: full schema or props, presets, guidance, keyboard map, what it installs. |
| `get_preset` | One preset resolved into ready-to-use props. |
| `get_theme` | Kit tokens as JSON and CSS, rebranded from an accent colour with contrast-checked tints. |
| `add` | The exact files `npx outcraft add` would write, for agents without a shell. |
| `list_originals`, `get_original`, `list_kit`, `get_kit_component`, `suggest_originals` | The v2 tools, still answered. |
| `search_components`, `get_component`, `get_install_plan`, `list_libraries` | The Archive (below), unchanged from v1. |

Agents without MCP can read [`llms.txt`](https://ybc-ui-components.vercel.app/llms.txt). There is also an agent skill in [`skills/outcraft`](skills/outcraft/SKILL.md).

## The Archive

Outcraft started as a catalogue of other libraries’ components. That catalogue, 1,617 components from 25 libraries, is now the [Archive](https://ybc-ui-components.vercel.app/archive): frozen, still searchable on the site and still served by the MCP tools above. Its code lives in [`legacy/`](legacy/) and keeps publishing to GitHub Pages.

## Repository

```
packages/
  gl/         typed WebGL2 toolkit and GLSL chunks (noise, colour, SDF)
  motion/     springs, easing, sequencing, scroll progress
  core/       schema system, runtime (scheduler, shared context, quality governor), mount(), DOM bridge
  react/      <OriginalCanvas> and createOriginalComponent()
  originals/  the twenty-one Originals
  kit-core/   headless behaviour for the Kit: positioning, layers, focus, presence springs, lists
  kit/        the Kit components (one folder each) and their catalogue
  cli/        the outcraft CLI (init, add, list, diff, update, preset)
  mcp/        MCP server (Originals, Kit, Archive)
  archive/    search over the frozen catalogue
apps/web/     the site: home, Studio, Explore, Kit, Remix, Docs, Archive, quality harness (Next.js static export)
scripts/      registry + llms.txt generation, production build
legacy/       the v1 catalogue, gallery and data pipeline
```

```bash
npm install
npm run dev        # site on http://localhost:4280 via .claude/launch.json, or any port with `next dev`
npm test           # schema, motion and MCP tests
npm run typecheck
npm run build      # registry, llms.txt, static site → dist/
```

### Adding an Original

Write `packages/originals/src/<slug>/index.ts` with `defineOriginal({ schema, presets, guidance, setup })`, export it from `src/index.ts`, and run `npm run build`. The Studio page, docs reference, registry item, `llms.txt` entry and MCP answers all appear from that one definition. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

---

If Outcraft saved you an afternoon, [a star](https://github.com/ybbb123/Outcraft-UI) helps the next person find it.
