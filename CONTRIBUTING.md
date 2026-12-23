# Contributing to Outcraft UI

Outcraft ships a small number of Originals, each held to a high bar. A new Original, a better preset or a sharper shader is worth more than a long list of effects.

## Get started

1. Fork and clone the repository.
2. Use Node.js 24 and run `npm ci`.
3. Run `npm run dev`, `npm test` and `npm run typecheck`.
4. Make a focused change and open a pull request against `next` (or `main` once v2 has shipped).

## Where to work

| Path | Responsibility |
| --- | --- |
| `packages/originals/src/<slug>/` | One Original: schema, presets, guidance, engine |
| `packages/core/` | Schema system, runtime, `mount()` |
| `packages/gl/` | WebGL2 toolkit and GLSL chunks |
| `packages/motion/` | Springs, easing, sequencing |
| `packages/react/` | React adapter |
| `packages/mcp/`, `api/` | MCP server and its Vercel function |
| `apps/web/` | The site, Studio and quality harness |
| `scripts/registry.mjs` | Registry, `llms.txt` and size measurement |
| `legacy/` | The frozen v1 catalogue (see its own README) |

## The bar for an Original

An Original must be something a coding agent cannot produce on its own, and it must hold up in production:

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
