# Full index and hosted previews

The full index includes every catalogue ID, with an explicit availability label. It never treats a publisher link, a placeholder, or an independently authored alternative as a hosted demo of that publisher's component. The live gallery and Featured keep only local runnable previews.

At the 1,619-entry catalogue baseline, 1,064 entries had hosted demos and 555 did not. The current changes add a pinned, offline and clearly fictional fixture for Magic UI Client Tweet Card and one independently authored demo, Magnetic Ink. Result: **1,620 indexed, 1,066 hosted, 554 publisher only**.

| Remaining group | Unhosted | Why |
| --- | ---: | --- |
| Aceternity UI | 295 | Redistribution clearance required for bundling exact source and assets. |
| React Bits | 239 | The published license prohibits redistribution of components. |
| Animate UI | 16 | Original-form redistribution is restricted; no item-specific clearance recorded. |
| Magic UI | 1 | Server Tweet Card relies on external post data. The local client fixture does not cover this separate server entry. |
| Mantine | 1 | Getting Started is documentation, not a runnable component. |
| Material UI | 1 | Init Color Scheme Script is nonvisual. |
| shadcn/ui · Base | 1 | Upstream Preview 03 is a placeholder in the indexed variant. |

Sources: [Aceternity UI license](https://ui.aceternity.com/licence), [React Bits license](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md), [Animate UI license](https://github.com/imskyleen/animate-ui/blob/main/LICENSE.md). These are release gates, not claims about all future versions or individually authorized assets. Each build emits the authoritative ID-level breakdown at `data/preview-coverage.json`.

For new demos, verify the exact pinned code and all assets, then add a real browser interaction check and a still captured from the hosted demo. Mark independently created alternatives as Outcraft Originals, not as missing upstream implementations.
