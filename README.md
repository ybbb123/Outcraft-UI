# YBC UI Components

A searchable catalogue of UI component implementations from upstream registries and package libraries. Browse by component family, compare alternatives, preview the originals, and retrieve source, dependency and license information from an editor.

- [Browse the live catalogue](https://ybc-ui-components.vercel.app/)
- [GitHub Pages static mirror](https://ybbb123.github.io/ybc-ui-components/)
- [Connect an MCP client](#connect-an-agent)
- [Research and architecture decisions](docs/RESEARCH.md)

## Connect an agent

Use the stdio transport to connect through npm with no repository checkout. The process fetches the current index from GitHub and holds it in memory.

```sh
codex mcp add ybc-ui -- npx --yes --package=github:ybbb123/ybc-ui-components ybc-ui-mcp
```

Use the same `npx` command and arguments in a client that accepts stdio MCP configuration. The live Streamable HTTP endpoint is `https://ybc-ui-components.vercel.app/mcp`.

Codex CLI with an HTTP deployment

```sh
codex mcp add ybc-ui --url https://ybc-ui-components.vercel.app/mcp
```

Claude Code

```sh
claude mcp add --transport http ybc-ui https://ybc-ui-components.vercel.app/mcp
```

Cursor or another client with a Streamable HTTP URL config

```json
{
  "mcpServers": {
    "ybc-ui": {
      "url": "https://ybc-ui-components.vercel.app/mcp"
    }
  }
}
```

| Tool | Returns |
| --- | --- |
| `search_components` | Ranked and paginated families or individual implementations. Filter by library, framework, category, license, or type. |
| `get_component` | Original preview and source links, installation, license evidence, listed dependencies and related implementations. |
| `get_install_plan` | Direct and indexed transitive registry dependencies, npm requirements, and references still resolved by the upstream installer. `complete` describes the indexed dependency graph; a clean installation is not verified. |
| `list_libraries` | Library IDs, supported categories, upstream sources and snapshot dates. |

Try `search_components` with `{"query":"keyboard shortcuts quick launcher","framework":"React","limit":5}`, then pass an ID such as `shadcn/command` to `get_component`.

## Catalogue and sync

Vercel is the primary site and hosts the live HTTP MCP endpoint. GitHub Pages serves a static mirror and the JSON data published by the scheduled GitHub workflow; it does not serve `/mcp`. The two catalogues can briefly reflect different snapshots because their deployments are independent. Use Vercel for shared links.

The [versioned JSON catalogue](https://ybbb123.github.io/ybc-ui-components/data/catalogue.json) is public. GitHub Actions rebuilds Pages on pushes to `main`. The Monday and Thursday refresh at 04:27 UTC reads official feeds, npm manifests, docs indexes, and pinned repository license evidence. Manual refreshes are available from the Catalogue workflow. A failing or unexpectedly shrinking upstream keeps its last successful snapshot. A failed build leaves the existing Pages publication in place. GitHub can [disable scheduled runs after 60 days of inactivity on public repositories](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

Grouped search uses a UI vocabulary to link equivalent implementations. Each independently installable variant keeps its own ID, provenance and license. Verified byte-identical manifests within a library can share an entry with aliases. Search combines weighted BM25, exact-name boosts, UI concept terms and cosine similarity over quantized Stanford GloVe vectors. The browser and MCP run the same ranking code. No API key, vector store or hosted inference is required.

The live gallery only shows implementations with a bundled, on-site demo. These demos start automatically as cards enter view (except motion-heavy examples when reduced motion is enabled) and release offscreen frames. Preview artwork, where available, comes from the real demo and remains visible while it starts. No publisher pages are embedded. The complete source and installation index remains available through Catalogue JSON and MCP; a direct link to an indexed item without a local demo opens its information without a Preview tab.
The [preview coverage report](https://ybc-ui-components.vercel.app/data/preview-coverage.json) gives exact hosted and missing implementation counts and IDs per library, independent of badges or family counts. A hosted demo is not a guarantee of exhaustive browser or interaction testing.

The Featured collection is curated in `site/examples.mjs`. New shadcn previews use pinned MIT-licensed New York v4 Radix components in local fixtures; Nova code and installation metadata remain distinct and are labeled. The inspector compares locally hosted variants only, can narrow both stages to phone width, and identifies upstream source separately from demo HTML.

The build compiles pinned Magic UI component and example pairs from https://magicui.design/r/ (MIT, see `data/magic-ui-license.txt`). The HTML snapshot contains examples from Shoelace and daisyUI documentation with their package licenses copied to `dist/demos`. Both snapshots in `data/*demos.json.gz.b64` store gzip-compressed JSON as base64. Review source and license changes before refreshing them. Scheduled metadata updates never compile newly fetched examples. The site also uses Geist and Lucide under the licenses in the site folder. Publisher trademarks belong to their owners.

For shadcn components, initialize your project with the listed Radix or Base foundation first. The add command resolves component names using your project’s configuration. For recipes, follow the documentation after installing prerequisites. Search groups full term matches and prefixes ahead of broader partial or semantic suggestions. The MCP returns the group in each item’s `tier` field. Vercel deployment is disabled on the generated `catalogue-data` branch. Main continues to deploy normally.

## Development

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
