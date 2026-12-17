# Contributing to Outcraft UI

Thank you for helping improve component discovery. Quality and provenance matter more than raw component counts.

## Get started

1. Fork and clone the repository.
2. Use Node.js 24 and run `npm ci`.
3. Run `npm run build`, `npm test` and `npm run dev`.
4. Make a focused change and open a pull request against `main`.

## Where to work

| Path | Responsibility |
| --- | --- |
| `data/sources.mjs` | Upstream source definitions |
| `scripts/upstream.mjs` | Import adapters |
| `lib/taxonomy.mjs` | Component classification |
| `lib/search.mjs` | Shared search ranking |
| `site/` | Catalogue interface and demo fixtures |
| `api/` and `bin/` | MCP entry points |
| `test/` | Automated checks |

## Adding a library or component

Use an official feed or repository and record its license, source, version and install method. Preserve meaningful implementation variants. Do not republish restricted source, paid components or assets without permission. If a component cannot be bundled lawfully or reliably, index its upstream reference instead.

For a new live demo, follow the [preview requirements](docs/preview-expansion.md). Test the actual component, not an approximate recreation or an embedded documentation page. Check rendering, interaction, clipping, responsive behavior and reduced motion where relevant.

## Before opening a pull request

- Run `npm run build` and `npm test`.
- Add regression coverage for changed search, ingestion or MCP behavior.
- For UI changes, include screenshots or a short recording and check desktop, mobile and keyboard interaction.
- For install claims, describe the actual project fixture, versions and commands used.
- Keep unrelated refactors and generated data churn out of the change.
- Never include credentials, private data or unreviewed executable upstream code.

The Catalogue workflow runs on pull requests. A passing CI run is required evidence, not a substitute for reviewing a visual or compatibility change.

By contributing, you agree that your original contributions are licensed under the project's MIT license. Third-party material must retain its own applicable notices and terms.
