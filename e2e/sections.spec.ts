import { expect, test, type Page } from "@playwright/test";

const noWebGL = (page: Page) => page.addInitScript(() => {
  const real = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); } as never;
});
const built = (page: Page) => expect(page.locator('.build-section[data-phase="done"]')).toBeVisible({ timeout: 20_000 });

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
    await page.goto("/lab/live-build");
    await built(page);
    await expect(page.locator(".build-log")).not.toContainText("…");
    await page.getByRole("button", { name: "A newspaper" }).click();
    await expect(page.locator('.build-section[data-style="newspaper"][data-phase="building"]')).toBeVisible();
    await built(page);
    for (const part of await page.locator("[data-oc-part]").all()) await expect(part).toBeVisible();
    await expect(page.getByText("You asked at")).toBeVisible();
  };
  test("builds itself, then builds what you ask for", async ({ page }) => check(page));
  test("does the same with reduced motion", async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await check(page); });
  test("does the same without WebGL", async ({ page }) => { await noWebGL(page); await check(page); });
  test("finishes itself if the animation stops", async ({ page }) => {
    await page.goto("/lab/live-build");
    await expect(page.locator('.build-section[data-phase="building"]')).toBeVisible();
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
    await built(page);
    for (const part of await page.locator("[data-oc-part]").all()) await expect(part).toBeVisible();
  });
});

test.describe("bass", () => {
  const now = (page: Page) => page.evaluate(() => Number(getComputedStyle(document.querySelector(".bass-section")!).getPropertyValue("--power")));
  for (const [name, setup] of [["with WebGL", async () => {}], ["without WebGL", noWebGL]] as const)
    test(`the liquid follows the bass and lies flat without it, ${name}`, async ({ page }) => {
      await setup(page);
      // Small, because test browsers draw the liquid without a graphics chip.
      await page.setViewportSize({ width: 480, height: 420 });
      await page.goto("/lab/bass");
      await page.waitForTimeout(500);
      expect(await now(page)).toBeLessThan(0.05);
      await page.getByRole("button", { name: "Play" }).click();
      await expect.poll(() => now(page), { timeout: 15_000 }).toBeGreaterThan(0.4);
      await page.getByRole("button", { name: "Take the bass out" }).click();
      // Longer than any rest in the tune, so flat means the bass is really gone.
      await page.waitForTimeout(1200);
      for (let i = 0; i < 12; i++) { expect(await now(page)).toBeLessThan(0.1); await page.waitForTimeout(100); }
      await page.getByRole("button", { name: "Pause" }).click();
      await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
    });
  test("says so when the music can't load", async ({ page }) => {
    await page.route("**/loop.mp3", r => r.abort());
    await page.goto("/lab/bass");
    await page.getByRole("button", { name: "Play" }).click();
    await expect(page.locator(".bass-hint")).toContainText("didn’t load");
  });
});

test.describe("optician", () => {
  for (const [name, setup] of [["with WebGL", async () => {}], ["without WebGL", noWebGL]] as const)
    test(`the glasses go on and off, by keyboard, ${name}`, async ({ page }) => {
      await setup(page);
      await page.goto("/lab/optician");
      await expect(page.getByRole("heading", { name: "Better with, or without?" })).toBeAttached();
      const stage = page.locator(".optician-stage"), wear = page.locator(".optician-wear");
      await page.waitForTimeout(3000);
      const blurred = (await stage.screenshot()).length;
      await wear.focus();
      await page.keyboard.press("Enter");
      await expect(wear).toHaveText("Take them off");
      await page.waitForTimeout(1800);
      expect(await stage.screenshot()).not.toHaveLength(blurred);
      // Another pair comes off the shelf, not onto your nose.
      await page.getByRole("button", { name: "Cat-eye" }).click();
      await expect(wear).toHaveText("Put them on");
    });
});

