<div align="center">
  <a href="https://ybc-ui-components.vercel.app/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="site/brand/lockup-dark.svg">
      <img src="site/brand/lockup-light.svg" width="480" alt="Outcraft — Good isn’t good enough.">
    </picture>
  </a>
  <h1>Outcraft UI</h1>
  <p><strong>Discover the right component. Build without starting over.</strong></p>
  <p>18 original components built by Outcraft, a cross-library catalogue of genuine live demos, and MCP for coding agents.</p>
  <p><a href="https://ybc-ui-components.vercel.app/"><strong>Explore catalogue →</strong></a> · <a href="#outcraft-originals">Originals</a> · <a href="#quick-start">Connect MCP</a> · <a href="CONTRIBUTING.md">Contribute</a></p>
  <p>
    <a href="https://github.com/ybbb123/ybc-ui-components/actions/workflows/catalogue.yml"><img alt="Catalogue CI" src="https://github.com/ybbb123/ybc-ui-components/actions/workflows/catalogue.yml/badge.svg?branch=main"></a>
    <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-101010?style=flat"></a>
  </p>
</div>

## Outcraft Originals

**18 independently built, MIT-licensed components.** Original artwork, interactions and implementation, using native HTML, CSS and JavaScript without third-party packages or assets.

<p align="center">
  <a href="https://ybc-ui-components.vercel.app/?component=ybc-originals%2Frevision-wipe"><img src="site/thumbnails/ybc-originals--revision-wipe.webp" alt="Revision Wipe — interactive before and after comparison" width="31%"></a>
  <a href="https://ybc-ui-components.vercel.app/?component=ybc-originals%2Fwaypoint-story"><img src="site/thumbnails/ybc-originals--waypoint-story.webp" alt="Waypoint Story — navigable story carousel" width="31%"></a>
  <a href="https://ybc-ui-components.vercel.app/?component=ybc-originals%2Ffield-lens"><img src="site/thumbnails/ybc-originals--field-lens.webp" alt="Field Lens — interactive map magnifier" width="31%"></a><br>
  <sub><a href="https://ybc-ui-components.vercel.app/?component=ybc-originals%2Frevision-wipe">Revision Wipe</a> · <a href="https://ybc-ui-components.vercel.app/?component=ybc-originals%2Fwaypoint-story">Waypoint Story</a> · <a href="https://ybc-ui-components.vercel.app/?component=ybc-originals%2Ffield-lens">Field Lens</a></sub>
</p>

| Collection | Components |
| :--- | :--- |
| Motion & effects | Gradient Tide, Cursor Lantern, Depth Deck, Kinetic Heading, Circuit Trace, Mosaic Sweep, Orbit Signals, Survey Lines |
| Interaction & navigation | Elastic Rail, Revision Wipe, Waypoint Story, Field Lens, Order Board, Milestone Meter, Tool Harbor |
| Interface compositions | Terrain Board, Catalog Scout, Garden Dispatch |

