import { expect, test, type Page } from "@playwright/test";

/** Share of pixels that differ between two screenshots, in percent. */
const differs = (page: Page, a: Buffer, b: Buffer) => page.evaluate(async ([x, y]) => {
  const read = async (s: string) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
    const c = new OffscreenCanvas(bmp.width, bmp.height).getContext("2d")!;
    c.drawImage(bmp, 0, 0);
    return c.getImageData(0, 0, bmp.width, bmp.height).data;
  };
  const [p, q] = await Promise.all([read(x!), read(y!)]);
  let n = 0;
  for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) + Math.abs(p[i + 2]! - q[i + 2]!) > 24) n++;
  return (n / (p.length / 4)) * 100;
}, [a.toString("base64"), b.toString("base64")]);

test("Liquid Cursor Reveal closes itself, even with the cursor left on it", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 640 });
  await page.goto("/lab?o=liquid-cursor-reveal");
  // The picture before anything happened, taken with the cursor where the stroke will end, so the parallax matches.
  await page.mouse.move(600, 260);
  await page.waitForTimeout(4000);
  const before = await page.screenshot();
  for (let i = 0; i <= 40; i++) { await page.mouse.move(400 + i * 5, 260 + Math.sin(i / 6) * 60 * (1 - i / 40)); await page.waitForTimeout(12); }
  // CI draws in software and heals while the shutter is open, hence a modest bar.
  expect(await differs(page, before, await page.screenshot())).toBeGreaterThan(1);
  await page.waitForTimeout(2500);
  expect(await differs(page, before, await page.screenshot())).toBeLessThan(0.2);
});
