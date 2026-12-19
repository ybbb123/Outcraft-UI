# Exact-demo queue

User goal: rebuild the pinned 524 IDs with desktop/mobile reference and reconstruction both rendered side by side, exercise equivalent controls and states, fix differences and retest. Count only working component demos after review; a single preset does not close an ID. Confirm changes in preview; do not merge or mark incomplete work as finished. No Codex/Work, Deep Research, production deployment, or inter-batch messages.

| Entry | Current status | Next check |
| --- | --- | --- |
| react-bits/elastic-slider | Basic Line preset verified. Player layout and playback controls implemented, not counted. | Current candidate uses original art and audio; exact publisher media unverified and not cleared. Review all other observable variants before counting the ID. |
| react-bits/scrambled-text | Official desktop reference hovered and clicked; no parity claim yet. | Compare 664×395 default passage and equivalent mobile view. Mouse movement affects local glyphs within reference radius; click propagates a wave through multiple lines. Verify complete recovery, baseline geometry, intro, input and reduced motion. |
| aceternity/3d-pin | Official desktop idle/hover observed; no parity claim yet. | Verify hit target and idle/hover/release, layered depth and ripple timing against both viewports. |
| 16 Animate UI baseline IDs | Official locations and behaviors catalogued. | Rebuild independently; repo upstream LICENSE is MIT + Commons Clause, do not vendor on assumption. Backgrounds at /docs/backgrounds/ and React primitives at /docs/primitives/animate-ui/. Distinct routers must actually work for each router-specific ID. |
| Mantine guide and shadcn Base Preview03 placeholder | No playable upstream component identified. | Leave unverified unless an actual component fixture is located. |

For every completed ID record: original URL and revision/date, preview URL and revision, desktop and mobile crop dimensions, screenshots captured in matching states, input steps and outcomes, documented asset substitutions and limitations. Do not mark reviewed if only colors or measurements match or if equivalent interactions haven't been exercised.

### 3D Pin candidate, browser tested but not catalogued

`site/demos/originals/reference-3d-pin.mjs` is independent. Official desktop idle is 350×350px; hover about 306×215px. Chromium candidate checked 350×350px and 307×215px, hover-out, keyboard focus, reduced motion, and the observed link target without navigating away. Candidate also measured at 375×360 and 270×190. Official mobile side-by-side, animation timeline comparison, full touch behavior and browser coverage are still open, so count remains unchanged.

### Parallel batch / standardized captures

- **Animate UI Flip Button:** Official desktop state observed at 106.31 × 40 CSS px, 10 px corners, Outfit 14/500, black Front and light gray Back Button. Desktop hover flips out around X, leaving layout unchanged. Publisher controls expose four directions and press scale 0.97. Our isolated `reference-flip-button.mjs` renders in Chromium at 665 × 493 and 375 × 493. Font, animation timing, touch and real publisher mobile parity have not passed. Do not register or count yet.
- **React Bits Scrambled Text:** Actual 375px publisher preview keeps 32px monospace; much of the wrapped passage clips vertically in the 395px preview. The prototype's legible responsive scale is a deliberate mismatch. Compare behavior and record an explicit mobile adaptation rather than claiming visual parity.
- **QA speed:** `node scripts/reference-review.mjs reference-3d-pin.mjs renderReference3dPin /tmp/3d-pin-qa 665x493 375x493` produces DPR2 initial renders and a JSON record in one run. Requires Playwright Core and Chromium in your environment (optional `OUTCRAFT_PLAYWRIGHT` module path and `OUTCRAFT_CHROMIUM` executable path). The script serves a single isolated first-party module, blocks network requests from the page, and does not mark parity as passed. Official render and interactions still need separate observation. Tested this command on the 3D Pin and Flip Button candidates.

### Follow-up reference checks

- **React Bits Hold Button, default Delete:** Actual publisher 375px mode measured 165.89 × 44px, radius 14px, text Geist 15px/500, dark #27272a shell and red #dc3745 rightward fill. Desktop 450ms hold released without confirmation, 2130ms hold changed label to Deleted. Space held on the 375px preview also changed label to Deleted. Publisher defaults: 2000ms hold, 200ms retract, 1200ms reset, scale 0.97, wave/glow on. Independent `reference-hold-button.mjs` in Chromium matched measured button box at 665px/375px and passed pointer/touch early release, completed hold/reset, and keyboard hold. The published 375px preview was mouse/keyboard driven, not actual phone touch. Fixture inherits fallback font when Geist is absent; wave shape/timing and other presets have not passed physical visual QA. Not marked complete or registered.
- **3D Pin refinement:** New desktop measurements: 354 × 354 idle face, 384 × 320 hit area, 311.6 × 218.8 hovered bounding box; 40° tilt, .8 scale, 1000px perspective and 700ms tilt/500ms reveal. Updated isolated candidate checked within 1px, with real user-input touch emulation at 390px/320px. Actual publisher mobile view and ripple cycle remain unverified.
- **Flip Button mobile:** No official mobile control or standalone phone fixture found. Do not count desktop observations or candidate phone screenshots as publisher mobile parity.
