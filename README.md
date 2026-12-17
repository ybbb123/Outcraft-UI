<div align="center">
  <a href="https://ybc-ui-components.vercel.app/"><img src="site/favicon.svg" width="64" height="64" alt="YBC UI logo"></a>
  <h1>YBC UI</h1>
  <h3>Discover the right component. Build without starting over.</h3>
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

<br>

## Less searching. More building.

**The right component probably already exists.** The hard part is finding it, understanding how it works and choosing an implementation that fits your stack.

YBC UI connects the discovery process to the actual development workflow — from visual inspiration to source code.

<table>
  <tr>
    <td width="50%" valign="top">
      <sub><strong>01 / DISCOVER</strong></sub>
      <h3>Search by intent.</h3>
      Find components using natural language or exact names. Narrow results by framework, library, category and license.
    </td>
    <td width="50%" valign="top">
      <sub><strong>02 / COMPARE</strong></sub>
      <h3>See the alternatives.</h3>
      Explore related implementations, interact with available live demos and compare their technical requirements.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <sub><strong>03 / INTEGRATE</strong></sub>
      <h3>Know what you're installing.</h3>
      Inspect upstream source, dependencies, installation commands and license information before adding a component.
    </td>
    <td valign="top">
      <sub><strong>04 / AUTOMATE</strong></sub>
      <h3>Give your agent the same tools.</h3>
      Search and retrieve component information directly from your coding environment through MCP.
    </td>
  </tr>
</table>

<sub><strong>OPEN SOURCE &nbsp; / &nbsp; CROSS-LIBRARY &nbsp; / &nbsp; NO API KEY REQUIRED</strong></sub>

## Quick start

*Choose how you want to explore.*

**In your browser:** [Open the catalogue →](https://ybc-ui-components.vercel.app/)

**In your coding agent:** connect the hosted MCP using one command. No local registry checkout or API key required.

### 1. Connect MCP

**Codex**

```sh
codex mcp add ybc-ui --url https://ybc-ui-components.vercel.app/mcp
```

**Claude Code**

```sh
claude mcp add --transport http ybc-ui https://ybc-ui-components.vercel.app/mcp
```

<details>
<summary><strong>Cursor and other HTTP MCP clients</strong></summary>

Add this to your client's MCP configuration:

```json
{
  "mcpServers": {
    "ybc-ui": {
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
codex mcp add ybc-ui -- npx --yes --package=github:ybbb123/ybc-ui-components ybc-ui-mcp
```

The process fetches the published index and keeps it in memory. Use the same npm command in other stdio-compatible clients. Review the repository before executing remote packages.

</details>

### 2. Describe what you're building

Try asking your agent:

> **“Find an accessible React command palette with keyboard navigation.”**  
> Compare compatible implementations, check dependencies and licensing, and explain the installation steps before adding one.

Or explore a visual direction:

> **“Find subtle text reveals and interactive backgrounds for a minimal landing page.”**  
> Prioritize components that match my project's framework and dependencies.

### 3. Inspect, compare, integrate

Let your agent find candidates first, inspect the most relevant implementations, and then review their installation requirements against your project.

## Built for coding agents

The MCP exposes four focused tools. **Discovery first, details on demand.**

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

YBC UI is open source. New library integrations, authentic previews, reproducible compatibility fixes and search improvements are welcome.

| Start here | |
| :--- | :--- |
| [**Contributing**](CONTRIBUTING.md) | Set up the project and submit a focused change. |
| [**Preview expansion**](docs/preview-expansion.md) | Add genuine, runnable component demos. |
| [**Roadmap**](docs/ROADMAP.md) | Explore priorities and future direction. |
| [**Research**](docs/RESEARCH.md) | Understand the decisions behind the project. |
| [**Security**](SECURITY.md) | Report vulnerabilities responsibly. |

Found something broken or missing? [Open an issue →](https://github.com/ybbb123/ybc-ui-components/issues/new/choose)

## License

Original YBC UI code is [MIT licensed](LICENSE). Third-party components, examples and assets retain their respective licenses and copyright notices. Review upstream terms before reuse or redistribution.

<br>

<div align="center">
  <img src="site/favicon.svg" width="28" height="28" alt="YBC UI">
  <p><strong>Try it. Compare it. Use it.</strong></p>
  <sub>Open source, for people who build.</sub>
</div>
