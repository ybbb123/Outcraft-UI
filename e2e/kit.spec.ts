import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const section = (page: Page, slug: string) => page.locator(`[data-demo="${slug}"]`);

test.beforeEach(async ({ page }) => {
  await page.goto("/lab/kit");
  await page.waitForLoadState("networkidle");
});

test("kit page has no axe violations", async ({ page }) => {
  const results = await new AxeBuilder({ page }).include("[data-demo]").analyze();
  expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`)).toEqual([]);
});

test("select: keyboard open, move, choose, focus returns, typeahead", async ({ page }) => {
  const trigger = section(page, "select").getByRole("combobox");
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  const list = page.getByRole("listbox");
  await expect(list).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(trigger).toHaveAttribute("aria-activedescendant", /opt-2$/);
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveText(/Vite/);
  await expect(trigger).toBeFocused();
  await expect(list).toHaveCount(0);
  await page.keyboard.press("a");
  await expect(trigger).toHaveText(/Astro/);
  await page.keyboard.press("Space");
  await expect(page.getByRole("option", { name: "Astro" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
});

test("select: disabled option is skipped", async ({ page }) => {
  const trigger = section(page, "select").getByRole("combobox");
  await trigger.click();
  await page.keyboard.press("End");
  await expect(trigger).toHaveAttribute("aria-activedescendant", /opt-3$/);
});

test("combobox: filters fuzzily and picks with Enter", async ({ page }) => {
  const input = section(page, "combobox").getByRole("combobox");
  await input.fill("bry");
  const options = page.getByRole("option");
  await expect(options.first()).toContainText(/berry/i);
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue(/berry/i);
  await input.fill("zzzz");
  await expect(page.getByRole("status").filter({ hasText: "No matches" })).toBeVisible();
  await page.keyboard.press("Escape");
});

test("menu: arrow keys, submenu in and out, Escape restores focus", async ({ page }) => {
  const trigger = section(page, "menu").getByRole("button", { name: "File" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu").first();
  await expect(menu).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("menu")).toHaveCount(2);
  await expect(page.getByRole("menuitem", { name: "Open recent" })).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menuitem", { name: "Open recent" })).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("menu: typeahead and checkbox item", async ({ page }) => {
  await section(page, "menu").getByRole("button", { name: "File" }).click();
  await page.keyboard.press("s");
  const grid = page.getByRole("menuitemcheckbox", { name: "Show grid" });
  await expect(page.getByRole("menu").first()).toHaveAttribute("aria-activedescendant", (await grid.getAttribute("id"))!);
  await page.keyboard.press("Enter");
  await expect(grid).toHaveAttribute("aria-checked", "false");
});

test("dialog: traps focus, Escape closes, focus returns", async ({ page }) => {
  const trigger = section(page, "dialog").getByRole("button", { name: "Edit profile" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("textbox")).toBeFocused();
  for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
  expect(await dialog.evaluate(d => d.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("alert dialog ignores outside clicks", async ({ page }) => {
  await section(page, "dialog").getByRole("button", { name: "Delete project" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(page.getByRole("alertdialog")).toBeVisible();
});

test("command palette: fuzzy ranks and runs", async ({ page }) => {
  await section(page, "command").getByRole("button", { name: /Open palette/ }).click();
  const input = page.getByRole("dialog", { name: "Command palette" }).getByRole("combobox");
  await expect(input).toBeFocused();
  await input.fill("ferro");
  await expect(page.getByRole("option").first()).toContainText("Ferrofluid");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Command palette" })).toHaveCount(0);
});

test("tabs: arrows move and select, RTL flips", async ({ page }) => {
  const tabs = section(page, "tabs").getByRole("tablist").first();
  await tabs.getByRole("tab", { name: "Overview" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Activity" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tabs.getByRole("tab", { name: "Settings" })).toBeFocused();
  await page.evaluate(() => document.querySelector('[data-demo="tabs"]')!.setAttribute("dir", "rtl"));
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Activity" })).toHaveAttribute("aria-selected", "true");
});

test("radio group: roving tab stop and arrows skip disabled", async ({ page }) => {
  const group = section(page, "radio").getByRole("radiogroup");
  await group.getByRole("radio", { name: "Pro" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(group.getByRole("radio", { name: "Hobby" })).toBeChecked();
  expect(await group.locator('[tabindex="0"]').count()).toBe(1);
});

test("slider: keys follow the ARIA pattern", async ({ page }) => {
  const slider = section(page, "slider").getByRole("slider");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuenow", "63");
  await page.keyboard.press("PageUp");
  await expect(slider).toHaveAttribute("aria-valuenow", "73");
  await page.keyboard.press("End");
  await expect(slider).toHaveAttribute("aria-valuenow", "100");
  await page.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", "0%");
});

test("checkbox: parent goes indeterminate", async ({ page }) => {
  const s = section(page, "checkbox");
  const all = s.getByRole("checkbox", { name: "All notifications" });
  await expect(all).toHaveAttribute("aria-checked", "mixed");
  await all.click();
  await expect(all).toHaveAttribute("aria-checked", "true");
  await s.getByRole("checkbox", { name: "Mentions" }).press("Space");
  await expect(all).toHaveAttribute("aria-checked", "mixed");
});

test("accordion: single mode keeps one open", async ({ page }) => {
  const s = section(page, "accordion");
  await s.getByRole("button", { name: "Do I own the code?" }).click();
  await expect(s.getByRole("region")).toHaveCount(1);
  await s.getByRole("button", { name: "Can I theme it?" }).click();
  await expect(s.getByRole("button", { name: "Do I own the code?" })).toHaveAttribute("aria-expanded", "false");
  await expect(s.getByText("thirty CSS custom properties")).toBeVisible();
});

test("toast: announces and stacks", async ({ page }) => {
  const s = section(page, "toast");
  await s.getByRole("button", { name: "Success" }).click();
  await s.getByRole("button", { name: "With action" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Link copied" })).toBeVisible();
  await expect(page.locator(".oc-toast")).toHaveCount(2);
});

test("popover: opens, focuses inside, closes on outside click", async ({ page }) => {
  const trigger = section(page, "popover").getByRole("button", { name: "Invite" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Invite" });
  await expect(dialog.getByRole("textbox")).toBeFocused();
  await page.mouse.click(5, 300);
  await expect(page.getByRole("dialog", { name: "Invite" })).toHaveCount(0);
});

test("reduced motion: overlays open without animation", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/lab/kit");
  await section(page, "select").getByRole("combobox").click();
  const p = await page.locator(".oc-pop").evaluate(el => el.style.getPropertyValue("--oc-p"));
  expect(Number(p)).toBe(1);
  await ctx.close();
});

test("prompt input: Enter sends, Shift+Enter breaks, slash menu picks, Stop shows while busy", async ({ page }) => {
  const s = section(page, "prompt-input");
  const field = s.getByRole("textbox", { name: "Ask anything…" });
  await field.fill("first line");
  await field.press("Shift+Enter");
  await field.pressSequentially("second");
  await expect(field).toHaveValue("first line\nsecond");
  await field.press("Enter");
  await expect(field).toHaveValue("");
  await expect(s.getByRole("button", { name: "Stop generating" })).toBeVisible();
  await s.getByRole("button", { name: "Stop generating" }).click();
  await expect(s.getByRole("button", { name: "Send" })).toBeVisible();
  await field.fill("/k");
  await expect(page.getByRole("listbox", { name: "Commands" })).toBeVisible();
  await field.press("Enter");
  await expect(field).toHaveValue("/kit ");
});

test("streaming text reveals everything and announces once done", async ({ page }) => {
  const s = section(page, "streaming-text");
  await s.getByRole("button", { name: "Stream a reply" }).click();
  await expect(s.locator(".oc-stream")).toContainText("Raymarching the field gives the chrome its depth.", { timeout: 10_000 });
  await expect(s.locator(".oc-stream__caret")).toHaveCount(0, { timeout: 5_000 });
});

test("tool call expands to show input and output", async ({ page }) => {
  const s = section(page, "tool-call");
  const head = s.getByRole("button", { name: /Searching the archive/ });
  await expect(s.getByText("Input", { exact: true }).first()).toBeHidden();
  await head.click();
  await expect(head).toHaveAttribute("aria-expanded", "true");
  await expect(s.getByText('"date picker"')).toBeVisible();
});

test("drop zone rejects files with a reason", async ({ page }) => {
  const s = section(page, "drop-zone");
  await s.locator('input[type="file"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(s.getByText(/notes\.txt is not an accepted type/)).toBeVisible();
  await s.locator('input[type="file"]').setInputFiles({ name: "shot.png", mimeType: "image/png", buffer: Buffer.from("png") });
  await expect(s.getByRole("button", { name: "Remove shot.png" })).toBeVisible();
});
