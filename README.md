<div align="center">
  <a href="https://outcraft-ui.vercel.app"><img src="docs/media/banner.png" width="100%" alt="Outcraft UI. Interfaces worth stopping for. Interactive effects and React components you own, tune and ship."></a>
  <br><br>

```bash
npx outcraft@latest init
```

  <p>
    <a href="https://outcraft-ui.vercel.app"><b>Website</b></a> &nbsp;·&nbsp;
    <a href="https://outcraft-ui.vercel.app/originals"><b>Originals</b></a> &nbsp;·&nbsp;
    <a href="https://outcraft-ui.vercel.app/kit"><b>Kit</b></a> &nbsp;·&nbsp;
    <a href="https://outcraft-ui.vercel.app/docs"><b>Docs</b></a> &nbsp;·&nbsp;
    <a href="#built-for-coding-agents"><b>Agents</b></a>
  </p>
  <p>
    <a href="https://github.com/ybbb123/Outcraft-UI/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/ybbb123/Outcraft-UI/actions/workflows/ci.yml/badge.svg"></a>
    <a href="https://www.npmjs.com/package/outcraft"><img alt="npm" src="https://img.shields.io/npm/v/outcraft?style=flat&color=101010&labelColor=101010"></a>
    <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-101010?style=flat"></a>
    <a href="https://github.com/ybbb123/Outcraft-UI/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/ybbb123/Outcraft-UI?style=flat&color=101010&labelColor=101010"></a>
  </p>
</div>

<table>
  <tr>
    <td width="33%"><a href="https://outcraft-ui.vercel.app/originals/page-flythrough"><img src="docs/media/page-flythrough.webp" width="100%" alt="Page Fly-through: An ordinary page, until someone presses the button and it tips back into space."></a><br><sub><b>Page Fly-through</b></sub></td>
    <td width="33%"><a href="https://outcraft-ui.vercel.app/originals/liquid-cursor-reveal"><img src="docs/media/liquid-cursor-reveal.webp" width="100%" alt="Liquid Cursor Reveal: Move across the bust and a helmet surfaces under your cursor, then slips away."></a><br><sub><b>Liquid Cursor Reveal</b></sub></td>
    <td width="33%"><a href="https://outcraft-ui.vercel.app/originals/dot-matrix-reveal"><img src="docs/media/dot-matrix-reveal.webp" width="100%" alt="Dot Matrix Reveal: A dark panel fills with light, flares, and resolves into the real thing."></a><br><sub><b>Dot Matrix Reveal</b></sub></td>
  </tr>
  <tr>
    <td width="33%"><a href="https://outcraft-ui.vercel.app/originals/spiral-gallery"><img src="docs/media/spiral-gallery.webp" width="100%" alt="Spiral Gallery: Your work on sheets of paper, winding through space. Grab it, fling it, open one."></a><br><sub><b>Spiral Gallery</b></sub></td>
    <td width="33%"><a href="https://outcraft-ui.vercel.app/originals/agentic-build"><img src="docs/media/agentic-build.webp" width="100%" alt="Agentic Build: A crew of named cursors builds your real page, element by element."></a><br><sub><b>Agentic Build</b></sub></td>
    <td width="33%"><a href="https://outcraft-ui.vercel.app/originals/ferrofluid"><img src="docs/media/ferrofluid.webp" width="100%" alt="Ferrofluid: Black magnetic liquid on a studio table. It rises, and spikes, under your cursor."></a><br><sub><b>Ferrofluid</b></sub></td>
  </tr>
  <tr>
    <td width="33%"><a href="https://outcraft-ui.vercel.app/originals/particle-morph"><img src="docs/media/particle-morph.webp" width="100%" alt="Particle Morph: Hundreds of thousands of particles that become your words."></a><br><sub><b>Particle Morph</b></sub></td>
    <td width="33%"><a href="https://outcraft-ui.vercel.app/originals/shatter"><img src="docs/media/shatter.webp" width="100%" alt="Shatter: Tap the glass. The picture breaks, hangs in the air, and falls away to the next."></a><br><sub><b>Shatter</b></sub></td>
    <td width="33%"><a href="https://outcraft-ui.vercel.app/originals/cloth-banner"><img src="docs/media/cloth-banner.webp" width="100%" alt="Cloth Banner: Your print on real cloth, moving in the wind and swaying from your cursor."></a><br><sub><b>Cloth Banner</b></sub></td>
  </tr>
</table>

<p align="center"><sub>Recorded from the real components. <a href="https://outcraft-ui.vercel.app/originals">Play with them live →</a></sub></p>

**Outcraft UI is two collections, one standard.** *Originals* are eighteen showpiece effects: fluids, glass, cloth, particles, pages that tip into 3D. The *Kit* is 35 accessible React components for everything around them. Both install as source code in your project. There is no package to keep in sync, and nothing to depend on beyond React.

