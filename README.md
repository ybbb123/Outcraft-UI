<div align="center">
  <a href="https://outcraft-ui.vercel.app"><img src="docs/media/banner.jpg" width="100%" alt="Outcraft UI. Interfaces worth stopping for. The part of your website people remember, with your own words and pictures."></a>
  <br><br>

```bash
npx outcraft@latest init
```

  <p>
    <a href="https://outcraft-ui.vercel.app"><b>Website</b></a> &nbsp;·&nbsp;
    <a href="https://outcraft-ui.vercel.app/sections"><b>Sections</b></a> &nbsp;·&nbsp;
    <a href="https://outcraft-ui.vercel.app/docs"><b>Docs</b></a> &nbsp;·&nbsp;
    <a href="#built-for-coding-agents"><b>Agents</b></a>
  </p>
  <p>
    <a href="https://github.com/ybbb123/Outcraft-UI/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/ybbb123/Outcraft-UI/actions/workflows/ci.yml/badge.svg"></a>
    <a href="https://www.npmjs.com/package/outcraft"><img alt="npm" src="https://img.shields.io/npm/v/outcraft?style=flat&color=101010&labelColor=101010"></a>
    <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-101010?style=flat"></a>
    <a href="https://github.com/ybbb123/Outcraft-UI/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/ybbb123/Outcraft-UI?style=flat&color=101010&labelColor=101010"></a>
  </p>
</div>

## What do you have to say?

<table>
  <tr>
    <td width="50%"><a href="https://outcraft-ui.vercel.app/sections/watch"><img src="docs/media/watch.webp" width="100%" alt="Watch: It’s been running the whole time."></a><br><b>“The best part is on the inside.”</b><br><sub>Watch. Wipe the dial.</sub></td>
    <td width="50%"><a href="https://outcraft-ui.vercel.app/sections/house"><img src="docs/media/house.webp" width="100%" alt="House: Your house is heating the street."></a><br><b>“You can’t see the problem, but it’s costing you.”</b><br><sub>House. Move the camera over the house.</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://outcraft-ui.vercel.app/sections/live-build"><img src="docs/media/live-build.webp" width="100%" alt="Live build: This page wasn’t here when you arrived."></a><br><b>“Our product does the work in front of you.”</b><br><sub>Live build. Watch it being built, then ask for another design.</sub></td>
    <td width="50%"><a href="https://outcraft-ui.vercel.app/sections/bass"><img src="docs/media/bass.webp" width="100%" alt="Bass: This is what bass looks like."></a><br><b>“You have to feel this one.”</b><br><sub>Bass. Press the liquid and slide, to play it yourself.</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://outcraft-ui.vercel.app/sections/optician"><img src="docs/media/optician.webp" width="100%" alt="Optician: Better with, or without?"></a><br><b>“We make things clear.”</b><br><sub>Optician. Move the glasses over the page.</sub></td>
    <td width="50%"><a href="https://outcraft-ui.vercel.app/sections/relaunch"><img src="docs/media/relaunch.webp" width="100%" alt="Relaunch: The old one had to go."></a><br><b>“We’ve started again.”</b><br><sub>Relaunch. Tap the old site anywhere.</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://outcraft-ui.vercel.app/sections/festival"><img src="docs/media/festival.webp" width="100%" alt="Festival: Rain or shine. Wind too."></a><br><b>“We’re on, whatever the weather.”</b><br><sub>Festival. Push the flag.</sub></td>
    <td width="50%"><a href="https://outcraft-ui.vercel.app/sections/trail"><img src="docs/media/trail.webp" width="100%" alt="Trail: See the whole climb."></a><br><b>“It’s a long way, and worth it.”</b><br><sub>Trail. Scroll the route.</sub></td>
  </tr>
</table>

<p align="center"><sub>Recorded from the real sections. <a href="https://outcraft-ui.vercel.app">Use them yourself →</a></sub></p>

**Outcraft UI is a set of finished website sections.** Each is designed around one effect, and the effect proves the headline. Nobody is told the watch is running: they wipe the dial and find out. You add a section to your site as source code, then change the words and the pictures until nothing of ours is left.

