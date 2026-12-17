# Architecture & operations

This guide documents the current implementation. For setup and usage, see the [README](../README.md).

## Catalogue and sync

The [versioned JSON catalogue](https://ybbb123.github.io/ybc-ui-components/data/catalogue.json) is public. GitHub Actions rebuilds Pages on pushes to `main`. The Monday and Thursday refresh at 04:27 UTC reads official feeds, npm manifests, docs indexes, and pinned repository license evidence. Manual refreshes are available from the Catalogue workflow. A failing or unexpectedly shrinking upstream keeps its last successful snapshot. A failed build leaves the existing Pages publication in place. GitHub can [disable scheduled runs after 60 days of inactivity on public repositories](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

Grouped search uses a UI vocabulary to link equivalent implementations. Each independently installable variant keeps its own ID, provenance and license. Verified byte-identical manifests within a library can share an entry with aliases. Search combines weighted BM25, exact-name boosts, UI concept terms and cosine similarity over quantized Stanford GloVe vectors. The browser and MCP run the same ranking code. No API key, vector store or hosted inference is required.

The live gallery only shows implementations with a bundled, on-site demo. These demos start automatically as cards enter view (except motion-heavy examples when reduced motion is enabled) and release offscreen frames. Preview artwork, where available, comes from the real demo and remains visible while it starts. No publisher pages are embedded. The complete source and installation index remains available through Catalogue JSON and MCP; a direct link to an indexed item without a local demo opens its information without a Preview tab.

The Featured collection is curated in `site/examples.mjs`. New shadcn previews use pinned MIT-licensed New York v4 Radix components in local fixtures; Nova code and installation metadata remain distinct and are labeled. The inspector compares locally hosted variants only, can narrow both stages to phone width, and identifies upstream source separately from demo HTML.

The build compiles pinned Magic UI component and example pairs from https://magicui.design/r/ (MIT, see `data/magic-ui-license.txt`). The HTML snapshot contains examples from Shoelace and daisyUI documentation with their package licenses copied to `dist/demos`. Both snapshots in `data/*demos.json.gz.b64` store gzip-compressed JSON as base64. Review source and license changes before refreshing them. Scheduled metadata updates never compile newly fetched examples. The site also uses Geist and Lucide under the licenses in the site folder. Publisher trademarks belong to their owners.

For shadcn components, initialize your project with the listed Radix or Base foundation first. The add command resolves component names using your project’s configuration. For recipes, follow the documentation after installing prerequisites. Search groups full term matches and prefixes ahead of broader partial or semantic suggestions. The MCP returns the group in each item’s `tier` field. Vercel deployment is disabled on the generated `catalogue-data` branch. Main continues to deploy normally.

## Local development

Requires Node.js 24 and Git.

```sh
npm ci
npm run build
npm test
npm run dev
```

The local catalogue listens on `http://127.0.0.1:4173/` and the MCP on `http://127.0.0.1:4173/mcp`. Build works from the committed snapshot. For a fresh network import, run `npm run sync`. Use `-- --source=magic-ui` for one adapter, `-- --strict` to fail on any unavailable source, or `-- --allow-shrink` after verifying an intentional upstream removal.

Source definitions live in `data/sources.mjs`, adapters in `scripts/upstream.mjs`, and taxonomy in `lib/taxonomy.mjs`. Add an official feed and verify sample source, preview, package and license URLs before enabling it. Snapshots are gzip-compressed and base64-encoded for storage. Run `node scripts/words.mjs /path/to/glove-wiki-gigaword-50.gz` to refresh the compact vocabulary. The [Stanford GloVe vectors](https://nlp.stanford.edu/projects/glove/) are available under PDDL 1.0. The [Gensim distribution](https://github.com/piskvorky/gensim-data/releases/tag/glove-wiki-gigaword-50) carries the same 6B/50d model.

## Hosting

The public GitHub repository uses GitHub Actions as the Pages publishing source. The MCP runs as a stateless Vercel Node.js function or a local stdio bridge. Both cache the remote index for five minutes and fall back to the generated GitHub data branch if Pages is unavailable. For a fresh fork, configure **Settings → Pages → Build and deployment → Source → GitHub Actions**, then deploy the same repository to Vercel and update the site and MCP URLs. GitHub Pages and hosted runners are available for public repositories on GitHub Free. Vercel Hobby covers eligible personal, non-commercial projects within its included usage. [GitHub Pages plans](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) · [Vercel Hobby limits](https://vercel.com/docs/plans/hobby)

Original project code is MIT. Individual upstream entries retain their own license evidence and terms.

## Brand and compatibility

Outcraft UI is the public product name. Existing deployment URLs, legacy CLI alias `ybc-ui-mcp`, stable `ybc-originals/*` IDs and the published data branch remain unchanged to preserve links, saved components and existing MCP configurations. Migrate infrastructure addresses separately, with a verified compatibility plan.
