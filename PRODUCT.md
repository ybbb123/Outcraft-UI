# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- People who build websites (frontend developers, design engineers, founders) and want one part of the page that visitors remember.
- Coding agents (Claude Code, Codex, Cursor) acting for them, which find, add and adapt a section through MCP, the registry and the agent skill.

## Product Purpose
Outcraft UI ships finished website sections, each designed around one astonishing effect. The effect proves the headline: nobody is told the watch is running, they wipe the dial and find out. You add a section as source you own, then change the words and the pictures.

The test for every section: if the headline still works with the effect removed, the idea is wrong.

Success means someone ships a page people talk about, with nothing of ours left on it.

## Positioning
Lead line: "Interfaces worth stopping for." Supporting line: "The part of your website people remember, with your own words and pictures."

Component libraries give you every part of a page. Effect libraries give you an effect and leave you to find a use for it. Outcraft gives you the one part worth remembering, already designed around its effect, with exact instructions for making it yours. Design guidance for the rest of the page is a separate product, Outcraft Design, and stays separate.

## Operating Context
- A visitor picks by what they have to say ("The best part is on the inside."), not by how a section looks. They use it live, run `npx outcraft add <name>`, then follow its README to replace the words and pictures.
- Agents call the MCP (`suggest`, `list_sections`, `get_item`, `add`) or read `llms.txt` and the agent skill.
- The Kit, the unlisted effects and the third-party Archive have left the catalogue. Their pages, install commands and MCP tools keep working.

## Capabilities and Constraints
- Eight sections: Watch, House, Live build, Bass, Optician, Relaunch, Festival, and Trail (a whole page). Each looks as if a different studio made it: its own colour, type and layout.
- Every section ships its layout, words, pictures or sound, phone version, a button that does the same job as the gesture, a reduced-motion version, a no-WebGL version, what to use it for, when to pick another, and how to make each picture.
- The site lists only effects that have a section. The other ten stay installable and are not suggested.
- Code budget: 40 KB gzipped per effect, on our own WebGL2 layer (no three.js). All pictures and sound are made from scratch, with their scripts in `assets-src`. No real brands.
- Stack: npm workspaces; TypeScript runtime (`@outcraft/core`, `gl`, `motion`, `react`); Next.js static export on Vercel; MCP as a Vercel function at `/mcp`.
- The site lives at `outcraft-ui.vercel.app`; page URLs, the `/mcp` endpoint, the `outcraft-ui-mcp` command, install names and archive component IDs stay stable.

## Brand Commitments
- Name: Outcraft (umbrella), Outcraft UI (product). The finished pieces are "sections"; the effects inside them are called "effects" on the site and `originals` in code. Slogan: "Good isn't good enough."
- Approved lockups, header mark and favicons live in `legacy/site/brand/` and must not be redrawn, recoloured or stretched (BRAND.md).
- Product palette from BRAND.md: Ink #101010, Paper #FFFFFF, Graphite #242424, Stone #666666, Mist #F5F5F5, Cobalt #315BFF (used sparingly, for primary actions, focus and selection). The catalogue uses Geist for product text.
- Voice: describe exactly what someone can do ("Try it", "Copy install command"); never overstate; distinguish originals from third-party work.

## Evidence on Hand
- Eight working sections in `packages/sections/src/*`, live on the home page. Using one is the proof.
- No testimonials, user counts, star counts or benchmarks exist yet; do not invent any. Sizes come from the build, and performance numbers only from the in-browser quality harness.

## Product Principles
1. The effect proves the headline, or the section does not ship.
2. Fewer and finished, over many and nearly.
3. Show, don't claim: the section running live is the argument.
4. It must survive being changed. Someone else's words and pictures have to look as good as ours.
5. Production-ready by default: budgets, fallbacks, phone versions and keyboard use are part of the section, not homework.
6. Say when not to use it.

## Accessibility & Inclusion
- WCAG 2.2 AA for site chrome; every canvas is decorative with real DOM text alongside; full reduced-motion support; keyboard operation of the Studio.
