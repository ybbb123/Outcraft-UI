// node assets-src/relaunch/old-site.mjs <outdir> : photographs old-site.html for landscape and upright screens.
import { chromium } from "@playwright/test";
const out = process.argv[2], browser = await chromium.launch();
for (const [name, width, height, scale] of [["old-wide", 1360, 850, 1.75], ["old-tall", 620, 1340, 1.8]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.goto(new URL("old-site.html", import.meta.url).href);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 84 });
}
await browser.close();
