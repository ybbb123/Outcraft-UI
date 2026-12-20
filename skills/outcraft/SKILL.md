---
name: outcraft
description: Add Outcraft Originals (real-time GPU components such as particle text, fluid simulation, refractive glass, kinetic type, shader page transitions and ferrofluid) to a React or TypeScript project. Use when the user wants a hero, background, transition or showpiece effect that should look exceptional, or names an Outcraft Original.
---

# Outcraft Originals

Outcraft Originals are production GPU components installed as source you own, through a shadcn-compatible registry. Each one is defined by a typed schema: every prop has a type, range and default, and named presets cover the common looks. Do not hand-write an imitation of one; install it.

## Choose

| Need | Original | Cost |
| --- | --- | --- |
| Words or a logo formed from moving particles; a memorable hero | `particle-morph` | high |
| Living colour background, paint-with-cursor, reveal-on-hover | `fluid-canvas` | medium |
| Glass over imagery or type: refraction, dispersion, caustics | `optical-glass` | medium |
| A short headline or wordmark with physical, playful motion | `elastic-type` | light |
| Transition between two images, slides or routes | `portal-transition` | light |
| A dark, premium showpiece that reacts to the cursor or a beat | `ferrofluid` | high |

If an MCP server named `outcraft-ui` is connected, call `suggest_originals` with the user's intent instead of guessing, then `get_original` for the full schema and guidance. Without MCP, read `https://ybc-ui-components.vercel.app/llms.txt` or `/r/originals.json`.

## Install

```bash
npx shadcn@latest add https://ybc-ui-components.vercel.app/r/<slug>.json
```

This writes `components/outcraft/<slug>/` and the shared runtime in `lib/outcraft/` (about 11 KB gzipped, installed once). It needs the `@/` path alias that shadcn projects already have.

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
- For non-React code, use `mount(element, engine, { preset, params })` from `@/lib/outcraft/core`, and call `dispose()` when done.

## Tune

Every Original has a Studio at `https://ybc-ui-components.vercel.app/originals/<slug>`. Changes are encoded in the URL; the export tab gives React code, vanilla code, preset JSON or an agent prompt. If the user shares a Studio link with `?p=…` or `?preset=…`, use those values.