**Not sure it suits your site?** [Try three of the effects on a screenshot of it](https://outcraft-ui.vercel.app/try). The screenshot never leaves your browser.

## Quick start

**1. Set up once.** This finds your framework, source folder and import alias.

```bash
npx outcraft@latest init
```

**2. Add the section that says what you have to say.**

```bash
npx outcraft@latest add watch
```

**3. Put it on a page.** Give it the full width. It sets its own height, colours and type.

```tsx
import { WatchSection } from "@/components/outcraft/sections/watch";

export default function Page() {
  return <WatchSection />;
}
```

**4. Make it yours.** The README beside each section says where the words are, and how to make every picture. Yours go in `public/outcraft/watch/` under the same names.

## The sections

| Section | Use it for | What you make | Code | Our pictures |
|---|---|---|--:|--:|
| [**Watch**](https://outcraft-ui.vercel.app/sections/watch) | A product whose best part is hidden inside it: a watch, an engine, a speaker, a shoe | Your product from above, shut and open | 9 KB | 1.6 MB |
| [**House**](https://outcraft-ui.vercel.app/sections/house) | Home insulation, heat pumps, windows, energy surveys | The same view twice: normal, and in heat | 12 KB | 544 KB |
| [**Live build**](https://outcraft-ui.vercel.app/sections/live-build) | AI products that make or change things: site builders, coding agents, design tools | Nothing | 15 KB | None |
| [**Bass**](https://outcraft-ui.vercel.app/sections/bass) | Speakers, headphones, a record, a club, a sound engineer | A loop from music you own | 11 KB | 494 KB |
| [**Optician**](https://outcraft-ui.vercel.app/sections/optician) | Opticians, glasses, contact lenses, eye tests | Nothing | 13 KB | None |
| [**Relaunch**](https://outcraft-ui.vercel.app/sections/relaunch) | A redesign, a rebrand, a new version, a new name | Two screenshots of your old site | 11 KB | 938 KB |
| [**Festival**](https://outcraft-ui.vercel.app/sections/festival) | Festivals, outdoor events, sports days, races | Your artwork, printed flat | 16 KB | 1.5 MB |
| [**Trail**](https://outcraft-ui.vercel.app/sections/trail) | A walk, a ride, a race route, a national park | A height map of your hill; a script does the rest | 24 KB | 5.3 MB |

Code is the section and its effect, gzipped and measured on every build. Every section also shares one runtime of about 13 KB. Trail is a whole page, not a section for the middle of one.

Each section’s page also says when to pick another. An effect in the wrong place is only decoration.

## They hold up on a real site

- **A button for every gesture.** Whatever the cursor does, a button does too, so nobody misses the point because they use a keyboard or a phone.
- **Calm when asked.** Visitors who prefer less motion get the same idea without the movement.
- **Never a blank box.** Without WebGL, each section still makes its point with plain pictures and CSS.
- **A real phone version.** Laid out again for an upright screen, with its own pictures where they are needed.
- **Asleep off screen.** Effects stop when they are out of view, and lower their resolution before the page slows down.
- **Your code.** Readable source in your project, MIT licensed, pictures and sound included. Nothing to install beyond React.

## Built for coding agents

Connect it once, then tell your agent what the page has to say. It finds the section that fits, tells you which pictures it needs and puts the files in your project.

**Claude Code**

```bash
claude mcp add --transport http outcraft-ui https://outcraft-ui.vercel.app/mcp
```

**Codex**

```bash
codex mcp add outcraft-ui --url https://outcraft-ui.vercel.app/mcp
```

<details>
<summary><b>Cursor, other clients and the full tool list</b></summary>
<br>

```json
{ "mcpServers": { "outcraft-ui": { "url": "https://outcraft-ui.vercel.app/mcp" } } }
```

Prefer stdio? `codex mcp add outcraft-ui -- npx --yes --package=github:ybbb123/Outcraft-UI outcraft-ui-mcp` runs the same server locally.

| Tool | Does |
|---|---|
| `suggest` | Finds the section for a goal such as “we’re relaunching our site”, or an effect when no section fits. |
| `list_sections` | Every section: its idea, when to use it, when not to, and the pictures it needs. |
| `get_item` | Everything about one section or effect, including how to make the pictures. |
| `add` | The exact files `npx outcraft add` would write, for agents without a shell. |
| `get_preset` | One effect preset, resolved into ready-to-use props. |
| `compose`, `get_theme`, `list_originals`, `get_original`, `list_kit`, `get_kit_component`, `suggest_originals` | The effect and Kit tools, still answered. |
| `search_components`, `get_component`, `get_install_plan`, `list_libraries` | The Archive, unchanged from v1. |
</details>

No MCP? Agents can read [`llms.txt`](https://outcraft-ui.vercel.app/llms.txt) or use the skill in [`skills/outcraft`](skills/outcraft/SKILL.md).

## The effects on their own

Designing the section yourself? The [eight effects behind the sections](https://outcraft-ui.vercel.app/originals) install separately, with every setting typed and adjustable in a live Studio.

```bash
npx outcraft@latest add ferrofluid
```

```tsx
import { Ferrofluid } from "@/components/outcraft/ferrofluid";

<section style={{ position: "relative", height: "100svh" }}>
  <Ferrofluid preset="noir" />
</section>
```

Not using React? `mount(element, engine, { preset })` works anywhere.

<details>
<summary><b>Using the Kit, or an effect that isn’t listed?</b></summary>
<br>

Outcraft used to list ten more effects and a [Kit](https://outcraft-ui.vercel.app/kit) of 35 everyday components. They have left the catalogue, but their pages, install commands and MCP tools still work, so nothing you built on them breaks.

Effects installed on their own may load their example pictures from the Outcraft site. To host them yourself, copy `apps/web/public/assets/originals/<slug>/` (and `series/` beside it) to your server and set `globalThis.OUTCRAFT_ASSET_BASE = "https://your.cdn"` before mounting. Sections never do this: their pictures are always in your project.
</details>

## Star history

<a href="https://star-history.com/#ybbb123/Outcraft-UI&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=ybbb123/Outcraft-UI&type=Date&theme=dark">
    <img src="https://api.star-history.com/svg?repos=ybbb123/Outcraft-UI&type=Date" width="100%" alt="Star history of Outcraft UI">
  </picture>
</a>

If Outcraft earned a place in your project, [a star](https://github.com/ybbb123/Outcraft-UI) helps the next person find it.

## Contributing

Fixes and ideas are welcome, and so are new sections that pass one test: if the headline still works with the effect taken away, the idea is wrong. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

```bash
npm install
npm run dev
npm test
npm run build
```

<details>
<summary><b>What lives where</b></summary>
<br>

```
packages/
  sections/   the sections (one folder each) and what each is for
  originals/  the effects
  core/       settings, runtime (scheduler, shared context, quality governor), mount(), DOM bridge
  gl/         typed WebGL2 toolkit and GLSL chunks (noise, colour, SDF)
  motion/     springs, easing, sequencing, scroll progress
  react/      <OriginalCanvas> and createOriginalComponent()
  kit/        the Kit components, with kit-core/ for their behaviour
  cli/        the outcraft CLI (init, add, list, diff, update, preset)
  mcp/        the MCP server
  archive/    search over the frozen catalogue
apps/web/     the site (Next.js static export); each section on its own is at /lab/<name>
assets-src/   the scripts that made every picture, sound and film
scripts/      registry and llms.txt generation, production build
legacy/       the v1 catalogue, gallery and data pipeline
```

Outcraft began as a catalogue of other libraries’ components. That catalogue is now the [Archive](https://outcraft-ui.vercel.app/archive): frozen, searchable, and credited to its authors.
</details>

## Licence

[MIT](LICENSE), pictures and sound included. The names and places in the sections are made up. Third-party credits are in [THIRD_PARTY.md](THIRD_PARTY.md).
