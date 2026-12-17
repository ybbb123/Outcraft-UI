# Growing the live preview gallery

The web gallery is for runnable demos. The catalogue JSON and MCP are the fuller index: an indexed implementation is not proof that its component can run here. Do not turn an upstream docs page or a screenshot into a claim of an interactive preview. Queue uncovered implementations by component family rather than adding entire libraries as empty cards.

## Recommended next libraries

| Order | Library | Licence | Start with | Integration notes |
| --- | --- | --- | --- | --- |
| 1 | [Kibo UI](https://github.com/shadcnblocks/kibo) | MIT | [Dialog Stack](https://www.kibo-ui.com/components/dialog-stack), [Kanban](https://www.kibo-ui.com/components/kanban), [Gantt](https://www.kibo-ui.com/components/gantt) | Pin the matching shadcn primitives. Use local sample records; check drag, keyboard and touch behavior. The [public registry feed](https://www.kibo-ui.com/r/registry.json) is scoped to Kibo, not the distributor's paid catalogue. |
| 2 | [Cult UI](https://github.com/nolly-studio/cult-ui) | MIT | [Halo Dropzone](https://www.cult-ui.com/docs/components/halo-dropzone), [Dynamic Island](https://www.cult-ui.com/docs/components/dynamic-island) | Reuse the React/Tailwind/Motion build. Start from the [public registry feed](https://www.cult-ui.com/r/registry.json) and prefer examples that don't rely on Next routing, remote images, keys or services. |
| 3 | [Coss UI](https://github.com/cosscom/ui) | [MIT](https://github.com/cosscom/ui/blob/main/LICENSE) | [Date Picker](https://coss.com/ui/docs/components/date-picker) and [Combobox](https://coss.com/ui/docs/components/combobox) | Source-first, styled Base UI. Treat legacy Origin UI as a separate version, not duplicate inventory. |
| 4 | [React Aria Components](https://react-aria.adobe.com/) | [Apache 2.0](https://github.com/adobe/react-spectrum/blob/main/LICENSE) | [DateRangePicker](https://react-aria.adobe.com/DateRangePicker), Tree and ColorPicker | Headless; include the corresponding open example CSS and attribution/NOTICE. Test locale and keyboard navigation. |
| 5 | [Nuxt UI v4](https://ui.nuxt.com/docs/releases/v4.0.0) | MIT | [Command Palette](https://ui.nuxt.com/docs/components/command-palette), Select Menu and Slideover | Former Pro components are part of the free v4 library. Pilot the Vue/Vite build using local fake avatars and fixtures. |
| 6 | [shadcn-svelte](https://github.com/huntabyte/shadcn-svelte) | MIT | [Calendar](https://shadcn-svelte.com/docs/components/calendar) and [Command](https://shadcn-svelte.com/docs/components/command) | Svelte renderer and CLI distinct from React; start only after an isolated Svelte build lane has browser checks. |
| 7 | [Animata](https://github.com/codse/animata/blob/main/README.md) | MIT | Border Trail and other small motion demos | Use reviewed React/Tailwind examples; verify utility and keyframe configuration. |

The shortlist is source/licence research, not a claim that those examples have been built into Outcraft. Package licences don't automatically cover sample photos, logos, fonts or remote data. Record licence and pinned source for both the component and the demo before publishing.

## What earns a gallery card

1. Build the actual pinned component and the demo entry against locked dependencies. Do not execute a downloaded registry's install scripts in the gallery build.
2. Serve local assets in an isolated preview. A frame load event alone is not readiness.
3. Open without clicks at desktop and phone widths. Confirm no blank frame, clipped control or uncaught error. Run one meaningful action for interactive entries; test reduced motion for animated entries.
4. Capture a genuine loading/reduced-motion still if useful. Mount live demos in or near the viewport, not one frame for every card on the site.
5. Keep failed or unreviewed entries indexed instead of passing them off as working previews. Track licensed provenance, test result and local coverage separately.
