import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const axe = async (page: import("@playwright/test").Page, include = "main") => {
  // Let entrance animations (staggered chips, presence springs) settle before measuring contrast.
  // Not "networkidle": a page with a looping film may never go idle.
  await page.waitForLoadState("load");
  await page.waitForTimeout(1300);
  const results = await new AxeBuilder({ page }).include(include).exclude("iframe").analyze();
  return results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`);
};

test("⌘K searches the whole site and navigates", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("ControlOrMeta+k");
  const input = page.getByRole("combobox", { name: /Search sections, effects and pages/ });
  await expect(input).toBeFocused();
  // By what someone has to say or sell, not only by name.
  await input.fill("rebrand");
  await expect(page.getByRole("option").first()).toContainText("Relaunch");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/sections\/relaunch$/);
  await expect(page.getByRole("heading", { level: 1, name: "Relaunch" })).toBeVisible();
});

test("header search button opens the palette", async ({ page }) => {
  await page.goto("/docs");
  await page.getByRole("button", { name: "Search sections, effects and docs" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("button", { name: "Search sections, effects and docs" })).toBeFocused();
});

test("Kit index lists every component and passes axe", async ({ page }) => {
  await page.goto("/kit");
  await expect(page.locator(".kit-card")).toHaveCount(35);
  expect(await axe(page)).toEqual([]);
});

test("component page: dark stage carries its theme into the portalled popup", async ({ page }) => {
  await page.goto("/kit/select");
  expect(await axe(page)).toEqual([]);
  await page.locator(".kit-stage").getByRole("radio", { name: "Dark" }).click();
  await page.locator(".kit-stage [role=combobox]").first().click();
  const listbox = page.getByRole("listbox");
  await expect(listbox).toBeVisible();
  await expect(page.locator("[data-oc-portal]", { has: listbox })).toHaveAttribute("data-oc-theme", "dark");
});

test("RTL switch mirrors the demo and its popup", async ({ page }) => {
  await page.goto("/kit/menu");
  await page.locator(".kit-stage").getByRole("radio", { name: "RTL" }).click();
  await page.locator(".kit-stage").getByRole("button", { name: "File" }).click();
  await expect(page.locator("[data-oc-portal]", { has: page.getByRole("menu") })).toHaveAttribute("dir", "rtl");
});

test("Remix applies tokens live and keeps them in the URL", async ({ page }) => {
  await page.goto("/kit/remix");
  await page.waitForLoadState("networkidle");
  await page.getByRole("radio", { name: "Emerald" }).click();
  const preview = page.locator(".remix__preview");
  await expect(preview).toHaveAttribute("style", /--oc-accent: ?#0f9f6e/);
  await expect(page.locator(".remix__export code")).toContainText("--oc-accent: #0f9f6e;");
  const url = page.url();
  await page.goto("about:blank");
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".remix__preview")).toHaveAttribute("style", /--oc-accent: ?#0f9f6e/);
  expect(await axe(page)).toEqual([]);
});

const SECTIONS = ["watch", "house", "live-build", "bass", "optician", "relaunch", "festival", "trail"];

test("home asks what you have to say, and each answer leads to its section", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("The part of your website people remember, with your own words and pictures.").first()).toBeVisible();
  const say = page.locator(".sayings a");
  await expect(say).toHaveCount(SECTIONS.length);
  await say.first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await say.filter({ hasText: "We make things clear." }).click();
  // It comes to rest just under the header.
  await expect.poll(() => page.locator("#optician").evaluate(e => Math.round(e.getBoundingClientRect().top)), { timeout: 10_000 }).toBe(76);
  await page.waitForTimeout(800); // the smooth scroll lets go
  await expect(page.locator("#optician .optician-section")).toBeVisible();
  // Sections load as you approach and go when they are far behind, and the page keeps its shape.
  await expect(page.locator(".watch-section")).toHaveCount(0);
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.locator("#watch").scrollIntoViewIfNeeded();
  await expect(page.locator(".watch-section")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBe(tall);
});

test("home passes axe with reduced motion, and no film plays by itself", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await axe(page)).toEqual([]);
  await page.locator("#trail").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(await page.locator("video").evaluateAll(v => v.filter(x => !(x as HTMLVideoElement).paused).length)).toBe(0);
});

test("the catalogue shows every section, and one button pauses the films", async ({ page }) => {
  await page.goto("/sections");
  await expect(page.locator("a.card")).toHaveCount(SECTIONS.length);
  expect(await axe(page)).toEqual([]);
  await page.evaluate(() => scrollTo(0, 0));
  const playing = () => page.locator("video").evaluateAll(v => v.filter(x => !(x as HTMLVideoElement).paused).length);
  await expect.poll(playing).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Pause the films" }).click();
  await expect.poll(playing).toBe(0);
});

for (const slug of SECTIONS)
  test(`the ${slug} page runs the section, passes axe and says how to make it yours`, async ({ page }) => {
    test.slow(); // test browsers draw without a graphics chip
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(String(e)));
    await page.goto(`/sections/${slug}`);
    await expect(page.locator(".section-view section, .section-view article, .section-view main").first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Make it yours" })).toBeVisible();
    await expect(page.getByText(`npx outcraft add ${slug}`).first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await axe(page, ".section-doc")).toEqual([]);
    expect(errors).toEqual([]);
  });

for (const path of ["/", "/sections", "/sections/watch", "/sections/trail", "/docs", "/try", "/originals"])
  test(`${path} never scrolls sideways on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });

test("Kit and Archive have left the menus, and their old links still work", async ({ page }) => {
  await page.goto("/archive");
  await expect(page.getByRole("heading", { level: 1, name: "Archive" })).toBeVisible();
  await page.goto("/kit");
  await expect(page.getByText("The Kit has retired from the catalogue")).toBeVisible();
  for (const landmark of [page.getByRole("banner"), page.getByRole("contentinfo")]) {
    await expect(landmark.getByRole("link", { name: /^(Kit|Archive)/ })).toHaveCount(0);
  }
});

test("Live build's Hurry up button stays with its section", async ({ page }) => {
  await page.goto("/sections/live-build");
  const button = page.getByRole("button", { name: "Hurry up" });
  await expect(button).toBeInViewport();
  await page.getByRole("heading", { name: "Make it yours" }).evaluate(e => e.scrollIntoView({ block: "start", behavior: "instant" }));
  await expect(button).not.toBeInViewport();
});

test("the hero still says its name without WebGL", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".hero__words")).toBeHidden();
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); } as never;
  });
  await page.reload();
  await expect(page.locator(".hero__words")).toBeVisible();
});
