<div align="center">
  <a href="https://ybc-ui-components.vercel.app/"><img src="site/favicon.svg" width="64" height="64" alt="YBC UI logo"></a>
  <h1>YBC UI</h1>
  <p><strong>Discover the right component. Build without starting over.</strong></p>
  <p>One searchable catalogue of UI libraries, with live previews, comparisons and MCP for coding agents.</p>
  <p><a href="https://ybc-ui-components.vercel.app/"><strong>Explore catalogue →</strong></a> &nbsp;·&nbsp; <a href="#quick-start">Connect MCP</a> &nbsp;·&nbsp; <a href="CONTRIBUTING.md">Contribute</a></p>
  <p>
    <a href="https://github.com/ybbb123/ybc-ui-components/actions/workflows/catalogue.yml"><img alt="Catalogue CI" src="https://github.com/ybbb123/ybc-ui-components/actions/workflows/catalogue.yml/badge.svg?branch=main"></a>
    <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-5941CE?style=flat"></a>
  </p>
</div>

<p align="center">
  <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fanimated-beam"><img src="site/thumbnails/beam-entry-desktop.svg" alt="Animated Beam component demonstration" width="760"></a><br>
  <sub>Animated Beam · Magic UI — <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fanimated-beam">Try the live demo</a></sub>
</p>

## Explore what you can build

<table>
  <tr>
    <td align="center" width="50%">
      <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Forbiting-circles"><img src="site/thumbnails/magic-ui--orbiting-circles.webp" alt="Orbiting Circles component preview" width="330"></a><br>
      <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Forbiting-circles"><strong>Orbiting Circles</strong></a> <sub>· Magic UI</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fretro-grid"><img src="site/thumbnails/magic-ui--retro-grid.webp" alt="Retro Grid component preview" width="330"></a><br>
      <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fretro-grid"><strong>Retro Grid</strong></a> <sub>· Magic UI</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="https://ybc-ui-components.vercel.app/?component=cult-ui%2Fdynamic-island"><img src="site/thumbnails/cult-ui--dynamic-island.webp" alt="Dynamic Island component preview" width="330"></a><br>
      <a href="https://ybc-ui-components.vercel.app/?component=cult-ui%2Fdynamic-island"><strong>Dynamic Island</strong></a> <sub>· Cult UI</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://ybc-ui-components.vercel.app/?component=kibo-ui%2Fcomparison"><img src="site/thumbnails/kibo-ui--comparison.webp" alt="Comparison component preview" width="330"></a><br>
      <a href="https://ybc-ui-components.vercel.app/?component=kibo-ui%2Fcomparison"><strong>Comparison</strong></a> <sub>· Kibo UI</sub>
    </td>
  </tr>
</table>

<p align="center"><a href="https://ybc-ui-components.vercel.app/?category=Featured"><strong>Explore the featured collection →</strong></a></p>

## Why YBC UI?

- **One search:** discover components across libraries with keyword search, semantic suggestions and framework filters.
- **Real previews:** interact with bundled component demos and compare available implementations.
- **Build-ready information:** inspect original source references, dependencies, licenses and installation instructions.
- **Agent-native:** discover the same components through MCP, without an API key or a local registry checkout.

The live gallery contains bundled demos only. The [complete index](https://ybbb123.github.io/ybc-ui-components/data/catalogue.json) and MCP include additional implementations. [Preview coverage](https://ybc-ui-components.vercel.app/data/preview-coverage.json) lists the exact coverage by library. Indexing does not mean a component has passed an independent installation test.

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
flowchart LR
  A[Upstream libraries] --> B[Unified index]
  B --> C[Web catalogue]
  B --> D[MCP server]
```

The [Vercel site](https://ybc-ui-components.vercel.app/) hosts the gallery and HTTP MCP. [GitHub Pages](https://ybbb123.github.io/ybc-ui-components/) is the static mirror and scheduled catalogue data host; it does not serve MCP.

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

## Project resources

Contributions are welcome: new source adapters, genuine previews, compatibility fixes and better search relevance. Start with the contributor guide.

| Resource | Details |
| --- | --- |
| [Contributing guide](CONTRIBUTING.md) | Setup, development checks and submission expectations |
| [Preview expansion](docs/preview-expansion.md) | Guidelines for adding authentic, working demos |
| [Roadmap](docs/ROADMAP.md) | Current priorities and longer-term direction |
| [Research](docs/RESEARCH.md) | Background and architecture decisions |
| [Security](SECURITY.md) | Responsible vulnerability reporting |

Found a broken preview, incorrect install command or missing library? [Open an issue](https://github.com/ybbb123/ybc-ui-components/issues/new/choose).

## License

Original YBC UI code is [MIT licensed](LICENSE). Third-party components, examples and assets remain subject to their own licenses and copyright notices. See the component's upstream license and source information in the catalogue before reusing or redistributing it.

<div align="center">
  <sub>Try it. Compare it. Use it.</sub>
</div>
