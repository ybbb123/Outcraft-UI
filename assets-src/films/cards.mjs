// The README banner and the link-preview card, made from the films' stills.
//   node assets-src/films/cards.mjs
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../../", import.meta.url), at = p => new URL(p, root);
const data = (p, type) => `data:${type};base64,${readFileSync(at(p)).toString("base64")}`;
const still = slug => `<img src="${data(`apps/web/public/films/${slug}.jpg`, "image/jpeg")}">`;
const columns = [["festival", "house", "optician", "live-build"], ["trail", "relaunch", "watch", "bass"]];

const page = (w, h, big) => `<!doctype html><style>
@font-face { font-family: Geist; src: url(${data("node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2", "font/woff2")}); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
body { width: ${w}px; height: ${h}px; background: #101010; color: #fff; font-family: Geist; display: grid; grid-template-rows: 100%; grid-template-columns: ${big ? "47% 53%" : "50% 50%"}; overflow: hidden; }
.text { display: flex; flex-direction: column; justify-content: space-between; padding: ${big ? "52px 0 52px 52px" : "52px 20px 52px 52px"}; }
.text img { height: ${big ? 50 : 52}px; align-self: start; margin: -4px; }
h1 { font-size: ${big ? 71 : 66}px; font-weight: 650; letter-spacing: -.045em; line-height: .98; }
p { margin-top: 20px; font-size: ${big ? 22 : 23}px; line-height: 1.4; color: #b0b0b0; letter-spacing: -.01em; }
.wall { display: flex; gap: 10px; height: 100%; }
.wall div { flex: none; width: ${big ? 330 : 340}px; display: grid; gap: 10px; align-content: start; }
.wall div:nth-child(1) { margin-top: ${big ? -46 : -64}px; } .wall div:nth-child(2) { margin-top: ${big ? -128 : -120}px; }
.wall img { width: 100%; display: block; border-radius: 10px; }
</style><div class="text"><img src="${data("apps/web/public/brand/lockup-dark.svg", "image/svg+xml")}"><div><h1>Interfaces worth stopping for.</h1><p>The part of your website people remember,<br>with your own words and pictures.</p></div></div>
<div class="wall">${columns.map(c => `<div>${c.map(still).join("")}</div>`).join("")}</div>`;

const browser = await chromium.launch();
for (const [file, w, h, scale, big] of [["docs/media/banner.jpg", 1280, 560, 2, true], ["apps/web/public/brand/social-card.png", 1200, 630, 1, false]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  await p.setContent(page(w, h, big)); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: fileURLToPath(at(file)), ...(file.endsWith("jpg") && { type: "jpeg", quality: 90 }) });
}
await browser.close();
