# Third-party notices

Outcraft's own code is MIT licensed (see `LICENSE`). This file lists what Outcraft uses or learned from that was written by others.

## Code included in this repository

None of the Originals, Kit or CLI source is copied from another project. If that changes, the source, its licence (MIT, Apache-2.0 or BSD only) and the files it landed in are recorded here.

## Used on the website only

- **Lenis** by darkroom.engineering, MIT licence: smooth scrolling. Installed from npm; no Original, Kit component or CLI install includes it.
- **Puppeteer** (`puppeteer-core`) by Google, Apache-2.0 licence: takes the page picture for `/try`, on the server. Installed from npm.

## Pictures

Every picture that ships with an Original was modelled and rendered for Outcraft in Blender, from the scripts in `assets-src/`. The renders are lit with the studio HDRI that comes with Blender, released as CC0 by Poly Haven (Greg Zaal). No stock photographs are used, and one third-party model:

- **Human Base Meshes** by Blender Studio, CC0: the head under the plaster in Liquid Cursor Reveal. Only the rendered pictures are included here, not the model. The helmet is ours.

## Fonts

- **Geist** and **Geist Mono** by Vercel, SIL Open Font License 1.1, loaded through the `geist` npm package on the website only. Kit components fall back to the system font stack when Geist is absent.

## Learned from

Techniques and published specifications studied while building Outcraft. Nothing below is redistributed. Details and the reasons for each choice are in [`docs/research.md`](docs/research.md).

- WAI-ARIA Authoring Practices Guide (W3C): keyboard and semantics patterns for every Kit component.
- Floating UI (MIT): the flip, shift and size model behind `kit-core/anchor.ts`, reimplemented.
- React Aria, Radix, Base UI, Ariakit, Headless UI and Zag.js (all MIT or Apache-2.0): focus management, dismissable layers and typeahead behaviour, compared to settle edge cases.
- Motion and react-spring (MIT): interruptible springs that keep velocity.
- Vaul and Sonner (MIT): drag-to-dismiss thresholds and toast stacking ideas.
- Jos Stam, "Stable Fluids" (1999), and GPU Gems chapter 38: the solver behind Fluid Canvas and the other liquid Originals.

## Archive

The [Archive](https://outcraft-ui.vercel.app/archive) indexes components from 25 third-party libraries. Each entry keeps its own licence, recorded with it; Outcraft does not relicense them.
