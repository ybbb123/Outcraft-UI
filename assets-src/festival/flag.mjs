// node assets-src/festival/flag.mjs <outdir> : photographs flag.html for landscape and upright screens.
import { chromium } from "@playwright/test";
const out = process.argv[2], browser = await chromium.launch();
for (const [name, width, height] of [["flag-wide", 1100, 720], ["flag-tall", 760, 700]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  await page.goto(new URL("flag.html", import.meta.url).href);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88 });
}
await browser.close();
