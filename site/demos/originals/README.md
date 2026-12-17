# YBC Originals

These are original YBC implementations of broad UI interaction ideas. They are not copies, ports, re-exports, or substitutes presented as somebody else's implementation. They use independent artwork, positioning, colors, motion paths, and logic, and require no third-party packages or assets. The repository's MIT license covers the original source here.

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
