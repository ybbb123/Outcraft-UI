# YBC UI brand

**Try it. Compare it. Use it.** YBC UI is a working catalogue for people choosing components across libraries. Keep the interface quiet enough that the demos, not the branding, do the showing.

## Logo: Splitmark

[Download the vector mark](site/favicon.svg). Two independent parts fit into a **Y**: the white piece is the shared component family, and the lavender piece is the implementation you can swap. The diagonal seam is deliberate.

- **Header lockup:** use the 30 px mark (28 px on narrow screens) to the left of the name **YBC UI**, with 8–9 px between them. Set **YBC** in Graphite and **UI** in Split Indigo, keeping them on one line.
- **Icon alone:** use the indigo tile for browser chrome, app icons and avatars. At 16 px, use the mark alone; give larger placements at least one quarter of the tile’s width as surrounding clear space. Don’t rotate it, stretch it or close the seam.
- **Assets:** `site/favicon.svg` is the source of truth. `site/favicon.png` is the 32 px fallback; `site/apple-touch-icon.png` is the 180 px opaque square, which iOS rounds. When re-exporting the iOS icon, remove the tile’s rounded corners, not the symbol.

## Color & type

| Token | Value | Use |
| --- | --- | --- |
| Split Indigo | `#5941CE` | Mark, selected states, comparison controls and links |
| Insert Lavender | `#DCD4FF` | The interchangeable piece; not body copy |
| Mist | `#F0EDFF` | Quiet selected-state fill, paired with Split Indigo |
| Graphite | `#19191E` | Wordmark, titles and primary text |
| Paper | `#FFFFFF` | Canvas and clean space around demos |

Split Indigo works for ordinary text on Paper or Mist. Use **Geist** for the catalogue and wordmark; reserve monospace for commands and code. Keep previews neutral so each library keeps its own look. Use visible labels and icon shapes rather than color alone.

## Product voice

Lead with the action: **Play demo**, **Compare 3**, **Copy install command**. If YBC UI can’t show the component itself, say **Open publisher demo**. Distinguish what runs here from what’s offered upstream. Don’t say “verified” unless we verified it.
