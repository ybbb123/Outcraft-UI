import { expect, test } from "@playwright/test";

// Pixel snapshots of the Kit's signature look. Reduced motion makes every spring snap to rest,
// so frames are deterministic. Refresh baselines on purpose: npx playwright test visual --update-snapshots
test.use({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1, reducedMotion: "reduce" });

const still = ["button", "field", "checkbox", "switch", "segmented", "slider", "tabs", "accordion", "card", "badge", "avatar", "token-meter"];

for (const slug of still) {
  for (const theme of ["Light", "Dark"] as const) {
    test(`look: ${slug} (${theme.toLowerCase()})`, async ({ page }) => {
      await page.goto(`/kit/${slug}`);
      await page.waitForLoadState("networkidle");
      const stage = page.locator(".kit-stage");
      if (theme === "Dark") await stage.getByRole("radio", { name: "Dark" }).click();
      await page.evaluate(() => document.fonts.ready);
      await expect(stage.locator(".kit-stage__canvas")).toHaveScreenshot(`${slug}-${theme.toLowerCase()}.png`, { animations: "disabled", maxDiffPixelRatio: 0.01 });
    });
  }
}

const open: [string, (p: import("@playwright/test").Page) => Promise<void>][] = [
  ["select", async p => { await p.locator(".kit-stage [role=combobox]").first().click(); await expect(p.getByRole("listbox")).toBeVisible(); }],
  ["menu", async p => { await p.locator(".kit-stage").getByRole("button", { name: "File" }).click(); await expect(p.getByRole("menu")).toBeVisible(); }],
  ["dialog", async p => { await p.locator(".kit-stage").getByRole("button").first().click(); await expect(p.getByRole("dialog")).toBeVisible(); }],
];

for (const [slug, act] of open) {
  test(`look: ${slug} open`, async ({ page }) => {
    await page.goto(`/kit/${slug}`);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    await act(page);
    await page.waitForTimeout(300);
    await expect(page).toHaveScreenshot(`${slug}-open.png`, { animations: "disabled", maxDiffPixelRatio: 0.01, mask: [page.locator("header.header")] });
  });
}
