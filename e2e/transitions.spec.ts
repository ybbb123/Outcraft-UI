import { expect, test } from "@playwright/test";

const at = (path: string) => (url: URL) => url.pathname.replace(/\/$/, "") === path;

test("a card opens its Studio, and Back returns to the same place", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.goto("/originals");
  await page.waitForLoadState("load");
  const card = page.locator('a.card[href="/originals/spiral-gallery"]');
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const y = await page.evaluate(() => window.scrollY);
  await card.click();
  await page.waitForURL(at("/originals/spiral-gallery"));
  await expect(page.locator(".studio__stage")).toBeVisible();
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await page.waitForURL(at("/originals"));
  await expect(card).toBeVisible();
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThan(40);
  expect(await page.locator(".card__work").evaluateAll(els => els.filter(e => e.style.getPropertyValue("view-transition-name")).length)).toBe(0);
  expect(errors).toEqual([]);
});

test("links still navigate without motion, and modified clicks stay the browser's", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/docs");
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Kit", exact: true }).click();
  await page.waitForURL(at("/kit"));
  const opened = context.waitForEvent("page");
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Docs" }).click({ modifiers: ["ControlOrMeta"] });
  await opened;
  expect(new URL(page.url()).pathname).toMatch(/^\/kit\/?$/);
});

test("the Kit narrows by category and search, and the URL remembers", async ({ page }) => {
  await page.goto("/kit");
  await page.waitForLoadState("load");
  const cards = page.locator(".kit-card:visible");
  const all = await cards.count();
  const pill = page.getByRole("group", { name: "Filter by category" }).getByRole("button", { name: /^Overlays/ });
  await expect(async () => { await pill.click(); await expect(pill).toHaveAttribute("aria-pressed", "true"); }).toPass();
  await expect(page).toHaveURL(/category=overlays/);
  const some = await cards.count();
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(all);
  await expect(pill).toContainText(String(some));
  await page.getByRole("searchbox", { name: "Search the Kit" }).fill("dialog");
  await expect(page).toHaveURL(/category=overlays&q=dialog/);
  await page.reload();
  await expect(pill).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("searchbox", { name: "Search the Kit" })).toHaveValue("dialog");
  await page.getByRole("searchbox", { name: "Search the Kit" }).fill("zzzz");
  await page.getByRole("button", { name: "Show everything" }).click();
  await expect(cards).toHaveCount(all);

  // Choosing from deep in the page brings the section's heading into view.
  await page.evaluate(() => window.scrollTo(0, 2500));
  await page.waitForTimeout(300);
  await page.getByRole("group", { name: "Filter by category" }).getByRole("button", { name: /^Inputs/ }).click();
  await expect(page.locator("#kit-inputs")).toBeInViewport();
});