test.describe("relaunch", () => {
  const check = async (page: Page) => {
    await page.goto("/lab/relaunch");
    const fresh = page.locator(".relaunch-new"), ball = page.getByRole("button", { name: "Throw a ball at it" });
    await expect(fresh).toHaveAttribute("inert", "");
    await ball.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("link", { name: "Book a lane" })).toBeVisible();
    await expect(fresh).not.toHaveAttribute("inert");
    await expect(page.locator(".relaunch-old")).toHaveAttribute("data-lifted", "true");
    await page.getByRole("button", { name: "Put the old one back" }).click();
    await expect(ball).toBeFocused();
    await expect(fresh).toHaveAttribute("inert", "");
  };
  test("the old site breaks and comes back, by keyboard", async ({ page }) => check(page));
  test("does the same with reduced motion", async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await check(page); });
  test("does the same without WebGL", async ({ page }) => { await noWebGL(page); await check(page); });
  test("the new site still arrives if the screenshot can't load", async ({ page }) => {
    await page.route("**/old-*.jpg", r => r.abort());
    await page.goto("/lab/relaunch");
    await page.getByRole("button", { name: "Throw a ball at it" }).click();
    await expect(page.locator(".relaunch-old")).toHaveAttribute("data-lifted", "true", { timeout: 6000 });
  });
});

test.describe("festival", () => {
  const storm = (page: Page) => page.evaluate(() => Number(getComputedStyle(document.querySelector(".festival-section")!).getPropertyValue("--storm")));
  const check = async (page: Page) => {
    await page.goto("/lab/festival");
    const wind = page.getByRole("slider", { name: "Turn up the wind" });
    await expect(wind).toHaveAttribute("aria-valuetext", /^Force 4, moderate breeze/);
    await expect.poll(() => storm(page)).toBeLessThan(0.05);
    await wind.focus();
    for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowRight");
    await expect(page.getByText("Force 9")).toBeVisible();
    await expect.poll(() => storm(page), { timeout: 10_000 }).toBeGreaterThan(0.95);
    await page.keyboard.press("Home");
    await expect(page.getByText("Force 0")).toBeVisible();
    await expect.poll(() => storm(page), { timeout: 10_000 }).toBeLessThan(0.05);
    // The names on a moving flag are also there to be read out.
    await expect(page.getByText("Big Marjorie, Moth Committee")).toBeAttached();
  };
  test("one slider takes the whole page from calm to gale, by keyboard", async ({ page }) => check(page));
  test("the slider can be dragged", async ({ page }) => {
    await page.goto("/lab/festival");
    const box = (await page.getByRole("slider").boundingBox())!, y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.44, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 2, y, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByText("Force 9")).toBeVisible();
  });
  test("does the same with reduced motion", async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await check(page); });
  test("does the same without WebGL", async ({ page }) => { await noWebGL(page); await check(page); await expect(page.locator(".festival-paper")).toBeVisible(); });
});

test.describe("trail", () => {
  const tip = (page: Page) => page.getByRole("button", { name: "Tip the map back" });
  const flat = (page: Page) => page.getByRole("button", { name: "Lay the map flat" });
  const check = async (page: Page) => {
    await page.goto("/lab/trail");
    await expect(page.getByRole("heading", { name: "See the whole climb." })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await tip(page).focus();
    await page.keyboard.press("Enter");
    // Tipping walks you down to the car park, and every stop grows a sign.
    await expect.poll(() => page.evaluate(() => Math.round(document.documentElement.scrollHeight - innerHeight - scrollY)), { timeout: 8000 }).toBeLessThan(3);
    const hut = page.getByRole("button", { name: /Halfway Hut/ });
    await expect(hut).toBeVisible({ timeout: 12_000 });
    await expect(page.getByRole("link", { name: "Book a bunk, £28" })).toBeHidden();
    // A sign lays the map flat at its own stop.
    await hut.focus();
    await page.keyboard.press("Enter");
    await expect(tip(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Book a bunk, £28" })).toBeInViewport({ timeout: 8000 });
    await expect(page.locator(".trail-map")).toBeVisible();
  };
  test("the map tips up into the mountain and a sign takes you back, by keyboard", async ({ page }) => check(page));
  test("does the same with reduced motion", async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await check(page); });
  test("shows a picture of the mountain without WebGL", async ({ page }) => {
    await noWebGL(page);
    await page.goto("/lab/trail");
    await tip(page).click();
    await expect(page.getByRole("img", { name: /The whole mountain/ })).toBeVisible();
    await flat(page).click();
    await expect(page.getByRole("img", { name: /The whole mountain/ })).toHaveCount(0);
  });
  test("shows the picture too if the heights can't load", async ({ page }) => {
    await page.route("**/heights.webp", r => r.abort());
    await page.goto("/lab/trail");
    await page.waitForLoadState("networkidle");
    await tip(page).click();
    await expect(page.getByRole("img", { name: /The whole mountain/ })).toBeVisible();
  });
});
