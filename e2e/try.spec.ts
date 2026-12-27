import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const picture = readFileSync("apps/web/public/try/ours.webp");
const answer = (page: Page, status: number, body: object | Buffer) => page.route("**/api/capture", route => Buffer.isBuffer(body)
  ? route.fulfill({ status, contentType: "image/webp", body }) : route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) }));
const tag = (page: Page) => page.locator(".try__tag");

// The address box is only in builds that can open one: OUTCRAFT_TRY_ADDRESS=1 npm run build, then the same variable for the tests.
const byAddress = Boolean(process.env.OUTCRAFT_TRY_ADDRESS);

test("a screenshot is all it asks for, and it never leaves the browser", async ({ page }) => {
  test.skip(byAddress);
  const sent: string[] = []; page.on("request", r => { if (!["GET", "HEAD"].includes(r.method()) || r.postData() || r.url().includes("/api/")) sent.push(r.url()); });
  await page.goto("/try");
  await expect(page.locator(".try__stage canvas").first()).toBeVisible();
  await expect(page.locator(".try input[type=text]")).toHaveCount(0);
  const upload = page.getByLabel("Choose a screenshot");
  await upload.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByRole("alert").filter({ hasText: "Use a picture file" })).toBeVisible();
  await upload.setInputFiles({ name: "mine.webp", mimeType: "image/webp", buffer: picture });
  await expect(tag(page)).toHaveText("Effect preview your screenshot");
  for (const [name, hash] of [["Tip it back", "fly"], ["Break it", "break"], ["Hang it in the wind", "cloth"]]) {
    await page.getByRole("group", { name: "What to do with it" }).getByRole("button", { name }).click();
    await expect(page).toHaveURL(new RegExp(`#${hash}$`));
    await expect(page.locator(".try__stage canvas").first()).toBeVisible();
    await expect(tag(page)).toHaveText("Effect preview your screenshot");
  }
  expect(sent).toEqual([]);
});

test("type an address and every effect shows that site", async ({ page }) => {
  test.skip(!byAddress);
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  await answer(page, 200, picture);
  await page.goto("/try");
  await expect(tag(page)).toHaveText(/Effect preview.*Our own site/);
  await page.getByLabel("Your site’s address").fill("https://yoursite.com/");
  const sent = page.waitForRequest("**/api/capture");
  await page.keyboard.press("Enter");
  expect((await sent).postDataJSON()).toEqual({ url: "https://yoursite.com/", phone: false });
  await expect(tag(page)).toHaveText("Effect preview yoursite.com");
  await expect(page.locator(".try__stage canvas").first()).toBeVisible();

  await page.getByRole("button", { name: "Tip it back" }).click();
  await expect(page).toHaveURL(/#fly$/);
  await expect(page.locator(".try__page [data-oc-part]").nth(1)).toBeAttached();
  await expect(page.getByRole("button", { name: "Lay it flat" })).toBeVisible();

  await page.getByRole("group", { name: "What to do with it" }).getByRole("button", { name: "Break it" }).click();
  await page.locator(".try__bar").getByRole("button", { name: "Break it" }).click();
  await expect(page.getByRole("button", { name: "Put it back" })).toBeVisible();
  await page.getByRole("button", { name: "Put it back" }).click();
  await expect(page.locator(".try__bar").getByRole("button", { name: "Break it" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a refusal is said in words, and a screenshot works instead without leaving the browser", async ({ page }) => {
  test.skip(!byAddress);
  await answer(page, 429, { code: "full", message: "Today’s page pictures are used up." });
  await page.goto("/try");
  await expect(page.locator(".try__stage canvas").first()).toBeVisible();
  await page.getByRole("button", { name: "Show me" }).click();
  await expect(page.locator(".try__note")).toHaveText(/Type your address first/);
  await page.getByLabel("Your site’s address").fill("yoursite.com");
  await page.keyboard.press("Enter");
  await expect(page.locator(".try__note")).toHaveText("Today’s page pictures are used up.");
  await expect(page.getByLabel("Your site’s address")).toHaveAttribute("aria-invalid", "true");

  const sent: string[] = []; page.on("request", r => { if (r.method() !== "GET") sent.push(r.url()); });
  const upload = page.getByLabel("Use a screenshot instead");
  await upload.setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.locator(".try__note")).toHaveText(/Use a picture file/);
  await upload.setInputFiles({ name: "broken.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
  await expect(page.locator(".try__note")).toHaveText(/isn’t a picture/);
  await upload.setInputFiles({ name: "mine.webp", mimeType: "image/webp", buffer: picture });
  await expect(tag(page)).toHaveText("Effect preview your screenshot");
  expect(sent).toEqual([]);
});

test("a link can open one effect, with no server and with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/sections/relaunch");
  await page.getByRole("link", { name: "Try the effect on your site" }).click();
  await expect(page).toHaveURL(/\/try#break$/);
  const button = page.locator(".try__bar").getByRole("button");
  await expect(button).toHaveText("Break it");
  await expect(page.locator(".try__plain")).toBeVisible();
  await button.click();
  await expect(page.locator(".try__plain")).toHaveCSS("opacity", "0");
  await expect(page.getByText("The old one had to")).toBeVisible();
});

test("without WebGL the picture is still there, and it says why", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) { return /webgl/.test(type) ? null : real.call(this, type, ...rest); } as never;
  });
  await page.goto("/try");
  await expect(page.getByText("WebGL is off in this browser")).toBeVisible();
  await expect(page.locator(".try__plain")).toBeVisible();
});

for (const kind of ["cloth", "fly", "break"]) test(`/try#${kind} passes axe`, async ({ page }) => {
  await page.goto(`/try#${kind}`);
  await expect(page.locator(".try__stage canvas").first()).toBeVisible();
  await page.waitForTimeout(2500);
  const found = await new AxeBuilder({ page }).include("main").analyze();
  expect(found.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`)).toEqual([]);
});
