import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/trees", "/trees/RR-S4MP03", "/verify", "/programs", "/programs/puttalam-lagoon", "/how-it-works", "/privacy", "/login", "/signup", "/plant", "/nowhere"];

for (const scheme of ["light", "dark"] as const) {
  for (const path of PAGES) {
    test(`${path} is accessible in ${scheme}, fits a phone and logs no errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && errors.push(m.text()));
      await page.route("https://tile.openstreetmap.org/**", (r) => r.fulfill({ status: 204 }));
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      // Pins of neighbouring places overlap on a map of the whole country. The table below it has the same links
      // (WCAG 2.5.8, equivalent control), so only an overlap of pins is let through, not a small pin.
      const found = violations.flatMap((v) => v.nodes.filter((n) => !(v.id === "target-size" && path === "/trees" && n.html.includes("map-target"))).map((n) => `${v.id}: ${n.target}`));
      expect(found).toEqual([]);
      for (const box of await page.locator(".map-target").evaluateAll((pins) => pins.map((p) => p.getBoundingClientRect().toJSON()))) expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
      await page.setViewportSize({ width: 360, height: 740 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }
}

test("says that the data is invented, and keeps accounts closed", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByText("These plantings are invented")).toBeVisible();
  await page.goto("/signup");
  await expect(page.getByText("Accounts are switched off")).toBeVisible();
  const res = await request.post("/api/auth/signup", { data: {}, headers: { origin: "http://localhost:3200" } });
  expect(res.status()).toBe(503);
});

test("finds a tree by its code and explains a wrong one", async ({ page }) => {
  await page.goto("/verify");
  const code = page.getByLabel("Tree code");
  await code.fill("banana");
  await page.getByRole("button", { name: "Find this tree" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Codes look like" })).toBeVisible();
  await expect(code).toBeFocused();
  await code.fill("rr s4mp03");
  await page.getByRole("button", { name: "Find this tree" }).click();
  await expect(page).toHaveURL(/\/trees\/RR-S4MP03$/);
  await expect(page.getByText("Sample records have no certificate")).toBeVisible();
});

test("filters the list", async ({ page }) => {
  await page.goto("/trees");
  await page.getByLabel("Species").selectOption("neem");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
});

test("remembers the chosen theme and works from the phone menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Switch between light and dark" }).click();
  await page.getByRole("link", { name: "Programmes", exact: true }).click();
  await expect(page).toHaveURL(/programs/);
  await expect(page.getByRole("link", { name: "Programmes", exact: true })).toBeHidden();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("sends the security headers", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});