## Quick start

**1. Set up once.** This finds your framework, source folder and import alias.

```bash
npx outcraft@latest init
```

**2. Add anything.**

```bash
npx outcraft@latest add spiral-gallery
```

**3. Use it.**

```tsx
import { SpiralGallery } from "@/components/outcraft/spiral-gallery";

export function Work() {
  return (
    <section style={{ position: "relative", height: "100svh" }}>
      <SpiralGallery images="/work/one.jpg, /work/two.jpg, /work/three.jpg" />
    </section>
  );
}
```

Every setting has a type, a range and a default. Tune it by hand in the [Studio](https://outcraft-ui.vercel.app/originals/spiral-gallery), then copy the code. Not using React? `mount(element, engine, { preset })` works anywhere.

## The Originals

| Original | What it does | Size |
|---|---|--:|
| [**Page Fly-through**](https://outcraft-ui.vercel.app/originals/page-flythrough) | An ordinary page, until someone presses the button and it tips back into space. | 12.9 KB |
| [**Liquid Cursor Reveal**](https://outcraft-ui.vercel.app/originals/liquid-cursor-reveal) | Move across the bust and a helmet surfaces under your cursor, then slips away. | 4.9 KB |
| [**Dot Matrix Reveal**](https://outcraft-ui.vercel.app/originals/dot-matrix-reveal) | A dark panel fills with light, flares, and resolves into the real thing. | 6.6 KB |
| [**Spiral Gallery**](https://outcraft-ui.vercel.app/originals/spiral-gallery) | Your work on sheets of paper, winding through space. Grab it, fling it, open one. | 7.5 KB |
| [**Agentic Build**](https://outcraft-ui.vercel.app/originals/agentic-build) | A crew of named cursors builds your real page, element by element. | 9.4 KB |
| [**Ferrofluid**](https://outcraft-ui.vercel.app/originals/ferrofluid) | Black magnetic liquid on a studio table. It rises, and spikes, under your cursor. | 6.3 KB |
| [**Particle Morph**](https://outcraft-ui.vercel.app/originals/particle-morph) | Hundreds of thousands of particles that become your words. | 10.1 KB |
| [**Shatter**](https://outcraft-ui.vercel.app/originals/shatter) | Tap the glass. The picture breaks, hangs in the air, and falls away to the next. | 6.2 KB |
| [**Cloth Banner**](https://outcraft-ui.vercel.app/originals/cloth-banner) | Your print on real cloth, moving in the wind and swaying from your cursor. | 9.3 KB |
| [**Fluid Canvas**](https://outcraft-ui.vercel.app/originals/fluid-canvas) | Real fluid dynamics you can paint with. | 4.8 KB |
| [**Optical Glass**](https://outcraft-ui.vercel.app/originals/optical-glass) | Physically inspired glass that bends whatever sits behind it. | 5.0 KB |
| [**Elastic Type**](https://outcraft-ui.vercel.app/originals/elastic-type) | Typography with mass, momentum and a sense of humour. | 5.6 KB |
| [**Portal Transition**](https://outcraft-ui.vercel.app/originals/portal-transition) | An opening tears through the picture, and the next room is behind it. | 5.9 KB |
| [**Warped Grid**](https://outcraft-ui.vercel.app/originals/warped-grid) | A flat, perfect grid, printed on something elastic. | 4.8 KB |
| [**Liquid Distortion**](https://outcraft-ui.vercel.app/originals/liquid-distortion) | Pull a finger through the picture. It swirls, refracts and heals. | 5.8 KB |
| [**Thermal Lens**](https://outcraft-ui.vercel.app/originals/thermal-lens) | Hold an infrared camera over the picture and see what is still warm. | 6.8 KB |
| [**Ink Bleed Type**](https://outcraft-ui.vercel.app/originals/ink-bleed-type) | Your words in wet ink. It wicks into the fibres and blooms. | 5.7 KB |
| [**Paper Fold**](https://outcraft-ui.vercel.app/originals/paper-fold) | Your sections arrive folded like a map and open crease by crease. | 6.3 KB |

Sizes are gzipped code, measured on every build. The runtime they share is about 13 KB. Agentic Build, Page Fly-through and Paper Fold animate your real markup, so text stays selectable and links keep working.

<details>
<summary><b>Bundled pictures, and hosting them yourself</b></summary>
<br>

Some Originals come with their own renders, made in Blender for Outcraft (scripts in [`assets-src`](assets-src)). By default they load from the Outcraft site. To host them yourself, copy `apps/web/public/assets/originals/<slug>/` (and `series/` beside it, which several share) to your server and set the origin before mounting:

```js
globalThis.OUTCRAFT_ASSET_BASE = "https://your.cdn"; // or "" for the same origin
```

Passing your own images avoids them altogether.
</details>

## The Kit

35 components, each under 4 KB gzipped with its CSS, and no runtime dependencies.

| | |
|---|---|
| **AI interfaces** | Prompt input, Message thread, Streaming text, Reasoning, Tool call, Citation, Model picker, Agent timeline, Token meter, Drop zone, Voice orb, Suggestions |
| **Selection** | Select, Combobox, Menu, Context menu, Command palette |
| **Overlays** | Dialog, Sheet, Popover, Tooltip, Toast |
| **Inputs** | Button, Field, Checkbox, Radio group, Switch, Slider, Segmented control |
| **Layout** | Tabs, Accordion, Card, Badge, Avatar, Kbd |

They follow WAI-ARIA patterns and are keyboard-tested in a real browser. Springs keep their velocity when you interrupt them, and reduced motion, right-to-left text and touch all work. Theme everything with about thirty CSS variables, or [remix it in the browser](https://outcraft-ui.vercel.app/kit/remix).

```bash
npx outcraft@latest add select command toast
```

## Built for coding agents

Hand your agent a brief ("landing page for a code-review tool, calm and premium") and Outcraft returns a section plan, the right pieces for each section, a matching theme and the files to write.

**Claude Code**

```bash
claude mcp add --transport http outcraft-ui https://outcraft-ui.vercel.app/mcp
```

**Codex**

```bash
codex mcp add outcraft-ui --url https://outcraft-ui.vercel.app/mcp
```

<details>
<summary><b>Cursor, other clients and the full tool list</b></summary>
<br>

```json
{ "mcpServers": { "outcraft-ui": { "url": "https://outcraft-ui.vercel.app/mcp" } } }
```

Prefer stdio? `codex mcp add outcraft-ui -- npx --yes --package=github:ybbb123/Outcraft-UI outcraft-ui-mcp` runs the same server locally.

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
</details>

No MCP? Agents can read [`llms.txt`](https://outcraft-ui.vercel.app/llms.txt) or use the skill in [`skills/outcraft`](skills/outcraft/SKILL.md).

## Made for production

- **Small.** Every Original has a 40 KB budget; the largest is 13 KB. Pictures load lazily.
- **Steady.** One animation loop and one shared WebGL context. Off-screen effects pause, and resolution adapts before frames drop.
- **Clean.** Every GPU object is counted. The [quality harness](https://outcraft-ui.vercel.app/lab?harness) mounts and removes each Original over and over and checks that nothing is left behind.
- **Considerate.** Reduced motion is honoured, keyboards work, lost GPU contexts recover, and browsers without WebGL2 get a still version.
- **Consistent.** One schema drives the props, the Studio, the docs, the registry and what agents read.

## Star history

<a href="https://star-history.com/#ybbb123/Outcraft-UI&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=ybbb123/Outcraft-UI&type=Date&theme=dark">
    <img src="https://api.star-history.com/svg?repos=ybbb123/Outcraft-UI&type=Date" width="100%" alt="Star history of Outcraft UI">
  </picture>
</a>

If Outcraft earned a place in your project, [a star](https://github.com/ybbb123/Outcraft-UI) helps the next person find it.

## Contributing

New Originals, fixes and ideas are welcome. An Original is one definition: write `packages/originals/src/<slug>/index.ts`, and its Studio page, docs, registry entry and agent answers follow from it. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

```bash
npm install
npm run dev
npm test
npm run build
```

<details>
<summary><b>What lives where</b></summary>
<br>

```
packages/
  gl/         typed WebGL2 toolkit and GLSL chunks (noise, colour, SDF)
  motion/     springs, easing, sequencing, scroll progress
  core/       schema system, runtime (scheduler, shared context, quality governor), mount(), DOM bridge
  react/      <OriginalCanvas> and createOriginalComponent()
  originals/  the eighteen Originals
  kit-core/   headless behaviour for the Kit: positioning, layers, focus, presence springs, lists
  kit/        the Kit components (one folder each) and their catalogue
  cli/        the outcraft CLI (init, add, list, diff, update, preset)
  mcp/        MCP server (Originals, Kit, Archive)
  archive/    search over the frozen catalogue
apps/web/     the site: home, Studio, Explore, Kit, Remix, Docs, Archive, quality harness (Next.js static export)
scripts/      registry + llms.txt generation, production build
legacy/       the v1 catalogue, gallery and data pipeline
```

Outcraft began as a catalogue of other libraries' components. That catalogue is now the [Archive](https://outcraft-ui.vercel.app/archive): frozen, searchable, and credited to its authors.
</details>

## Licence

[MIT](LICENSE). Third-party credits are in [THIRD_PARTY.md](THIRD_PARTY.md).
