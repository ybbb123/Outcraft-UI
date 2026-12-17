<div align="center">
  <a href="https://ybc-ui-components.vercel.app/">
    <img src="site/favicon.svg" alt="YBC UI" width="80" height="80">
  </a>
  <h1>YBC UI</h1>
  <p><strong>Find the right component. Compare alternatives. Build with it.</strong></p>
  <p>A cross-library UI component catalogue and MCP server for developers and AI coding agents.</p>
  <p>
    <a href="https://ybc-ui-components.vercel.app/"><strong>Explore components</strong></a> ·
    <a href="#quick-start"><strong>Connect your agent</strong></a> ·
    <a href="CONTRIBUTING.md">Contribute</a>
  </p>
  <p>
    <a href="https://github.com/ybbb123/ybc-ui-components/actions/workflows/catalogue.yml"><img alt="Catalogue CI" src="https://github.com/ybbb123/ybc-ui-components/actions/workflows/catalogue.yml/badge.svg?branch=main"></a>
    <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-5941CE"></a>
  </p>
</div>

## One place to discover UI

Finding a component shouldn't mean opening a dozen library websites, guessing which implementation fits your stack, or asking an agent to recreate something that already exists.

YBC UI brings independent component libraries into a single searchable index. Browse original implementations, compare related variants, inspect their dependencies and connect the same discovery tools to your coding agent.

<a href="https://ybc-ui-components.vercel.app/">
  <img src="site/thumbnails/magic-ui--animated-beam.webp" alt="Animated Beam preview from Magic UI" width="32%">
  <img src="site/thumbnails/shadcn--accordion.webp" alt="Accordion preview from shadcn" width="32%">
  <img src="site/thumbnails/magic-ui--neon-gradient-card.webp" alt="Neon Gradient Card preview from Magic UI" width="32%">
</a>

<sub>Actual component preview artwork from the catalogue. Explore the website to interact with available live demos.</sub>

- **Discover:** search by component name, intent, framework, category, library or license.
- **Compare:** explore related implementations together instead of treating every variation as a separate concept.
- **Preview:** interact with bundled, on-site demos and inspect supported variants at desktop or phone widths.
- **Integrate:** retrieve upstream source references, install commands, dependencies and license evidence.
- **Use with AI:** access the same catalogue through a remote or local Model Context Protocol (MCP) server.
- **Stay current:** scheduled upstream refreshes with last-known-good snapshots when an import fails.

The live gallery intentionally shows only bundled demos. The [full index](https://ybbb123.github.io/ybc-ui-components/data/catalogue.json) and MCP include additional implementations without local previews. Indexed does not mean independently build-verified.

[See exact preview coverage by library](https://ybc-ui-components.vercel.app/data/preview-coverage.json), including the IDs not yet hosted. The [Vercel site](https://ybc-ui-components.vercel.app/) is the main gallery and HTTP MCP host. [GitHub Pages](https://ybbb123.github.io/ybc-ui-components/) is a static mirror and publishes the scheduled catalogue data; it does not serve `/mcp`.

## Quick start

No API key or local registry checkout is required for the hosted MCP.

### Codex

```sh
codex mcp add ybc-ui --url https://ybc-ui-components.vercel.app/mcp
```

### Claude Code

```sh
claude mcp add --transport http ybc-ui https://ybc-ui-components.vercel.app/mcp
```

### Cursor and other HTTP MCP clients

Add the following to your client's MCP configuration:

```json
{
  "mcpServers": {
    "ybc-ui": {
      "url": "https://ybc-ui-components.vercel.app/mcp"
    }
  }
}
```

<details>
<summary>Prefer a local stdio process?</summary>

Requires Node.js 24 and Git.

```sh
codex mcp add ybc-ui -- npx --yes --package=github:ybbb123/ybc-ui-components ybc-ui-mcp
```

The local process fetches the published index and keeps it in memory. The same npm command can be used with other stdio-compatible clients. Review the repository before executing remote packages.

</details>

Then ask your agent something like:

> Find an accessible React command palette with keyboard navigation. Compare compatible implementations, check dependencies and licensing, and explain the installation steps before adding one.

## MCP tools

| Tool | Purpose |
| --- | --- |
| `search_components` | Find ranked families or implementations using natural language, keywords and filters. |
| `get_component` | Inspect a component's source, preview, installation, license evidence and related implementations. |
| `get_install_plan` | Inspect direct and indexed transitive dependencies, npm requirements and unresolved upstream references. |
| `list_libraries` | Discover indexed libraries, categories, sources and snapshot dates. |

Example search arguments:

```json
{
  "query": "keyboard shortcuts quick launcher",
  "framework": "React",
  "limit": 5
}
```

Pass a returned implementation ID (for example, `shadcn/command`) to `get_component`. Review the installation plan against your project's actual dependencies. An indexed dependency graph is not proof of a successful clean installation.

## How it works

```mermaid
flowchart TD
    A["Upstream registries and libraries"] --> B["Import, normalize and group"]
    B --> C["Versioned catalogue and search index"]
    C --> D["Web catalogue"]
    C --> E["MCP server"]
    D --> F["Developers"]
    E --> G["Coding agents"]
```

The browser and MCP share a ranking engine combining keyword relevance, UI vocabulary, exact-name boosts and lightweight semantic similarity. The published index is static; no hosted embedding service or vector database is required.

Read the [technical guide](docs/architecture.md) for implementation details, data refreshes, deployment and limitations.

## Development

Requires Node.js 24 and Git.

```sh
git clone https://github.com/ybbb123/ybc-ui-components.git
cd ybc-ui-components
npm ci
npm run build
npm test
npm run dev
```

Open [localhost:4173](http://127.0.0.1:4173/) for the catalogue, or use `http://127.0.0.1:4173/mcp` for local MCP testing. The build uses the committed snapshot; `npm run sync` refreshes upstream metadata.

## Contributing

Contributions are welcome, especially reliable source adapters, genuine component previews, reproducible compatibility fixes and search relevance improvements.

| Resource | Details |
| --- | --- |
| [Contributing guide](CONTRIBUTING.md) | Setup, development checks and submission expectations |
| [Preview expansion](docs/preview-expansion.md) | Guidelines for adding authentic, working demos |
| [Roadmap](docs/ROADMAP.md) | Current priorities and longer-term direction |
| [Research](docs/RESEARCH.md) | Background and architecture decisions |
| [Security](SECURITY.md) | Responsible vulnerability reporting |

Found a broken preview, incorrect install command or missing library? [Open an issue](https://github.com/ybbb123/ybc-ui-components/issues/new/choose).

## License & acknowledgements

YBC UI's original project code is [MIT licensed](LICENSE). Individual components, examples, assets and trademarks retain their upstream licenses and terms. Inclusion in the index does not grant additional redistribution rights.

Thanks to the authors and maintainers of the libraries, tools and open-source resources that make the catalogue possible.

<div align="center">
  <sub>Try it. Compare it. Use it.</sub>
</div>
