<div align="center">
  <a href="https://ybc-ui-components.vercel.app/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="site/brand/lockup-dark.svg">
      <img src="site/brand/lockup-light.svg" width="480" alt="Outcraft — Good isn’t good enough.">
    </picture>
  </a>
  <h1>Outcraft UI</h1>
  <p><strong>Discover the right component. Build without starting over.</strong></p>
  <p>Search, preview and compare UI components across libraries, including our own Outcraft Originals. Bring the same catalogue into your coding agent with MCP.</p>
  <p><a href="https://ybc-ui-components.vercel.app/"><strong>Explore catalogue →</strong></a> · <a href="#quick-start">Connect MCP</a> · <a href="CONTRIBUTING.md">Contribute</a></p>
  <p>
    <a href="https://github.com/ybbb123/Outcraft-UI/actions/workflows/catalogue.yml"><img alt="Catalogue CI" src="https://github.com/ybbb123/Outcraft-UI/actions/workflows/catalogue.yml/badge.svg?branch=main"></a>
    <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-101010?style=flat"></a>
  </p>
</div>

<p align="center">
  <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fanimated-beam"><img src="site/thumbnails/beam-entry-desktop.svg" alt="Animated Beam component demonstration" width="760"></a><br>
  <sub>Animated Beam · Magic UI — <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fanimated-beam">Try the live demo</a></sub>
</p>

> One catalogue for discovering UI. Original components, real cross-library previews and an MCP for your coding agent. No API key required.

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
codex mcp add outcraft-ui -- npx --yes --package=github:ybbb123/Outcraft-UI outcraft-ui-mcp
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

## ✨ Explore the components

Explore genuine demos from across the UI ecosystem, including [Outcraft Originals](site/demos/originals/README.md) — our independently built, MIT-licensed components.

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

*Build with our originals or find the right component from an existing library.*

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
git clone https://github.com/ybbb123/Outcraft-UI.git
cd Outcraft-UI
npm ci
npm run build
npm test
npm run dev
```

Open [localhost:4173](http://127.0.0.1:4173/) for the catalogue, or connect to `http://127.0.0.1:4173/mcp`.

The build uses the committed snapshot. Run `npm run sync` to refresh upstream metadata.

## Make it better.

Outcraft UI is open source. Original components, new library integrations, authentic previews, reproducible compatibility fixes and search improvements are welcome.

| Start here | |
| :--- | :--- |
| [**Contributing**](CONTRIBUTING.md) | Set up the project and submit a focused change. |
| [**Preview expansion**](docs/preview-expansion.md) | Add genuine, runnable component demos. |
| [**Roadmap**](docs/ROADMAP.md) | Explore priorities and future direction. |
| [**Research**](docs/RESEARCH.md) | Understand the decisions behind the project. |
| [**Security**](SECURITY.md) | Report vulnerabilities responsibly. |

Found something broken or missing? [Open an issue →](https://github.com/ybbb123/Outcraft-UI/issues/new/choose)

## Star History

If Outcraft UI helps you build, a GitHub star helps other developers discover it.

<p align="center">
  <a href="https://www.star-history.com/?repos=ybbb123%2FOutcraft-UI&amp;type=date">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=ybbb123/Outcraft-UI&amp;type=date&amp;theme=dark&amp;legend=top-left">
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=ybbb123/Outcraft-UI&amp;type=date&amp;legend=top-left">
      <img alt="Outcraft UI GitHub Star History" src="https://api.star-history.com/chart?repos=ybbb123/Outcraft-UI&amp;type=date&amp;legend=top-left" width="720">
    </picture>
  </a>
</p>

## License

Original Outcraft UI code is [MIT licensed](LICENSE). Third-party components, examples and assets retain their respective licenses and copyright notices. Review upstream terms before reuse or redistribution.

<div align="center"><sub>Built by Outcraft. Good isn’t good enough.</sub></div>
