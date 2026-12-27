# Outcraft design system

Source of truth: `apps/web/src/app/globals.css`. This file explains the intent; the CSS holds the values.

## Idea: an exhibition, not a catalogue

The site is a gallery wall for live works. Paper carries the page, and the works carry the colour. Each section hangs at full width, live, with a **wall label** under it: its name, what it says for you, the idea, what your hand and the button do, and how to take it home. Each looks like a different studio made it, so the chrome around them stays monochrome and quiet.

## First impression: the black room

The home page opens full black (`#000`) with nothing but the words, made of particles: "Outcraft", then "Good isn't good enough." No objects, no frame, no badge. The header floats over it in white. One line and two actions sit at the bottom edge. Scrolling lets go of the words and the paper slides up over what is left, with 28px top corners; from there on the exhibition rules below apply. The first thing on the paper is a question, "What do you have to say?", and eight answers. People choose by meaning, not by looks. Nothing else on the site is allowed to be this dark or this big.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--ink` | `#101010` | Text, primary buttons |
| `--graphite` | `#242424` | Body copy in prose |
| `--stone`, `--stone-2` | `#666`, `#8a8a8a` | Secondary text, labels, placeholders |
| `--mist`, `--mist-2` | `#f5f5f5`, `#ececec` | Fields, code, hairlines |
| `--paper` | `#fff` | Page |
| `--plate` | `#050507` | Behind dark works |
| `--cobalt` | `#315bff` | The one accent: the primary CTA, focus rings, selection, active controls |

Cobalt is rationed. Most views use it once or twice. Gradients, glows and glass effects belong to the sections, never to the UI around them.

## Type

Geist Sans and Geist Mono. One fluid scale (`--step--1` to `--step-5`). Headings weigh 650 with tracking of -0.03em (never tighter than -0.04em), balanced wrapping and tight leading. Body text is 1.55 leading with pretty wrapping. Mono is only for commands, code and the small technical captions inside works.

## Space and shape

- `--mat: 12px` is the frame around full-bleed works and the gap between gallery cards, like the mat in a picture frame.
- `--radius: 14px` for plates, cards and panels, and `--radius-sm: 10px` for fields. Pills are fully round.
- Sections open with more space above a heading than below it. There are no eyebrow labels, section numbers or decorative dividers.

## Components

- **Sayings** (`Sayings.tsx`): the eight sentences, each a link to the section that says it.
- **Work** (`Work.tsx`): a section hung live on the home page, with its wall label. Sections load as you approach and unload when they are far away; the height is kept, so nothing jumps.
- **Stage** (`SectionStage.tsx`): a section at its real size on its own page, below the header.
- **Film** (`Film.tsx`): a recording of the real section being used, for the catalogue and for Trail, which is a whole page. Films play only in view, never under reduced motion, and one button pauses them all. Remake them with `assets-src/films`.
- **Phone** (`/sections/<name>`): the live phone version in a plain ink frame.
- **Card** (`Explore.tsx`): an effect on its own at 4:3 with a name, tagline and GPU load.
- **Studio** (`Studio.tsx`): stage plus a 380px control panel. The controls are generated from the schema: range, colour, switch, segmented select, text, vec2. Export tabs sit at the bottom. On narrow screens it stacks and the stage buttons drop to icon-only.
- **Chip**: a copyable command in mono, used for installs and MCP commands.
- **Pill**: presets and filters; `aria-pressed` marks the active one.
- **Glass button**: the only translucent UI, and only over live works, where it has to stay legible on any frame.

## Motion

- Easing: `--ease-out` for entrances and hovers; `--ease-in-out` for state changes.
- Scroll reveal applies to labels and text only, never to the live canvases, and is disabled under reduced motion.
- The sections carry the motion. UI transitions stay short (≤200ms) and quiet.

- Smooth scrolling is Lenis, site-wide, and off under reduced motion. It moves the real scroll position. Panels, code blocks, dialogs and lists keep native scrolling; add `data-lenis-prevent` to anything else that scrolls on its own.

## Asking for stars

Quiet places only: the header link (the count shows only once it reaches 25), the footer link, a line at the end of the docs and README, and one toast after a visitor's first copy, once ever. Never on load, never a modal, never twice.

## Accessibility

Canvases are decorative (`aria-hidden`), and every meaningful word lives in the DOM. Focus rings are always visible in cobalt. Every control has a label. Live regions announce copy confirmations and result counts. Reduced motion is honoured by the site, the films and every section.
