# Outcraft Originals

These are original Outcraft implementations of broad UI interaction ideas. They are not copies, ports, re-exports, or substitutes presented as somebody else's implementation. They use independent artwork, positioning, colors, motion paths, and logic, and require no third-party packages or assets. The repository's MIT license covers the original source here.

Use from an HTTP-served folder containing `effects.css`, `effects.mjs` and `catalogue.mjs`. This minimal HTML opens Gradient Tide:

```html
<!doctype html>
<meta charset="utf-8">
<link rel="stylesheet" href="./effects.css">
<div id="root" data-effect="gradient-tide"></div>
<script type="module" src="./effects.mjs"></script>
```

Other slugs are listed in `catalogue.mjs`. CSS supports reduced motion; pointer-based samples also support basic keyboard operation.

The broad behavior categories were researched using the public [Aceternity 3D card](https://ui.aceternity.com/components/3d-card-effect), [ambient background](https://ui.aceternity.com/components/aurora-background), and [React Bits text animation](https://reactbits.dev/c/text-animations) galleries. No reference code or assets are bundled here.

## Independent utility components

- **Revision Wipe** compares two independently drawn states of a fictional dashboard using a keyboard-accessible native range input.
- **Waypoint Story** moves among an original design-workflow story with named tabs, previous/next buttons, and keyboard navigation.
- **Field Lens** magnifies an original geometric trail map. Drag or point at the map; use the arrow keys or Home when focused.

Keep `controls.mjs` and `controls.css` alongside the other files to run these
three. They are independent answers to broad comparison, carousel, and
magnification ideas. No reference source, screenshots, motions, colors,
coordinates, or assets were used to author these fixtures.

## Independent studio controls

- **Order Board:** drag to reorder the fictional queue, or use the row's move buttons. Reordering announces the new position without moving focus outside the row.
- **Milestone Meter:** step through three original editorial checks, with the new status announced and reduced motion respected.
- **Tool Harbor:** switch reading panels with a compact tab dock. Arrow keys, Home, and End work from the focused tab.
- **Survey Lines:** toggle water routes over an original mathematical SVG contour illustration, without canvas or media dependencies.

Keep `studio.mjs` and `studio.css` alongside the existing original demo files. All UI, text, and SVG are locally authored. The catalogue’s alternatives describe shared use cases only.

## Offline atelier components

- **Terrain Board:** interact with an original fictional survey; no data or art is fetched.
- **Catalog Scout:** use the launcher or press `/` after focusing the preview. Search, then use Down and Enter to open a project; Escape closes the overlay.
- **Garden Dispatch:** switch between two fictional, visibly labeled offline updates. Save selection lasts for the lifetime of the preview. It never loads or imitates a live social service.

Keep `atelier.mjs` and `atelier.css` alongside the original demo files. All artwork, writing and code are local and independently authored.
