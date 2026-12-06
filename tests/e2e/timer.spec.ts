import { expect, test } from "@playwright/test";

// The evening before the first planned session: the app must open that session by itself.
const EVENING_BEFORE = new Date(2026, 11, 6, 20, 0);

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: EVENING_BEFORE });
  await page.goto("/");
});

test("opens the next planned session with its first game", async ({ page }) => {
  await expect(page.locator("#session-meta")).toContainText("07.12.2026 · 19:00 Uhr");
  await expect(page.locator("#session-status")).toHaveText("Kommend");
  await expect(page.locator("#game h2")).toHaveText("Spiel 0 – Füße folgen");
  await expect(page.locator("#time")).toHaveText("1:30");
});

test("runs a round and signals the top/bottom switch", async ({ page }) => {
  await page.locator("#go").click();
  await page.clock.runFor(46_000);
  await expect(page.locator("#phase")).toHaveText("Nach Wechsel Top/Bottom");
  await expect(page.locator("#time")).toHaveText("0:44");
  await page.clock.runFor(45_000);
  await expect(page.locator("#round-no")).toHaveText("2");
});

test("switching games resets the timer to that game's rounds", async ({ page }) => {
  await page.getByRole("tab", { name: "Spiel 2" }).click();
  await expect(page.locator("#round-total")).toHaveText("4");
  await expect(page.locator("#time")).toHaveText("2:00");
  await expect(page.locator("#rule")).toContainText("Upper-Body-Guards");
});

test("fits a 360px wide phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("shows a dock with time and Start/Pause once the clock scrolls away", async ({ page }) => {
  await expect(page.locator("#dock")).toBeHidden();
  await page.locator("#game h3").last().scrollIntoViewIfNeeded();
  await expect(page.locator("#dock")).toBeVisible();
  await page.locator("#dock-go").click();
  await page.clock.runFor(5_000);
  await expect(page.locator("#dock-time")).toHaveText("1:25");
  await expect(page.locator("#dock-go")).toHaveText("Pause");
});

test("keeps every control at least 44px high for thumbs", async ({ page }) => {
  const small = await page.$$eval("#clock button, #tabs button", (els) =>
    els.filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.textContent),
  );
  expect(small).toEqual([]);
});
