---
name: outcraft
description: Add a finished, memorable website section to a React project and make it the user's own. Each Outcraft section is designed around one real-time effect that proves its headline (a watch dial you wipe to see the movement, a heat camera over a house, a page that agents build live, magnetic liquid that shows bass, glasses that bring a page into focus, an old site you smash to reach the new one, a line-up on a flag in the wind, a mountain trail map that tips into 3D). Use when the user wants a hero or landing page section people remember, is relaunching a site, or wants one of these effects, instead of hand-writing one.
---

# Outcraft sections

A section is finished: layout, words, colours, pictures, phone version and one effect. The effect proves the headline. Your job is to pick the right one, then replace the words and pictures until nothing of ours is left. Do not hand-write an imitation; install it.

## Choose

Work out the one thing the page has to say, as a sentence. Then match the sentence, not the subject or the colours.

| What they have to say | Section | Use it for | Pick another if |
| --- | --- | --- | --- |
| “The best part is on the inside.” | `watch` | A product whose best part is hidden inside it: a watch, an engine, a speaker, a shoe | The inside is not worth looking at, or you can’t show the real one |
| “You can’t see the problem, but it’s costing you.” | `house` | Home insulation, heat pumps, windows, energy surveys | You can’t make a second picture that lines up with the first |
| “Our product does the work in front of you.” | `live-build` | AI products that make or change things: site builders, coding agents, design tools | Your product doesn’t build anything; then it is only a trick |
| “You have to feel this one.” | `bass` | Speakers, headphones, a record, a club, a sound engineer | You have no music you may use |
| “We make things clear.” | `optician` | Opticians, glasses, contact lenses, eye tests | The words must be readable at once without touching anything |
| “We’ve started again.” | `relaunch` | A redesign, a rebrand, a new version, a new name | The old one was good, or customers still love it |
| “We’re on, whatever the weather.” | `festival` | Festivals, outdoor events, sports days, races | The words on the flag must always be readable: at force 0 they hang in folds |
| “It’s a long way, and worth it.” | `trail` | A walk, a ride, a race route, a national park | The route is flat or has fewer than four stops |

If an MCP server named `outcraft-ui` is connected, call `suggest` with the goal, then `get_item` for the full guidance. Without it, read `https://outcraft-ui.vercel.app/llms.txt`.

- If none fits, say so and design the section normally. A forced effect is worse than none.
- The test: if your headline works just as well with the effect taken away, it is the wrong section.
- Use one on a page, two at most. If everything astonishes, nothing is remembered.
- `trail` is a whole page with its own `h1`. The rest are sections with an `h2`.

## Install

```bash
npx outcraft@latest init   # once: finds the framework, source folder and path alias
npx outcraft@latest add <name>
```

This writes the section to `components/outcraft/sections/<name>/`, its effect to `components/outcraft/<effect>/`, its pictures to `public/outcraft/<name>/` and the shared runtime to `lib/outcraft/`. Without a shell, call the MCP `add` tool: it returns the same files and the address of each picture to save. Write them as given.

```tsx
import { WatchSection } from "@/components/outcraft/sections/watch";

<WatchSection />
```

Give it the full width. It sets its own height, colours and type, so do not wrap it in a padded container.

## Make it theirs

1. Read `components/outcraft/sections/<name>/README.md`. It says where the words are and how to make every picture.
2. Write a headline the effect can prove, in the user's own voice. Keep it about as short as ours, so the layout holds.
3. Ask the user for the pictures the README lists. Say plainly which ones are still ours. Never invent product photos, prices or claims, and never leave our made-up names on a real site.
4. Keep the button that does the same job as the gesture, the reduced-motion version and the no-WebGL version. They are how many people will see it.
5. Check it at phone and desktop width, with a keyboard, and with reduced motion turned on.

Pausing off screen, adaptive resolution and lost graphics contexts are handled. Do not add your own animation loops, resize observers or visibility checks around a section.

## An effect on its own

Only when the user is designing the section themselves. Each has a Studio at `https://outcraft-ui.vercel.app/originals/<effect>`, where changes are kept in the address; if the user shares a link with `?p=…` or `?preset=…`, use those values.

| Effect | What it does |
| --- | --- |
| `liquid-cursor-reveal` | A liquid trail that reveals a second picture |
| `thermal-lens` | A heat camera held over a picture |
| `agentic-build` | Named cursors that build your real page |
| `ferrofluid` | Black magnetic liquid that rises and spikes |
| `optical-glass` | Glass that bends or sharpens what is behind it |
| `shatter` | A picture that breaks where you tap it |
| `cloth-banner` | A print on real cloth in the wind |
| `page-flythrough` | A normal page that tips back into 3D |

```tsx
import { Ferrofluid } from "@/components/outcraft/ferrofluid";

<section style={{ position: "relative", height: "100svh" }}>
  <Ferrofluid preset="noir" />
  <h1>Real text stays in the page</h1>
</section>
```

- The effect fills its parent: the parent needs a size and `position: relative`.
- Start from a `preset`, then override single props. Only use props from its schema (`get_item`).
- Canvases are hidden from screen readers. Keep headlines and links as normal elements.
- `agentic-build` and `page-flythrough` animate the real elements you pass as children.
- Without React, use `mount(element, engine, { preset, params })` from `@/lib/outcraft/core`, and `dispose()` when done.

## Kit and other effects

Projects may already use Outcraft's Kit components (`components/outcraft/kit/`) or an effect not listed here. They still install, update and answer to `get_item`, so maintain them where they are. Do not suggest them for new work.
