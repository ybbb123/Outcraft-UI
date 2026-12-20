# Pinned preview adapters

These adapters compile reviewed examples into the real web gallery. Entries in `data/preview-expansion.mjs` add specific implementations to the catalogue, not a mirror of every component in their publishing libraries. All other uncovered catalogue rows remain index-only.

| Gallery ID | Runtime fixture | Reviewed interaction |
| --- | --- | --- |
| `kibo-ui/comparison` | Pinned upstream comparison, locally authored day/night panels | Drag on desktop and keyboard; wrapper has no external images. The build adds a small keyboard handler to the upstream component which already exposed the slider role. |
| `cult-ui/dynamic-island` | Pinned upstream Dynamic Island | Real open/close state via its exposed reducer; fixed local demo text. |
| `coss-ui/switch` | Pinned coss source wrapping locked Base UI | Toggle via keyboard and click. Follow upstream setup for coss theme on installation. |
| `react-aria/switch` | Locked published React Aria package | Toggle via keyboard and click; local styling for headless component; Adobe NOTICE vendored. |
| `nuxt-ui/switch` | Locked published Nuxt UI package via standalone Vue/Vite | Toggle via keyboard and click; requires no Nuxt server. |
| `shadcn-svelte/switch` | Pinned switch.svelte source with locked Bits UI/Svelte | Toggle via keyboard and click; small local theme using the publisher's switch slots. |
| `animata/animated-border-trail` | Pinned component and companion CSS | Inspect running CSS animation; reduced-motion forces one near-instant iteration. |

Source and license links identify pinned publisher revisions. Package-backed fixtures use the exact package tarball versions and integrity from the npm lockfile; they do not compile the linked repository commit. Keep license and sample media checks separate. Any change to pins, versions or authored fixtures requires running the build and rechecking the real production-style preview iframe, including phone clipping and one meaningful input.

Add candidates incrementally by extending the reviewed input descriptor and adding the fixture, license, and pinned source or npm version. Never turn an unbuilt registry listing into a preview or schedule a build of newly synced arbitrary registry code.

The Shoelace Copy Button remains index-only: Chromium rejected writes through its real component inside the production-style sandbox at desktop and phone sizes. The gallery does not weaken the sandbox or substitute a fake success state.
