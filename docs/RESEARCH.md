# Upstream and architecture research

## Existing solutions

| Solution | What it solves | Registry decision |
| --- | --- | --- |
| [shadcn registry schema](https://ui.shadcn.com/docs/registry/registry-json), [item schema](https://ui.shadcn.com/docs/registry/registry-item-json), [directory](https://ui.shadcn.com/docs/directory) | An interoperable format for copy-and-paste files, target paths, packages and registry dependencies. The directory discovers publishers. | Read authoritative manifests and keep install URLs compatible with the upstream CLI. The directory alone does not establish license or coverage. |
| [shadcn MCP](https://ui.shadcn.com/docs/mcp) | Browse, search and install from registries configured for a particular project. | Keep installation with the publisher CLI and offer cross-library discovery, metadata and dependency plans over a public MCP. |
| [Storybook](https://storybook.js.org/docs), [Storybook composition](https://storybook.js.org/docs/sharing/storybook-composition) | Runnable component stories and navigation across deployed Storybooks. | Link published demos and use specific compatible embeds. Each package keeps its own runtime and example code. |
| [Bit](https://bit.dev/docs/), [React Aria](https://react-aria.adobe.com/) | Bit manages published, versioned component ownership and sharing. React Aria provides accessible primitives and patterns. | Treat packages, headless primitives and registries as reference sources. A separate publication/versioning system would duplicate upstream ownership. |
| [21st.dev](https://21st.dev/) | Discovery of visual React components and blocks and agent-oriented workflows. | Preserve implementation provenance and compare across mainstream packages, markup libraries, and design registries. Cross-library families are the primary browse unit. |
| [Web Awesome](https://webawesome.com/docs/), [Bootstrap](https://getbootstrap.com/docs/), [Ant Design](https://ant.design/components/overview/), [Vuetify](https://vuetifyjs.com/) | Strong CSS, Vue, design-system and web-component coverage beyond React. | Future adapters can extend the initial catalogue after verifying stable component-level source paths and license evidence. Shoelace and shadcn-vue provide initial coverage outside React. |

## Ingested sources

| Source | Feed and provenance |
| --- | --- |
| shadcn/ui | [Radix Nova](https://ui.shadcn.com/r/styles/radix-nova/registry.json), [Base Nova](https://ui.shadcn.com/r/styles/base-nova/registry.json), and [official block previews](https://ui.shadcn.com/blocks). Base variants retain different dependencies. The embed uses the publisher's New York style where available and the detail page identifies that style. |
| Magic UI | [Official registry](https://magicui.design/r/registry.json) and [source repository](https://github.com/magicuidesign/magicui). Index installable components and skip supporting example entries. |
| Motion Primitives | [Official registry](https://motion-primitives.com/c/registry.json) and [source repository](https://github.com/ibelick/motion-primitives). |
| Animate UI | [Official registry](https://animate-ui.com/r/registry.json) and [license](https://github.com/animate-ui/animate-ui/blob/main/LICENSE.md). Link to source and keep its Commons Clause evidence. Exclude the icon catalogue. |
| Aceternity UI | [Registry](https://ui.aceternity.com/registry/registry.json), [published routes](https://ui.aceternity.com/sitemap.xml), and [terms](https://ui.aceternity.com/terms-and-conditions). Direct users to publisher access and record unverified redistribution terms. |
| React Bits | [Registry](https://reactbits.dev/r/registry.json), [demos](https://reactbits.dev/sitemap.xml), and [license](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md). Group JS and TS styling choices under a preferred TS/Tailwind variant and link individual manifests. |
| shadcn-vue | [Official registry](https://www.shadcn-vue.com/r/styles/new-york-v4/registry.json) and [project source](https://github.com/unovue/shadcn-vue). |
| Radix Primitives and Themes | [Primitives component index](https://www.radix-ui.com/primitives/docs/overview/introduction) and [Themes component index](https://www.radix-ui.com/themes/docs/overview/getting-started). |
| Base UI | [Docs index](https://base-ui.com/llms.txt) and [source](https://github.com/mui/base-ui). |
| Material UI | [Docs index](https://mui.com/material-ui/llms.txt) and [source](https://github.com/mui/material-ui). Focus on the core package to keep commercial add-ons outside its MIT license scope. |
| Mantine | [Docs index](https://mantine.dev/llms.txt) and [monorepo](https://github.com/mantinedev/mantine). Core, dates and charts preserve their separate npm package metadata. |
| Chakra UI | [Official sitemap](https://chakra-ui.com/sitemap.xml) and [source](https://github.com/chakra-ui/chakra-ui). |
| daisyUI | [Official documentation index](https://daisyui.com/llms.txt) and [source](https://github.com/saadeghi/daisyui). CSS component dependencies include the Tailwind setup requirement. |
| Shoelace | [Component index](https://shoelace.style/) and [source](https://github.com/shoelace-style/shoelace). Web components remain useful for existing projects. |
| Headless UI | [Component index](https://headlessui.com/) and [source](https://github.com/tailwindlabs/headlessui). |

For packaged libraries, resolve names against the upstream Git tree and preserve the package dependency scope. The docs and package version can move independently of a source commit. For registry items, dependencies found in the index are direct. The item manifest remains authoritative for complete files and transitive installation. Field `license.id` uses SPDX for verified scopes and uses `NOASSERTION` or a descriptive `LicenseRef-` where applicable.

## Search, publishing and runtime

- **Search.** Weighted BM25 protects exact and partial searches. Curated UI concepts and [Stanford GloVe vectors](https://nlp.stanford.edu/projects/glove/) match alternative terminology. Quantization keeps the word data small enough to fetch separately. A vector database, runtime transformer download, and per-query embedding service would add runtime or hosting dependencies. Shared plain JavaScript keeps browser and agent ranking consistent.
- **Refresh.** [GitHub Actions schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) periodically fetch each upstream. The build retains last-good state across failures and publishes a static bundle under [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). Public read access also supplies the MCP's data.
- **MCP.** Use the [official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) with [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). [Vercel Functions](https://vercel.com/docs/functions/runtimes/node-js) run the same search without a persistent server. [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/) offer an alternative hosting model. The connected Vercel deployment avoids provisioning a new account and uses no paid inference, storage or third-party request at search time.
