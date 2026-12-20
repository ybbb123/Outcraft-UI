# Research: what the best open-source UI and effects projects teach Outcraft

Stars and licences are as reported by the GitHub API on 2026-12-20. "Portable" means code may be adapted into Outcraft under our licence rule: MIT, Apache-2.0 or BSD only, rewritten into our architecture and credited in `THIRD_PARTY.md`. Everything else is studied for technique only.

## Behaviour and accessibility

| Project | ★ | Licence | Portable | What we take |
|---|---|---|---|---|
| adobe/react-spectrum (React Aria) | 16.2k | Apache-2.0 | yes | The gold standard for interaction semantics. Press events that unify mouse, touch, keyboard and virtual clicks, with no 300 ms or sticky hover. Typeahead that buffers keys for 1 s. Combobox virtual focus through `aria-activedescendant`. Focus restoration rules. Our `kit-core` press, typeahead and listbox follow its behaviour tables. |
| radix-ui/primitives | 19.8k | MIT | yes | DismissableLayer stacking: only the top layer reacts to Escape or an outside pointer, and pointer-down-outside versus focus-outside are handled separately. Presence that waits for the exit animation before unmounting. Submenu "pointer grace" triangles. The same model is used for our layer stack. |
| mui/base-ui | 11.7k | MIT | yes | A modern take on Radix. Data-attribute styling hooks (`data-open`, `data-side`, `data-starting-style`/`data-ending-style`) and CSS variables for anchor size and transform-origin. We expose `--oc-anchor-width` and `--oc-origin` in the same spirit. |
| ariakit/ariakit | 8.7k | MIT (licence file per package) | verify per package | Composite widgets with roving tabindex versus activedescendant chosen per widget. Menus that open on arrow keys from the trigger. |
| tailwindlabs/headlessui | 28.9k | MIT | yes | Small public APIs with sensible keyboard defaults. Shows how little surface a good headless component needs. |
| chakra-ui/zag | 5.3k | MIT | yes | Components as finite state machines. Every component in our Kit writes its states (closed → opening → open → closing) explicitly, and Presence drives them. |
| floating-ui/floating-ui | 33.0k | MIT | yes | Positioning maths: flip, shift, size and arrow middleware, with collision padding. `kit-core/anchor` implements the same pipeline in about 1 KB without the plugin architecture. |
| mantinedev/mantine (32.1k, MIT), heroui (31.5k, Apache-2.0), chakra-ui (40.8k, MIT) | — | — | yes | Breadth benchmarks for which props people actually reach for: sizes, a loading state on Button, clearable inputs, controlled and uncontrolled pairs. Their weakness is the generic look and CSS-in-JS weight, which is exactly the gap Outcraft fills. |

## Motion and feel

| Project | ★ | Licence | Portable | What we take |
|---|---|---|---|---|
| motiondivision/motion | 37.0k | MIT | yes | Interruptible springs that carry velocity into the next target, and layout animations. Our `Presence` keeps spring velocity when a popover is reopened mid-close, so it never jumps. |
| pmndrs/react-spring | 29.4k | MIT | yes | Physical spring configs named by feel. `@outcraft/motion` already has the gentle, snappy, wobbly and slow presets. |
| greensock/GSAP | 32.6k | GSAP standard licence (not OSI) | no | Timeline ergonomics only. No code. |
| emilkowalski/vaul | 8.9k | MIT | yes | Drawer drag with velocity-based dismiss, rubber-banding past bounds, and scaling the background. Our Sheet takes its dismiss threshold model. |
| emilkowalski/sonner | 13.6k | MIT | yes | A toast stack that expands on hover, swipe-to-dismiss, timers that pause while the tab is hidden and on hover, and height measured for stacking. |
| pacocoursey/cmdk | 13.4k | MIT | yes | A command palette built as a combobox. Fuzzy scoring that ranks prefixes and word starts first, grouped results, an empty state. |
| darkroomengineering/lenis | 17.9k | MIT | yes | Smooth scroll that keeps native scroll semantics. This matters for scroll-driven Originals in PR 2. |
| Emil Kowalski, "Animations on the web" and his write-ups | — | articles | technique | Popovers scale from their trigger (transform-origin). Keep durations short (150–250 ms) for UI and fast exit springs. Never animate from scale 0. Feedback on press within 100 ms. Avoid ease-in on entrances. |

## AI interfaces

| Project | ★ | Licence | Portable | What we take |
|---|---|---|---|---|
| assistant-ui/assistant-ui | 13.7k | MIT | yes | Message thread primitives, auto-scroll that sticks to the bottom only when the user is already there, branch and edit affordances. |
| vercel/ai-elements | 2.6k | not detected by GitHub | technique only | Taxonomy: Reasoning, Tool, Sources, PromptInput, Suggestion. It confirms our AI roster matches what builders reach for. |
| lobehub/lobe-ui | 2.3k | MIT | yes | Token and context meters, model pickers with provider marks. |

What none of them do, and Outcraft does:
- Streaming text that reveals at a steady cadence, decoupled from network jitter.
- A reasoning shimmer that tracks real token arrival.
- A GPU voice orb that reacts to actual audio levels.

## Effects

| Project | ★ | Licence | Portable | What we take |
|---|---|---|---|---|
| mrdoob/three.js | 122k | MIT | yes | GPGPU/FBO particle technique and parametric geometry samplers (torus knot, helix) for Particle Morph v2. No three.js dependency: our `packages/gl` stays about 5 KB. |
| oframe/ogl | 4.8k | Unlicense (verify) | technique | A minimal WebGL wrapper design, which validates our approach. |
| pmndrs/drei | 10.3k | MIT | yes | Sampler for surface points, MeshTransmissionMaterial ideas for glass. |
| patriciogonzalezvivo/lygia | 3.6k | Prosperity/Patron (non-commercial) | **no** | Do not port. Write our own noise (already in `packages/gl/src/chunks.ts`). |
| martinlaxenaire/curtainsjs | 1.8k | MIT | yes | DOM-synced WebGL planes. Informs the DOM-bridge for Page Fly-through and Paper Fold. |
| magicuidesign/magicui | 24.3k | MIT | yes, but avoid | Shows the market: shiny CSS effects. Outcraft must exceed this tier, not imitate it. |
| DavidHDev/react-bits | 54.6k | MIT + Commons Clause | **no** | Proof that effects collections are the most-starred category. Commons Clause forbids reselling, so we take no code. Study only which effects people star. |
| Codrops demos | — | per-demo terms | no | Technique reading only: slit-scan, pixel sorting, paper folding. |

## Conclusions that shape the build

1. **Behaviour comes before visuals.** The Kit's keyboard and screen-reader behaviour follows React Aria's tables and Radix's layer model. That is the floor; the Outcraft look sits on top.
2. **Springs carry velocity.** Interrupting any open or close mid-flight continues from its current value and velocity. This is the single biggest "premium" tell, and most libraries get it wrong with CSS keyframes.
3. **Origin-aware everything.** Popovers, menus and selects scale from their anchor through `--oc-origin`.
4. **Zero runtime dependencies.** Positioning, focus and presence in `kit-core` come in well under 6 KB gzip in total. Each component's CSS uses tokens only.
5. **Gap in the market:** nobody ships GPU-grade effects *and* a premium, accessible component system *and* an agent-native install path together. That is Outcraft.
