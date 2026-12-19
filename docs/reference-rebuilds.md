# Clean-room reference rebuilds

The pinned [baseline](rebuild-baseline.json) contains the 524 uncovered entries. Match the publisher's observed rendered layout and interactions, not its implementation. Review the exact fixture at desktop and phone widths, record which states match, use independently authored source and permitted assets, and leave blocked/unobservable states unverified. A similar alternate is not a match. A preset match does not imply every preset, customization option, framework port, or dependency is recreated. A guide or an empty upstream placeholder does not have a component to match.

## Elastic Slider: Basic / Line

- Reference: [React Bits public demo](https://www.reactbits.dev/components/elastic-slider), using **Demo → Basic** with the **Line** preset, observed December 19, 2026. The default Player, other presets, audio, and docs-page customization UI are not recreated.
- Observed desktop and the reference's 375px phone preview: a 300px group, two 18px speaker icons, 240px rail, 34px interaction area, 6px resting track and 50% fill at value 50. Hover grows the rail; a drag outside the range clamps the value and stretches, then returns to rest. ArrowRight increments by 1; Home/End set 0/100; PageUp increments by 10.
- Outcraft measured the same group and rail geometry in Chromium at 512px and 375px, checked keyboard values, pointer/touch overshoot and release, and verified no assets or source were copied. Colors and motion are matched to the observed presentation, not pixel- or timing-certified for all frames. Speaker paths are independently drawn.

## Elastic Slider: Player (candidate, not counted)

- Source observed: [React Bits Elastic Slider](https://www.reactbits.dev/components/elastic-slider), default **Player** at 665px and 375px. The 336 × 264 dark card has an album tile, 3:37 transport, two elastic rails, time labels and volume 64%. Play toggles the pause icon and advances time. Previous and Next reset the same visible track to zero and keep the paused state when paused.
- Independent transport candidate in `site/demos/originals/elastic-player.mjs`. The live reference uses album art and audio not cleared for reuse here. The candidate draws its own SVG and synthesizes its own audio. These are visible and audible differences; do not mark the default preset or full component exact. Not wired to the public catalog.
- Chromium verified layout at 665, 375 and 320px, playback clock, pause, seek, Previous/Next reset, keyboard volume and phone touch drag. Reference/player screenshots were visually reviewed; no publisher audio file or artwork was downloaded.
