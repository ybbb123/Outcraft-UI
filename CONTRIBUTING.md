# Contributing to Outcraft UI

Outcraft ships a small number of finished sections, each designed around one effect. One section people remember is worth more than ten they scroll past. New effects are welcome when they come with the section that needs them.

## Get started

1. Fork and clone the repository.
2. Use Node.js 24 and run `npm ci`.
3. Run `npm run dev`, `npm test` and `npm run typecheck`.
4. Make a focused change and open a pull request against `main`.

## Where to work

| Path | Responsibility |
| --- | --- |
| `packages/sections/src/<slug>/` | One section: words, layout, styles |
| `packages/sections/src/meta.ts` | What each section is for, when to pick another, how to make its pictures |
| `apps/web/public/outcraft/<slug>/` | A section’s pictures and sound |
| `assets-src/` | The scripts that made them, and the films |
| `packages/originals/src/<slug>/` | One effect: schema, presets, guidance, engine |
| `packages/core/` | Schema system, runtime, `mount()` |
| `packages/gl/` | WebGL2 toolkit and GLSL chunks |
| `packages/motion/` | Springs, easing, sequencing |
| `packages/react/` | React adapter |
| `packages/mcp/`, `api/` | MCP server and its Vercel function |
| `apps/web/` | The site, Studio and quality harness |
| `scripts/registry.mjs` | Registry, `llms.txt` and size measurement |
| `legacy/` | The frozen v1 catalogue (see its own README) |

## The bar for a section

Take the effect away. If the headline still works, the idea is wrong. Then:

- It looks like a different studio made it: its own colour, type and layout.
- A button does the same job as the gesture. Reduced motion and no WebGL each get their own version.
- The phone version is laid out for an upright screen, and scrolling past always works.
- Someone else’s words and pictures look as good in it as ours. Say exactly how to make each picture.
- Every picture and sound is original, with its script in `assets-src`. No real brands, and nobody’s signature look.

## The bar for its effect

It must be something a coding agent cannot produce on its own, and it must hold up in production:

- Holds 60 fps at the default tier on a mid-range laptop, with a lower tier for phones.
- Allocates nothing per frame, and returns the GPU object count to zero after `dispose()` (`/lab?harness` checks this).
- Stays within 40 KB gzipped, excluding the shared runtime (`npm run registry` prints sizes).
- Declares reduced-motion behaviour and a CSS fallback, works with touch and keyboard, and keeps text in the DOM.
- Ships presets that look finished on their own, and guidance that says when not to use it.

## Before opening a pull request

- Run `npm run typecheck`, `npm test` and `npm run build`.
- Run `/lab?harness` locally and include the result for any engine change.
- For visual changes, include a short recording at desktop and mobile sizes.
- Keep unrelated refactors and generated output (`apps/web/public/r`, `llms.txt`) out of the change.
- Never include credentials, private data or assets you do not have the right to publish.
