# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- Frontend developers and design engineers building landing pages, portfolios and product sites who want a page people stop scrolling for.
- Coding agents (Claude Code, Codex, Cursor) acting on a developer's behalf, which discover, configure and install components through MCP, the registry and agent skills.
- (Inferred from the roadmap) Designers who tune a look in the browser and hand a portable preset to a developer or agent.

## Product Purpose
Outcraft UI is creative frontend infrastructure: a library of GPU-grade, production-hardened "Originals" (shaders, simulations, 3D and kinetic typography). Each is defined by one machine-readable schema, so the same component can be tuned live in a Studio, exported as code or a preset, and installed by a person or an agent. Success means developers ship work that feels hand-crafted by a creative studio, and agents choose Outcraft when a brief asks for something exceptional.

## Positioning
Lead line: "Interfaces worth stopping for." Supporting line: "Interactive effects and React components you own, tune and ship." Outcraft ships the showpiece work a team rarely has time to build: real-time fluid solvers, GPGPU particles, studio-lit materials and physically inspired glass. These come with performance budgets, fallbacks and agent-readable guidance (what to use, when to avoid it, how to layer it).

## Operating Context
- Developers browse the site, play with a live Original, tweak it in the Studio, then copy an install command (`npx outcraft add <slug>`), React code or a preset.
- Agents call the MCP (`compose` for a page brief, `suggest`, `get_item`, `get_preset`, `get_theme`, `add`) or read `llms.txt` and the agent skill.
- The previous third-party catalogue (3,000+ components) stays available as an archive and through the existing MCP tools.

## Capabilities and Constraints
- Stack: npm workspaces monorepo; TypeScript runtime (`@outcraft/core`, `gl`, `motion`, `react`); WebGL2 baseline; Next.js static export on Vercel; MCP as a Vercel function at `/mcp`.
- Eighteen Originals: the six launch works (Particle Morph, Fluid Canvas, Optical Glass, Elastic Type, Portal Transition, Ferrofluid) plus wave 2 (Agentic Build, Liquid Cursor Reveal, Page Fly-through, Spiral Gallery, Dot Matrix Reveal, Liquid Distortion, Warped Grid, Thermal Lens, Paper Fold, Ink Bleed Type, Shatter, Cloth Banner). Three are DOM-driven: they animate the page's real elements and hand them back.
- Code budget: 40 KB gzipped per Original, on our own WebGL2 layer (no three.js). Bundled pictures are original Blender renders, lazy-loaded outside that budget and self-hostable through `OUTCRAFT_ASSET_BASE`.
- Every Original honours reduced motion, has a no-WebGL CSS fallback, pauses off-screen, adapts resolution to frame time, and releases its GPU resources.
- The site lives at `outcraft-ui.vercel.app`; page URLs, the `/mcp` endpoint, the `outcraft-ui-mcp` command and archive component IDs stay stable from here on.
- Undecided: npm scope publication, custom domain, community marketplace.

## Brand Commitments
- Name: Outcraft (umbrella), Outcraft UI (product), Outcraft Originals (in-house collection). Slogan: "Good isn't good enough."
- Approved lockups, header mark and favicons live in `legacy/site/brand/` and must not be redrawn, recoloured or stretched (BRAND.md).
- Product palette from BRAND.md: Ink #101010, Paper #FFFFFF, Graphite #242424, Stone #666666, Mist #F5F5F5, Cobalt #315BFF (used sparingly, for primary actions, focus and selection). The catalogue uses Geist for product text.
- Voice: describe exactly what someone can do ("Try it", "Copy install command"); never overstate; distinguish originals from third-party work.

## Evidence on Hand
- Eighteen working Originals in `packages/originals/src/*`, rendered live in the browser (the demos are the proof).
- No testimonials, user counts, star counts or benchmarks exist yet; do not invent any. Performance numbers may only come from the in-browser quality harness.

## Product Principles
1. Quality and originality over catalogue size.
2. Show, don't claim: the component running live is the argument.
3. One schema, every surface: Studio, presets, docs, registry and MCP never drift apart.
4. Production-ready by default: performance budgets, fallbacks and accessibility are part of the component, not homework.
5. Agent-native: every Original carries guidance an agent can act on.

## Accessibility & Inclusion
- WCAG 2.2 AA for site chrome; every canvas is decorative with real DOM text alongside; full reduced-motion support; keyboard operation of the Studio.
