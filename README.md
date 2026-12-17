<div align="center">
  <a href="https://ybc-ui-components.vercel.app/"><img src="docs/assets/readme-hero.svg" alt="YBC UI — UI, without the hunt. Find it. Compare it. Build with it." width="100%"></a>
  <h3>A component discovery engine for developers and AI coding agents.</h3>
  <p><a href="https://ybc-ui-components.vercel.app/"><strong>Explore components ↗</strong></a> &nbsp;·&nbsp; <a href="#quick-start"><strong>Connect your agent</strong></a> &nbsp;·&nbsp; <a href="CONTRIBUTING.md">Contribute</a></p>
  <p>
    <a href="https://github.com/ybbb123/ybc-ui-components/actions/workflows/catalogue.yml"><img alt="Catalogue CI" src="https://github.com/ybbb123/ybc-ui-components/actions/workflows/catalogue.yml/badge.svg?branch=main"></a>
    <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-5941CE?style=flat"></a>
    <a href="#quick-start"><img alt="MCP ready" src="https://img.shields.io/badge/MCP-remote%20%2B%20stdio-5941CE?style=flat"></a>
  </p>
</div>

## The best component is the one you don't have to reinvent.

UI libraries are everywhere. Finding the right implementation across them isn't easy. YBC UI brings original components into one searchable catalogue, with comparable variants, live demos, upstream references and an MCP built for your coding workflow.

### Explore the gallery

<table>
  <tr>
    <td width="50%" align="center">
      <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fanimated-beam"><img src="site/thumbnails/magic-ui--animated-beam.webp" alt="Magic UI Animated Beam preview" width="100%"></a><br>
      <strong>Animated Beam</strong><br><sub>Magic UI · Motion</sub>
    </td>
    <td width="50%" align="center">
      <a href="https://ybc-ui-components.vercel.app/?component=shadcn%2Faccordion"><img src="site/thumbnails/shadcn--accordion.webp" alt="shadcn Accordion preview" width="100%"></a><br>
      <strong>Accordion</strong><br><sub>shadcn · Core UI</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="https://ybc-ui-components.vercel.app/?component=magic-ui%2Fretro-grid"><img src="site/thumbnails/magic-ui--retro-grid.webp" alt="Magic UI Retro Grid preview" width="100%"></a><br>
      <strong>Retro Grid</strong><br><sub>Magic UI · Backgrounds</sub>
    </td>
    <td align="center">
      <a href="https://ybc-ui-components.vercel.app/?component=shoelace%2Fcolor-picker"><img src="site/thumbnails/shoelace--color-picker.webp" alt="Shoelace Color Picker preview" width="100%"></a><br>
      <strong>Color Picker</strong><br><sub>Shoelace · Inputs</sub>
    </td>
  </tr>
</table>

<sub>Authentic preview artwork from the catalogue. The linked demos retain their original implementation and attribution.</sub>

| Discover | Compare | Integrate |
| --- | --- | --- |
| Find UI by name, intent, library, framework or license. | Explore related implementations and supported live variants. | Get upstream source, dependencies, install guidance and license evidence. |

**For AI agents:** the same catalogue and hybrid search are available through MCP. No hosted embedding service or API key is required.

> [!NOTE]
> The live gallery contains bundled demos only. The [complete index](https://ybbb123.github.io/ybc-ui-components/data/catalogue.json) and MCP also include implementations without local previews. Indexing is not independent install verification.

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

<img src="docs/assets/architecture.svg" alt="Upstream libraries flow through ingestion into a unified catalogue, shared by the web catalogue and MCP server." width="100%">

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

## License & acknowledgements

YBC UI's original project code is [MIT licensed](LICENSE). Individual components, examples, assets and trademarks retain their upstream licenses and terms. Inclusion in the index does not grant additional redistribution rights.

Thanks to the authors and maintainers of the libraries, tools and open-source resources that make the catalogue possible.

<div align="center">
  <sub>Try it. Compare it. Use it.</sub>
</div>
