# Roadmap

What is planned, in rough order. Nothing here is promised by a date.

## Next: Kit, larger components

These need more than the 4 KB budget allows and get their own design pass:

- **Date picker and calendar**: range selection, locale-aware weeks, keyboard grid navigation, time input.
- **Data table**: sorting, column resizing, row selection, virtualised rows, sticky headers, keyboard cell navigation.
- **Charts**: line, bar, area and sparkline, drawn with the same tokens and springs, accessible as data tables.

## Later

- More DOM-driven Originals built on the `core` DOM bridge (the four shipped so far: Agentic Build, Page Fly-through, Paper Fold, Field Lines).

- A Figma library generated from the same tokens.
- Vue and Svelte adapters for the Originals (they already run without React through `mount()`).
