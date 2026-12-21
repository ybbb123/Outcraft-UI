import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const axe = async (page: import("@playwright/test").Page, include = "main") => {
  // Let entrance animations (staggered chips, presence springs) settle before measuring contrast.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  const results = await new AxeBuilder({ page }).include(include).analyze();
  return results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`);
};

test("⌘K searches the whole site and navigates", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("ControlOrMeta+k");
  const input = page.getByRole("combobox", { name: /Search Originals, Kit and pages/ });
  await expect(input).toBeFocused();
  await input.fill("dropdown");
  await expect(page.getByRole("option").first()).toContainText("Select");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/kit\/select$/);
  await expect(page.getByRole("heading", { level: 1, name: "Select" })).toBeVisible();
});

test("header search button opens the palette", async ({ page }) => {
  await page.goto("/docs");
  await page.getByRole("button", { name: "Search Originals, Kit and docs" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("button", { name: "Search Originals, Kit and docs" })).toBeFocused();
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

test("home Kit chapter is live and ⌘K button opens the palette", async ({ page }) => {
  await page.goto("/");
  const board = page.locator(".home-kit__board");
  await board.scrollIntoViewIfNeeded();
  await expect(board.locator(".oc-stream")).toContainText("under four kilobytes.", { timeout: 10_000 });
  await board.getByRole("button", { name: /Press/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
