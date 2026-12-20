<div align="center">
  <a href="https://ybc-ui-components.vercel.app/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/brand/lockup-dark.svg">
      <img src="apps/web/public/brand/lockup-light.svg" width="420" alt="Outcraft">
    </picture>
  </a>
  <h1>Components AI can’t write.</h1>
  <p>Real-time GPU works (particles, fluids, glass, ferrofluid, kinetic type, shader transitions) packaged as React components you own, tune in a Studio and hand to your coding agent. Plus the Kit: 35 accessible, spring-animated components for everything around them, AI interfaces included.</p>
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

Coding agents can produce a competent button, card or modal in seconds. They cannot produce a stable fluid simulation, 300,000 particles morphing between typefaces, physically based glass with chromatic dispersion, or a ray-marched ferrofluid that holds 60 fps on a laptop and cleans up after itself. Those take weeks of shader work, performance tuning and edge-case hardening.

Outcraft does that work once, properly, and gives you the source.

## The Originals

| | What it is | Try it |
|---|---|---|
| **Particle Morph** | Up to 300k GPU particles that form your words, shapes or images and scatter on touch. | [Studio](https://ybc-ui-components.vercel.app/originals/particle-morph) |
| **Fluid Canvas** | Real stable-fluids simulation: paint with the cursor, reveal content, or distort an image. | [Studio](https://ybc-ui-components.vercel.app/originals/fluid-canvas) |
| **Optical Glass** | Refraction, dispersion, frost, iridescence and caustics over whatever sits behind it. | [Studio](https://ybc-ui-components.vercel.app/originals/optical-glass) |
| **Elastic Type** | Headlines on a spring-mass mesh: push, drag and shock-wave them. | [Studio](https://ybc-ui-components.vercel.app/originals/elastic-type) |
| **Portal Transition** | Ink, dissolve, shatter and warp transitions between images, slides or routes. | [Studio](https://ybc-ui-components.vercel.app/originals/portal-transition) |
| **Ferrofluid** | A ray-marched magnetic liquid that spikes toward your cursor, or to a beat. | [Studio](https://ybc-ui-components.vercel.app/originals/ferrofluid) |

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
- **Small.** Each Original is 4–6 KB gzipped; the shared runtime is about 11 KB. Measured on every build by `npm run registry`.
- **Accessible and resilient.** Reduced motion is honoured per Original, keyboard arrows drive the pointer, lost GPU contexts are restored, and browsers without WebGL2 get a CSS rendition.

## For coding agents

Outcraft speaks MCP. Your agent can ask for “a calm, premium hero for a fintech landing page”, get a ranked Original with a preset, and install it.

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
| `suggest_originals` | Ranks Originals for a design intent and picks a preset. |
| `list_originals` / `get_original` | Tags, cost, sizes, full schema, presets, usage and do/don’t guidance. |
| `get_preset` | One preset resolved into ready-to-use props. |
| `list_kit` / `get_kit_component` | Kit components by category or need, with install command, keyboard map, accessibility notes and an example. |
| `search_components`, `get_component`, `get_install_plan`, `list_libraries` | The Archive (below), unchanged from v1. |

Agents without MCP can read [`llms.txt`](https://ybc-ui-components.vercel.app/llms.txt). There is also an agent skill in [`skills/outcraft`](skills/outcraft/SKILL.md).

## The Archive

Outcraft started as a catalogue of other libraries’ components. That catalogue, 1,617 components from 25 libraries, is now the [Archive](https://ybc-ui-components.vercel.app/archive): frozen, still searchable on the site and still served by the MCP tools above. Its code lives in [`legacy/`](legacy/) and keeps publishing to GitHub Pages.

## Repository

```
packages/
  gl/         typed WebGL2 toolkit and GLSL chunks (noise, colour, SDF)
  motion/     springs, easing, sequencing, scroll progress
  core/       schema system, runtime (scheduler, shared context, quality governor), mount()
  react/      <OriginalCanvas> and createOriginalComponent()
  originals/  the six Originals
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
