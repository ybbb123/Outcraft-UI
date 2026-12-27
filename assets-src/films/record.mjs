// Records every section being used, for the catalogue, the README and link previews.
//   npm run build && npx serve dist -l 4311
//   node assets-src/films/record.mjs [slug …]        needs ffmpeg and a real graphics chip
// Writes apps/web/public/films/<slug>.mp4 and .jpg (a still from the best moment, `still` seconds in).
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SITE = process.env.SITE ?? "http://localhost:4311", OUT = new URL("../../apps/web/public/films/", import.meta.url).pathname;
const W = 1280, H = 800;

const at = { x: W * 0.9, y: H * 0.9 };
const ease = t => t * t * (3 - 2 * t);
async function along(page, path, ms) {
  const t0 = Date.now();
  for (;;) {
    const t = Math.min(1, (Date.now() - t0) / ms), [x, y] = path(ease(t));
    at.x = x; at.y = y;
    await page.mouse.move(x, y);
    if (t >= 1) return;
    await page.waitForTimeout(8);
  }
}
const to = (page, x, y, ms = 700) => { const a = { ...at }; return along(page, t => [a.x + (x - a.x) * t, a.y + (y - a.y) * t], ms); };
const box = async l => { const b = await l.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height, left: b.x, top: b.y }; };
async function press(page, locator, ms = 700) { const b = await box(locator); await to(page, b.x, b.y, ms); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); }
const button = (page, name) => page.getByRole("button", { name });

const FILMS = {
  watch: { still: 1.1, act: async p => {
    const h = await box(p.locator(".watch-hands")), r = h.w / 2;
    await to(p, h.x - 1.3 * r, h.y - 0.5 * r, 500);
    await along(p, t => [h.x + r * 0.6 * Math.sin(t * 9 - 1.4), h.y - 0.55 * r + t * 1.15 * r], 3600);
    await along(p, t => [h.x + 0.35 * r - t * 0.8 * r, h.y + 0.5 * r - t * 0.7 * r], 1000);
    await press(p, button(p, "Open the case")); await p.waitForTimeout(2600);
  } },
  house: { still: 3.2, act: async p => {
    const pts = [[0.62, 0.3], [0.72, 0.42], [0.55, 0.55], [0.44, 0.66], [0.7, 0.68]];
    for (const [x, y] of pts) { await to(p, W * x, H * y, 1000); await p.waitForTimeout(250); }
    await press(p, button(p, "See it all in heat")); await p.waitForTimeout(1700);
  } },
  "live-build": { fresh: true, still: 5.4, act: async p => {
    await p.locator('.build-section[data-phase="done"]').waitFor({ timeout: 30_000 }); await p.waitForTimeout(700);
    await press(p, button(p, "A newspaper")); await p.waitForTimeout(700);
    await p.locator('.build-section[data-phase="done"]').waitFor({ timeout: 30_000 }); await p.waitForTimeout(1300);
  } },
  bass: { still: 4.9, act: async p => {
    await press(p, button(p, "Play"), 500); await to(p, W * 0.93, H * 0.5, 500); await p.waitForTimeout(5400);
    await press(p, button(p, "Take the bass out"), 500); await p.waitForTimeout(1700);
  } },
  optician: { still: 3, act: async p => {
    await along(p, t => [W * (0.16 + 0.62 * t), H * (0.3 + 0.1 * Math.sin(t * 6))], 2400);
    await along(p, t => [W * (0.78 - 0.5 * t), H * (0.4 + 0.24 * t)], 1900);
    await press(p, button(p, "Put them on")); await p.waitForTimeout(2600);
  } },
  relaunch: { still: 1.75, act: async p => {
    await to(p, W * 0.46, H * 0.42, 900); await p.waitForTimeout(150);
    await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(700);
    await to(p, W * 0.92, H * 0.8, 900); await p.waitForTimeout(2600);
  } },
  festival: { crf: 31, still: 5.6, act: async p => {
    await along(p, t => [W * (0.3 + 0.35 * t), H * (0.4 - 0.08 * Math.sin(t * 7))], 1300);
    const s = await box(p.locator("input[type=range]")), knob = v => s.left + 10 + (s.w - 20) * v, now = await p.locator("input[type=range]").evaluate(i => (i.value - i.min) / (i.max - i.min));
    await to(p, knob(now), s.y, 600); await p.mouse.down(); await to(p, knob(1), s.y, 2600); await p.mouse.up(); await p.waitForTimeout(2400);
  } },
  trail: { crf: 34, still: 8.2, act: async p => {
    const far = await p.evaluate(() => document.querySelector(".trail-section").offsetHeight - innerHeight);
    for (let i = 0, t0 = Date.now(); i < 1;) { i = Math.min(1, (Date.now() - t0) / 3600); await p.evaluate(y => scrollTo({ top: y, behavior: "instant" }), far * 0.62 * ease(i)); await p.waitForTimeout(8); }
    await press(p, button(p, "Tip the map back"), 700); await p.waitForTimeout(4600);
  } },
};

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--autoplay-policy=no-user-gesture-required"] });
mkdirSync(OUT, { recursive: true });
for (const slug of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FILMS)) {
  const film = FILMS[slug], context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5 }), page = await context.newPage();
  page.on("pageerror", e => console.log(slug, "page error:", e.message));
  // The recording leaves the pointer out, so draw one.
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => {
    const c = document.createElement("div");
    c.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;width:24px;height:24px;margin:-2px 0 0 -3px;pointer-events:none;translate:-60px -60px";
    c.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 2.5v16.6l4.4-4 2.9 6.6 2.9-1.3-2.9-6.4h6z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.documentElement.append(c);
    addEventListener("pointermove", e => { c.style.translate = `${e.clientX}px ${e.clientY}px`; }, true);
  }));
  const cdp = await context.newCDPSession(page), dir = mkdtempSync(join(tmpdir(), "film-")), frames = [];
  cdp.on("Page.screencastFrame", e => { const f = join(dir, `${frames.length}.jpg`); writeFileSync(f, Buffer.from(e.data, "base64")); frames.push([f, e.metadata.timestamp]); cdp.send("Page.screencastFrameAck", { sessionId: e.sessionId }).catch(() => {}); });
  await page.goto(`${SITE}/lab/${slug}`, { waitUntil: "domcontentloaded" });
  if (!film.fresh) await page.waitForTimeout(2800);
  at.x = W * 0.9; at.y = H * 0.86;
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: W * 2, maxHeight: H * 2 });
  await film.act(page);
  await cdp.send("Page.stopScreencast");
  await context.close();
  writeFileSync(join(dir, "list.txt"), frames.map(([f, t], i) => `file '${f}'\nduration ${((frames[i + 1]?.[1] ?? t + 0.016) - t).toFixed(4)}`).join("\n"));
  const mp4 = join(OUT, `${slug}.mp4`), ffmpeg = args => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args]);
  ffmpeg(["-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"), "-vf", "fps=30,scale=1120:-2:flags=lanczos,format=yuv420p", "-an", "-c:v", "libx264", "-preset", "veryslow", "-crf", String(film.crf ?? 27), "-movflags", "+faststart", mp4]);
  ffmpeg(["-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"), "-vf", `fps=30,trim=start=${film.still},scale=1120:-2:flags=lanczos`, "-frames:v", "1", "-q:v", "4", join(OUT, `${slug}.jpg`)]);
  rmSync(dir, { recursive: true });
  console.log(slug, frames.length, "frames");
}
await browser.close();
