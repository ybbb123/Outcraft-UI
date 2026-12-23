---
name: outcraft
description: Add Outcraft Originals (real-time GPU and DOM effects such as particle morphing, fluid, glass, ferrofluid, cursor swarms that build the page, 3D fly-throughs, spiral galleries, dot-matrix reveals, shatter, cloth, paper folds and pixel sorting) and Outcraft Kit components (accessible React select, combobox, menu, command palette, dialog, sheet, toast and AI-app parts such as prompt input, streaming text and tool-call cards) to a React or TypeScript project. Use when the user wants a showpiece effect, a page planned around effects, or a polished, accessible UI control, instead of hand-writing one.
---

# Outcraft Originals

Outcraft Originals are production GPU components installed as source you own with the `outcraft` CLI. Each one is defined by a typed schema: every prop has a type, range and default, and named presets cover the common looks. Do not hand-write an imitation of one; install it.

## Choose

If an MCP server named `outcraft-ui` is connected, use it instead of guessing:

- A whole page ("landing page for an AI code-review tool, calm and premium"): call `compose`. It returns each section's job, the Original that suits it (or none, deliberately), the Kit components it needs and one install command.
- One goal ("hero that feels like it is being built live", "dropdown with search"): call `suggest`.
- Then `get_item` for the full schema, guidance or keyboard map, `get_preset` for ready params, and `get_theme` with the brand's accent colour for matching Kit tokens.

Without MCP, read `https://ybc-ui-components.vercel.app/llms.txt` or `/r/originals.json`, or pick from this table:

| Need | Original | Cost |
| --- | --- | --- |
| Words, shapes or 3D objects formed from moving particles | `particle-morph` | high |
| Living colour background you can paint | `fluid-canvas` | medium |
| Glass over imagery or type: refraction, dispersion | `optical-glass` | medium |
| A headline with physical, playful motion | `elastic-type` | low |
| Step from one picture, slide or route to the next through a portal, ink, burn, ripple or tunnel | `portal-transition` | low |
| A dark, premium showpiece that rises to the cursor | `ferrofluid` | high |
| A product screenshot that resolves out of glowing dots | `dot-matrix-reveal` | low |
| A technical backdrop of lines bending around the cursor | `warped-grid` | low |
| An image that flows like liquid under the finger | `liquid-distortion` | medium |
| An infrared camera held over a picture, with palettes and live readout | `thermal-lens` | low |
| A liquid trail that reveals a second image (plaster → finished piece) | `liquid-cursor-reveal` | medium |
| A portfolio on bending sheets winding through 3D | `spiral-gallery` | medium |
| Cursors that build the real page live (AI and builder products) | `agentic-build` | low |
| Real, clickable sections standing on a road through 3D, driven past like chapters | `page-flythrough` | medium |
| A turning tower of pictures where every row lags a moment | `slit-scan-scroll` | low |
| Thousands of steel filings combed by a magnet at the cursor, around your words | `field-lines` | medium |
| Type written in wet ink that bleeds along paper fibres | `ink-bleed-type` | medium |
| A slideshow where one picture's pixels are sorted and rebuild the next | `pixel-sort-transition` | medium |
| A picture on glass that shatters where you tap and falls away to the next, or mends (404s too) | `shatter` | low |
| A print on real, wind-blown cloth | `cloth-banner` | low |
| Sections that arrive folded and open crease by crease | `paper-fold` | low |

## Install

```bash
npx outcraft@latest init   # once: finds the framework, source folder and path alias
npx outcraft@latest add <slug>
```

Without a shell, call the MCP `add` tool: it returns the exact files the CLI would write (paths and imports already set for the project), plus `outcraft.json`. Write them as given.

This writes `components/outcraft/<slug>/` and the shared runtime in `lib/outcraft/` (about 13 KB gzipped, installed once). Imports use the project's path alias when it has one and relative paths otherwise.

## Use

```tsx
import { FluidCanvas } from "@/components/outcraft/fluid-canvas";

<section style={{ position: "relative", height: "100svh" }}>
  <FluidCanvas preset="aurora" />
  <h1>Real text stays in the DOM</h1>
</section>
```

- The canvas fills its parent: the parent needs a size and usually `position: relative`.
- Start from a `preset`, then override individual props. Only use props from the schema; values are clamped to their ranges.
- Canvases are decorative and `aria-hidden`. Put the real headline, links and content in normal DOM elements.
- Components are client-only and safe to import from server components.
- Off-screen pausing, adaptive resolution, reduced motion, lost-context recovery and a no-WebGL fallback are built in. Do not add your own rAF loops, resize observers or visibility checks around them.
- Use at most one `high` cost Original in view at a time. Several on one page share a WebGL context automatically.
- DOM-driven Originals (`agentic-build`, `page-flythrough`, `paper-fold`) animate the real elements you pass as children and then hand them back, so text stays selectable and links work. With no children they show a built-in demo, so always pass the page's own content.
- Bundled pictures load from the Outcraft site unless you pass your own `images`/`image`. To self-host them, copy `/assets/originals/<slug>/` (and `/assets/originals/series/`, which several share) and set `globalThis.OUTCRAFT_ASSET_BASE` before mounting.
- For non-React code, use `mount(element, engine, { preset, params })` from `@/lib/outcraft/core`, and call `dispose()` when done.

## Tune

Every Original has a Studio at `https://ybc-ui-components.vercel.app/originals/<slug>`. Changes are encoded in the URL; the export tab gives React code, vanilla code, preset JSON or an agent prompt. If the user shares a Studio link with `?p=…` or `?preset=…`, use those values.

## Kit

For ordinary UI, install a Kit component instead of writing one: they handle keyboard, focus, ARIA, positioning, reduced motion and RTL already.

| Need | Kit component |
| --- | --- |
| Dropdown or picker | `select` (searchable: `combobox`) |
| Actions menu, right-click menu, ⌘K | `menu`, `context-menu`, `command` |
| Modal, side panel, floating panel, hint | `dialog`, `sheet`, `popover`, `tooltip` |
| Notifications | `toast` (mount `<Toaster />` once) |
| Form controls | `field`, `checkbox`, `radio`, `switch`, `slider`, `segmented`, `button` |
| Chat or agent UI | `prompt-input`, `message-thread`, `streaming-text`, `reasoning`, `tool-call`, `citation`, `model-picker`, `agent-timeline`, `token-meter`, `drop-zone`, `voice-orb`, `suggestions` |

```bash
npx outcraft@latest add select dialog toast
```

Import from `@/components/outcraft/kit/<name>`. Theme with `--oc-*` custom properties and `data-oc-theme="light|dark|auto"` on any ancestor. With MCP, `suggest` (with `kind: "kit"`) and `get_item` return the install command, keyboard map and an example; `get_theme` turns a brand colour into a full, contrast-checked token set.
