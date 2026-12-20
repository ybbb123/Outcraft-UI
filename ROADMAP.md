# Roadmap

What is planned, in rough order. Nothing here is promised by a date.

## Next: Originals, wave 2

Sixteen new effects, each shipped the same way as the first six (schema, presets, agent guidance, reduced-motion and no-WebGL fallbacks, leak-tested):

Agentic Build · Liquid Cursor Reveal · Page Fly-through · Spiral Gallery · Dot Matrix Reveal · Liquid Distortion · Particle Morph v2 (objects, shapes, auto-cycle) · Warped Grid · Thermal Lens · Slit-Scan Scroll · Paper Fold · Ink Bleed Type · Shatter · Cloth Banner · Pixel Sort Transition · Field Lines

Alongside them: a small DOM bridge in `core` so effects can animate real page elements and hand control back, and MCP tools that compose a whole page from a brief.

## Kit: larger components

These need more than the 4 KB budget allows and get their own design pass:

- **Date picker and calendar**: range selection, locale-aware weeks, keyboard grid navigation, time input.
- **Data table**: sorting, column resizing, row selection, virtualised rows, sticky headers, keyboard cell navigation.
- **Charts**: line, bar, area and sparkline, drawn with the same tokens and springs, accessible as data tables.

## Later

- A Figma library generated from the same tokens.
- Vue and Svelte adapters for the Originals (they already run without React through `mount()`).
