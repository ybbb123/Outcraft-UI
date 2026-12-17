# Outcraft UI

**Good isn’t good enough.**

Outcraft is the umbrella brand. **Outcraft UI** is the component catalogue and MCP, and **Outcraft Originals** is the collection built in-house. Keep publisher components and their credits separate from first-party work.

## Approved artwork

- [Light lockup](site/brand/lockup-light.svg) and [dark lockup](site/brand/lockup-dark.svg): the approved option 02 uses the symbol, a thin divider, and the outlined wordmark over the slogan. Use the files as supplied; don’t redraw, recolor, or stretch them.
- [Header lockup](site/brand/logo-header-lockup.svg): one black, lowercase `outcraft ui` mark for the catalogue. Keep the [approved core logo](site/brand/logo.svg) untouched; the suffix uses the matching Inter Display ExtraBold outlines and shares its baseline. The home link still reads “Outcraft UI” to assistive technology.
- [SVG favicon](site/favicon.svg), [ICO fallback](site/favicon.ico), and [Apple touch icon](site/apple-touch-icon.png): exact kit exports. Use the approved white-background favicon at small sizes.
- [Website share card](site/brand/social-card.png): the approved light lockup fitted onto a 1200 × 630 white canvas, without cropping it. This asset is for website link previews; GitHub’s repository social preview is a separate setting.

## Typography and color

The approved wordmark is outlined **Inter Display ExtraBold**; the slogan is outlined **Inter Display SemiBold**. The mark and lockups stay monochrome. The catalogue uses **Geist** for product text.

| Color | Value | Product role |
| --- | --- | --- |
| Ink | `#101010` | Headings and primary text |
| Paper | `#FFFFFF` | Gallery canvas and preview stages |
| Graphite | `#242424` | Strong secondary text, dark surfaces |
| Stone | `#666666` | Secondary text and metadata |
| Mist | `#F5F5F5` | Quiet surfaces and inactive controls |
| Cobalt | `#315BFF` | Primary actions, focus, and selected states |

Use Cobalt sparingly. Selected surfaces can use a light tint mixed from Cobalt and Paper; keep labels and keyboard focus clear without relying on color alone. Do not recolor publisher logos or the contents of their demos.

## Product voice and compatibility

Describe exactly what someone can do: **Try the live demo**, **Compare**, or **Copy install command**. Say when an implementation is indexed but not hosted, and distinguish independent originals from publisher ports.

Use **Outcraft UI** in public copy. Use the canonical [Outcraft-UI repository](https://github.com/ybbb123/Outcraft-UI) and [Pages mirror](https://ybbb123.github.io/Outcraft-UI/). Keep the existing Vercel catalogue and MCP endpoints, stable component IDs, and the legacy `ybc-ui-mcp` alias for existing installations.