[Explore original source and usage →](site/demos/originals/README.md) · [Browse the catalogue →](https://ybc-ui-components.vercel.app/)

Originals are first-party implementations, not publisher ports. Shared interaction concepts are labeled as alternatives; third-party demos remain separately attributed to their respective libraries.

## Quick start

**In your browser:** [Open the catalogue →](https://ybc-ui-components.vercel.app/)

**In your coding agent:** connect the hosted MCP using one command. No local registry checkout or API key required.

### Connect your agent

**Codex**

```sh
codex mcp add outcraft-ui --url https://ybc-ui-components.vercel.app/mcp
```

**Claude Code**

```sh
claude mcp add --transport http outcraft-ui https://ybc-ui-components.vercel.app/mcp
```

<details>
<summary><strong>Cursor and other HTTP MCP clients</strong></summary>

Add this to your client's MCP configuration:

```json
{
  "mcpServers": {
    "outcraft-ui": {
      "url": "https://ybc-ui-components.vercel.app/mcp"
    }
  }
}
```

</details>

<details>
<summary><strong>Local stdio transport</strong></summary>

Requires Node.js 24 and Git.

```sh
codex mcp add outcraft-ui -- npx --yes --package=github:ybbb123/ybc-ui-components outcraft-ui-mcp
```

The process fetches the published index and keeps it in memory. Existing `ybc-ui-mcp` commands, configured server aliases and component IDs remain supported. Use the same npm command in other stdio-compatible clients. Review the repository before executing remote packages.

</details>

### Give it something to find

Try asking your agent:

> **“Find an accessible React command palette with keyboard navigation.”**  
> Compare compatible implementations, check dependencies and licensing, and explain the installation steps before adding one.

Or explore a visual direction:

> **“Find subtle text reveals and interactive backgrounds for a minimal landing page.”**  
> Prioritize components that match my project's framework and dependencies.

---

## Explore upstream components

Discover genuine demos from other UI libraries, with publisher attribution and upstream source links.

<p align="center">
  <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Forbiting-circles"><img src="site/thumbnails/magic-ui--orbiting-circles.webp" alt="Orbiting Circles" width="46%"></a>
  <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fretro-grid"><img src="site/thumbnails/magic-ui--retro-grid.webp" alt="Retro Grid" width="46%"></a><br>
  <sub><a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Forbiting-circles"><strong>Orbiting Circles</strong></a> · <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fretro-grid"><strong>Retro Grid</strong></a> — Magic UI</sub>
</p>

<p align="center">
  <a href="https://ybc-ui-components.vercel.app/?component=cult-ui%2Fdynamic-island"><img src="site/thumbnails/cult-ui--dynamic-island.webp" alt="Dynamic Island" width="46%"></a>
  <a href="https://ybc-ui-components.vercel.app/?component=kibo-ui%2Fcomparison"><img src="site/thumbnails/kibo-ui--comparison.webp" alt="Comparison" width="46%"></a><br>
  <sub><a href="https://ybc-ui-components.vercel.app/?component=cult-ui%2Fdynamic-island"><strong>Dynamic Island</strong></a> · Cult UI &nbsp; / &nbsp; <a href="https://ybc-ui-components.vercel.app/?component=kibo-ui%2Fcomparison"><strong>Comparison</strong></a> · Kibo UI</sub>
</p>

<p align="center"><a href="https://ybc-ui-components.vercel.app/?category=Featured"><strong>Explore more →</strong></a></p>

### 🔎 Find it your way.

- **Search by intent** — describe what you need, or search for a component by name.
- **Compare alternatives** — related implementations are grouped together, with filters for your framework, library and license.
- **Check before you install** — inspect upstream source references, dependencies and installation instructions.
- **Take it into your editor** — the MCP exposes the same searchable index to your coding agent.

*Build with Outcraft Originals or discover the right existing component across the wider UI ecosystem.*

## Built for coding agents

Your agent can find actual components instead of guessing what to recreate. **Discovery first, details on demand.**

| Tool | Purpose |
| :--- | :--- |
| `search_components` | **Discover** ranked component families or individual implementations with natural-language, keyword and structured filters. |
| `get_component` | **Inspect** source references, previews, dependencies, licensing and related variants. |
| `get_install_plan` | **Plan** installation using direct and indexed transitive dependencies, npm requirements and unresolved upstream references. |
| `list_libraries` | **Explore** indexed libraries, categories, upstream sources and snapshot dates. |

<details>
<summary><strong>Example tool call</strong></summary>

Search arguments:

```json
{
  "query": "keyboard shortcuts quick launcher",
  "framework": "React",
  "limit": 5
}
```

Pass a returned implementation ID (e.g. `shadcn/command`) to `get_component`. An indexed dependency plan is not proof of a successful clean installation.

</details>

## One index. Two ways to use it.

```mermaid
flowchart LR
  A[Upstream libraries] --> B[Unified index]
  O[Outcraft Originals] --> B
  B --> C[Web catalogue]
  B --> D[MCP server]
```

The browser and MCP use the **same ranking engine**: keyword relevance, UI vocabulary, exact-name boosts and lightweight semantic similarity.

- **Catalogue:** [Vercel](https://ybc-ui-components.vercel.app/) — the live gallery and HTTP MCP.
- **Data:** [GitHub Pages](https://ybbb123.github.io/ybc-ui-components/) — static mirror and scheduled catalogue publication; no MCP endpoint.
- **Infrastructure:** static index, no hosted embedding service or vector database required.

[Explore the architecture →](docs/architecture.md)

> [!NOTE]
> The web gallery shows bundled demos only. The [complete index](https://ybbb123.github.io/ybc-ui-components/data/catalogue.json) and MCP include additional implementations. See [preview coverage](https://ybc-ui-components.vercel.app/data/preview-coverage.json) for exact coverage by library. Indexing is not independent install verification.

## Develop locally

**Prerequisites:** Node.js 24 and Git.

```sh
git clone https://github.com/ybbb123/ybc-ui-components.git
cd ybc-ui-components
npm ci
npm run build
npm test
npm run dev
```

Open [localhost:4173](http://127.0.0.1:4173/) for the catalogue, or connect to `http://127.0.0.1:4173/mcp`.

The build uses the committed snapshot. Run `npm run sync` to refresh upstream metadata.

## Make it better.

Outcraft UI is open source. Original components, library integrations, authentic previews, reproducible compatibility fixes and search improvements are welcome.

| Start here | |
| :--- | :--- |
| [**Contributing**](CONTRIBUTING.md) | Set up the project and submit a focused change. |
| [**Preview expansion**](docs/preview-expansion.md) | Add genuine, runnable component demos. |
| [**Roadmap**](docs/ROADMAP.md) | Explore priorities and future direction. |
| [**Research**](docs/RESEARCH.md) | Understand the decisions behind the project. |
| [**Security**](SECURITY.md) | Report vulnerabilities responsibly. |

Found something broken or missing? [Open an issue →](https://github.com/ybbb123/ybc-ui-components/issues/new/choose)

## Star History

If Outcraft UI helps you build, a GitHub star helps other developers discover it.

<p align="center">
  <a href="https://www.star-history.com/?repos=ybbb123%2Fybc-ui-components&amp;type=date">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=ybbb123/ybc-ui-components&amp;type=date&amp;theme=dark&amp;legend=top-left">
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=ybbb123/ybc-ui-components&amp;type=date&amp;legend=top-left">
      <img alt="Outcraft UI GitHub Star History" src="https://api.star-history.com/chart?repos=ybbb123/ybc-ui-components&amp;type=date&amp;legend=top-left" width="720">
    </picture>
  </a>
</p>

## License

Original Outcraft UI code is [MIT licensed](LICENSE). Third-party components, examples and assets retain their respective licenses and copyright notices. Review upstream terms before reuse or redistribution.

<div align="center"><sub>Built by Outcraft. Good isn’t good enough.</sub></div>
