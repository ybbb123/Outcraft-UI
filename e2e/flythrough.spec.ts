import { expect, test, type Page } from "@playwright/test";

// The page must be the same page before, during and after 3D: same scroll, same elements, same values.
test.use({ viewport: { width: 1280, height: 800 } });
const toggle = (page: Page) => page.locator("[data-oc-overlay] > button").evaluate(b => (b as HTMLButtonElement).click());
const settled = async (page: Page, open: boolean) => {
  await expect(page.locator("[data-oc-overlay] > button")).toHaveAttribute("aria-pressed", String(open));
  await expect.poll(() => page.locator("[data-outcraft-content] h2").first().evaluate(h => getComputedStyle(h).transform !== "none")).toBe(open);
  await page.waitForTimeout(900);
};

for (const mode of ["held", "tall"] as const) {
  test(`fly-through round trip (${mode === "tall" ? "the window scrolls" : "scrolls inside its host"})`, async ({ page }) => {
    await page.goto(`/lab?o=page-flythrough${mode === "tall" ? "&tall" : ""}`);
    const host = page.locator("[data-outcraft-host]");
    await expect(host.locator("h1")).toBeVisible();
    const scroll = (y?: number) => host.evaluate((h, [m, to]) => {
      if (to !== undefined) { if (m === "tall") window.scrollTo(0, to as number); else h.scrollTop = to as number; }
      return m === "tall" ? window.scrollY : h.scrollTop;
    }, [mode, y] as const);
    await host.locator("input").fill("Ada");
    await scroll(1200);
    await page.waitForTimeout(500);
    const shape = () => host.evaluate(h => { const c = h.querySelector("[data-outcraft-content]")!; const all = [...c.querySelectorAll<HTMLElement>("*")];
      const look = all.map(el => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return [el.tagName, s.backgroundColor, s.transform, s.visibility, s.overflow, s.textShadow, s.boxShadow, s.willChange, Math.round(r.top), Math.round(r.width), Math.round(r.height)].join("|"); });
      return { look, text: c.textContent }; });
    const at = await scroll(), before = await shape();

    await toggle(page);
    await settled(page, true);
    expect(Math.abs((await scroll()) - at)).toBeLessThan(2);
    expect(await host.evaluate(h => document.documentElement.scrollWidth <= window.innerWidth && h.scrollWidth <= h.clientWidth)).toBe(true);
    await scroll(at + 500);
    await page.waitForTimeout(400);
    expect(await scroll()).toBeGreaterThan(at + 480);
    await expect(host.locator("input")).toHaveValue("Ada");

    // A link inside the tilted page still goes where it points.
    await host.locator("a", { hasText: "How we pack" }).evaluate(a => (a as HTMLAnchorElement).click());
    await expect.poll(scroll as () => Promise<number>, { timeout: 6000 }).toBeGreaterThan(2000);
    await page.waitForTimeout(900);
    const button = await host.getByRole("button", { name: "Book a visit" }).boundingBox();
    expect(button!.y).toBeGreaterThan(0);
    const hit = await page.evaluate(b => document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.textContent, button!);
    expect(hit).toBe("Book a visit");

    await scroll(at);
    await toggle(page);
    await settled(page, false);
    expect(await shape()).toEqual(before);
  });
}

test("fly-through without motion switches at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/lab?o=page-flythrough");
  await expect(page.locator("[data-outcraft-host] h1")).toBeVisible();
  await toggle(page);
  await page.waitForTimeout(120);
  await expect(page.locator("[data-outcraft-content] h2").first()).toHaveCSS("transform", /matrix3d/);
});

test("a finger passing over its preview in the gallery doesn't turn it into a scroll box; a tap does", async ({ page }) => {
  await page.goto("/originals");
  const host = page.locator("[data-outcraft-host]", { hasText: "Things for a table" });
  await host.evaluate(h => h.addEventListener("click", e => e.preventDefault())); // the card is a link; stay here
  await host.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);
  const traps = () => host.evaluate(h => /auto|scroll/.test(getComputedStyle(h).overflowY));
  const finger = (type: string) => host.evaluate((h, t) => { h.querySelector("[data-outcraft-content] > *")!.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: "touch", isPrimary: true })); }, type);
  expect(await traps()).toBe(false);
  await finger("pointerdown");
  await page.waitForTimeout(400);
  expect(await traps()).toBe(false);
  await host.evaluate(h => h.querySelector("[data-outcraft-content] > *")!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  await expect.poll(traps).toBe(true);
});
