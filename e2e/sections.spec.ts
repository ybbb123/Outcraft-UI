import { expect, test, type Page } from "@playwright/test";

const noWebGL = (page: Page) => page.addInitScript(() => {
  const real = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); } as never;
});
const built = (page: Page) => expect(page.locator('.build[data-phase="done"]')).toBeVisible({ timeout: 20_000 });

test.describe("house", () => {
  for (const [name, setup] of [["with WebGL", async () => {}], ["without WebGL", noWebGL]] as const)
    test(`the list explains a leak and the button shows all the heat, ${name}`, async ({ page }) => {
      await setup(page);
      await page.goto("/lab/house");
      const leak = page.locator(".house-leaks button").first();
      await leak.focus();
      await page.keyboard.press("Enter");
      await expect(leak).toContainText("The loft hatch under it was never insulated.");
      const all = page.locator(".house-words button");
      const before = await all.getAttribute("aria-pressed");
      await all.click();
      await expect(all).not.toHaveAttribute("aria-pressed", before!);
    });
});

test.describe("build", () => {
  const check = async (page: Page) => {
    await page.goto("/lab/build");
    await built(page);
    await expect(page.locator(".build-log")).not.toContainText("…");
    await page.getByRole("button", { name: "A newspaper" }).click();
    await expect(page.locator('.build[data-style="newspaper"][data-phase="building"]')).toBeVisible();
    await built(page);
    for (const part of await page.locator("[data-oc-part]").all()) await expect(part).toBeVisible();
    await expect(page.getByText("You asked at")).toBeVisible();
  };
  test("builds itself, then builds what you ask for", async ({ page }) => check(page));
  test("does the same with reduced motion", async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await check(page); });
  test("does the same without WebGL", async ({ page }) => { await noWebGL(page); await check(page); });
  test("finishes itself if the animation stops", async ({ page }) => {
    await page.goto("/lab/build");
    await expect(page.locator('.build[data-phase="building"]')).toBeVisible();
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
    await built(page);
    for (const part of await page.locator("[data-oc-part]").all()) await expect(part).toBeVisible();
  });
});
