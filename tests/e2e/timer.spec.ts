import { devices, expect, test, type Page } from "@playwright/test";

// The evening before the first planned session: the app must open that session by itself.
const EVENING_BEFORE = new Date(2026, 11, 6, 20, 0);

/** Default count-in after tapping Start (DEFAULT_PREP_SEC). */
const PREP = 10_000;

/** Details are folded by default; tests that edit times or jump rounds unfold them first. */
async function openDetails(page: Page) {
  const details = page.locator("#game .details");
  if ((await details.getAttribute("open")) === null) await page.locator("#game .details > summary").click();
}

async function open(page: Page, at = EVENING_BEFORE) {
  await page.clock.install({ time: at });
  await page.goto("/");
}

test("opens the next planned session with a wall-clock plan", async ({ page }) => {
  await open(page);
  await expect(page.locator("#session-when")).toHaveText("Mo., 07.12. 19:00 · No-Gi");
  await expect(page.locator("#session-status")).toHaveText("Kommend");
  await expect(page.locator("#game h2")).toHaveText("Füße folgen");
  await expect(page.locator("#time")).toHaveText("1:30");
  await expect(page.locator("#plan .slot-time")).toHaveText(["19:00", "19:06", "19:14", "19:26", "19:38", "19:50", "19:57"]);
});

test("says Heute on the day of the session", async ({ page }) => {
  await open(page, new Date(2026, 11, 7, 11, 0));
  await expect(page.locator("#session-status")).toHaveText("Heute");
});

test("flashes the top/bottom switch and then shows it as done", async ({ page }) => {
  await open(page);
  await page.locator("#go").click();
  await page.clock.runFor(PREP + 46_000);
  await expect(page.locator("#clock")).toHaveClass(/flash/);
  await expect(page.locator("#phase")).toHaveText("Wechsel Top / Bottom");
  await expect(page.locator("#time")).toHaveText("0:44");
  await page.clock.runFor(4_000);
  await expect(page.locator("#clock")).not.toHaveClass(/flash/);
  await expect(page.locator("#phase")).toHaveText("Top / Bottom getauscht");
});

test("stops between rounds and shows the guiding question", async ({ page }) => {
  await open(page);
  await page.locator("#go").click();
  await page.clock.runFor(PREP + 91_000);
  await expect(page.locator("#phase")).toHaveText("Runde 2 bereit");
  await expect(page.locator("#glance-label")).toHaveText("Runde 2");
  await expect(page.locator("#glance-list")).toHaveText("B darf Füße wegschieben");
  await expect(page.locator("#glance-sub")).toHaveText("Frage: Wo war dein Knie, kurz bevor er durchkam?");
  await expect(page.locator("#go")).toHaveText("Runde 2 starten");
  await expect(page.locator("#time")).toHaveText("1:30");
});

test("after the last round offers the next game in one tap", async ({ page }) => {
  await open(page);
  for (let i = 0; i < 3; i++) {
    await page.locator("#go").click();
    await page.clock.runFor(PREP + 91_000);
  }
  await expect(page.locator("#phase")).toHaveText("Spiel beendet");
  await expect(page.locator("#go")).toHaveText("Weiter: Kopf & Ellbogen");
  await expect(page.locator("#plan .slot").first()).toHaveClass(/done/);
  await page.locator("#go").click();
  await expect(page.locator("#game h2")).toHaveText("Kopf & Ellbogen");
  await expect(page.locator("#phase")).toHaveText("Bereit");
});

test("rests run on their own between rolling rounds", async ({ page }) => {
  await open(page);
  await page.locator("#plan [data-game='6']").click();
  await page.locator("#go").click();
  await page.clock.runFor(PREP + 300_500);
  await expect(page.locator("#clock")).toHaveAttribute("data-phase", "rest");
  await expect(page.locator("#phase")).toHaveText("Erholung");
  await page.clock.runFor(60_000);
  await expect(page.locator("#clock")).toHaveAttribute("data-phase", "work");
  await expect(page.locator("#round-label")).toHaveText("Runde 2 von 5");
});

test("space toggles the timer exactly once, also with the button focused", async ({ page }) => {
  await open(page);
  await page.locator("#go").focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#go")).toHaveText("Anhalten");
  await page.locator("#go").blur();
  await page.keyboard.press("Space");
  await expect(page.locator("#go")).toHaveText("Weiter");
});

test("shows a dock with time and the main action once the clock scrolls away", async ({ page }) => {
  await open(page);
  await expect(page.locator("#dock")).toBeHidden();
  await openDetails(page);
  await page.locator("#game .sec").last().scrollIntoViewIfNeeded();
  await expect(page.locator("#dock")).toBeVisible();
  await page.locator("#dock-go").click();
  await page.clock.runFor(PREP + 5_000);
  await expect(page.locator("#dock-time")).toHaveText("1:25");
  await expect(page.locator("#dock-go")).toHaveText("Anhalten");
});

test("fits a 360px wide phone and keeps controls thumb-sized", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const small = await page.$$eval("#clock button, #plan button, .bar button", (els) =>
    els.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.id || e.textContent),
  );
  expect(small).toEqual([]);
});

test.describe("landscape", () => {
  const { viewport, isMobile, hasTouch, deviceScaleFactor } = devices["iPhone 13 landscape"]!;
  test.use({ viewport, isMobile, hasTouch, deviceScaleFactor });
  test("clock and its controls fit on one screen", async ({ page }) => {
    await open(page);
    const bottom = await page.locator(".ctl-row").evaluate((el) => el.getBoundingClientRect().bottom);
    expect(bottom).toBeLessThanOrEqual(page.viewportSize()!.height);
  });
});

test("round length can be adjusted on the phone and survives a reload", async ({ page }) => {
  await open(page);
  await page.locator("#plus").click();
  await page.locator("#plus").click();
  await expect(page.locator("#time")).toHaveText("2:00");
  await expect(page.locator("#adjust-label")).toContainText("statt 1:30");

  await openDetails(page);
  await page.locator("#edit-times").click();
  await page.locator("[data-step='durationSec'][data-round-edit='1'][data-delta='-15']").click();
  await expect(page.locator(".step-input[data-field='durationSec'][data-round-edit='1']")).toHaveValue("1:15");
  await expect(page.locator("#round-list .changed")).toHaveCount(2);

  await page.reload();
  await expect(page.locator("#time")).toHaveText("2:00");

  // The switch keeps its place in the middle of the longer round.
  await page.locator("#go").click();
  await page.clock.runFor(PREP + 61_000);
  await expect(page.locator("#phase")).toHaveText("Wechsel Top / Bottom");

  await page.locator("#go").click();
  await page.locator("#reset").click();
  await openDetails(page);
  await page.locator("#edit-times").click();
  await page.locator("#reset-times").click();
  await expect(page.locator("#time")).toHaveText("1:30");
  await expect(page.locator("#round-list .changed")).toHaveCount(0);
});

test("a running round keeps its length when adjusted", async ({ page }) => {
  await open(page);
  await page.locator("#go").click();
  await expect(page.locator("#adjust")).toBeHidden();
  await openDetails(page);
  await page.locator("#edit-times").click();
  await page.locator("[data-step='durationSec'][data-round-edit='0'][data-delta='15']").click();
  await expect(page.locator("#toast")).toBeVisible();
  await expect(page.locator(".step-input[data-field='durationSec'][data-round-edit='0']")).toHaveValue("1:30");
});

test("counts in before a round and the count-in is adjustable per round", async ({ page }) => {
  await open(page);
  await expect(page.locator("#adjust-label")).toContainText("10 s Vorlauf");
  await page.locator("#go").click();
  await page.clock.runFor(3_000);
  await expect(page.locator("#clock")).toHaveAttribute("data-phase", "prep");
  await expect(page.locator("#phase")).toHaveText("Fertig machen");
  await expect(page.locator("#time")).toHaveText("0:07");
  await page.clock.runFor(7_000);
  await expect(page.locator("#clock")).toHaveAttribute("data-phase", "work");
  await expect(page.locator("#time")).toHaveText("1:30");

  await page.locator("#go").click();
  await page.locator("#reset").click();
  await openDetails(page);
  await page.locator("#edit-times").click();
  const prep = page.locator(".step-input[data-field='prepSec'][data-round-edit='0']");
  await prep.fill("0");
  await prep.press("Enter");
  await expect(page.locator("#adjust-label")).toContainText("ohne Vorlauf");
  await page.locator("#go").click();
  await expect(page.locator("#clock")).toHaveAttribute("data-phase", "work");
});

test("a round length can be typed directly, e.g. four minutes", async ({ page }) => {
  await open(page);
  await openDetails(page);
  await page.locator("#edit-times").click();
  const input = page.locator(".step-input[data-field='durationSec'][data-round-edit='0']");
  await input.fill("4");
  await input.press("Enter");
  await expect(page.locator("#time")).toHaveText("4:00");
  await expect(input).toHaveValue("4:00");
  await input.fill("quatsch");
  await input.press("Enter");
  await expect(page.locator("#toast")).toContainText("nicht erkannt");
  await expect(page.locator("#time")).toHaveText("4:00");
});

test("looking at another game during a round never resets the clock", async ({ page }) => {
  await open(page);
  await page.locator("#go").click();
  await page.clock.runFor(PREP + 20_000);
  await expect(page.locator("#time")).toHaveText("1:10");

  await page.locator("#plan [data-game='2']").click();
  await expect(page.locator("#game h2")).toHaveText("Drei Ziele");
  await expect(page.locator(".peek-bar")).toContainText("Füße folgen");
  // Fake time also flows while the test clicks, so only check that the clock kept counting down.
  await page.clock.runFor(5_000);
  await expect(page.locator("#time")).toHaveText(/^(1:0\d|0:\d\d)$/);
  await expect(page.locator("#go")).toHaveText("Anhalten");

  // Rounds of the previewed game are readable but do not jump the clock.
  await page.locator("#round-list [data-round='2']").click();
  await expect(page.locator("#round-label")).toHaveText("Runde 1 von 3");

  await page.locator("#peek-back").click();
  await expect(page.locator("#game h2")).toHaveText("Füße folgen");
  await expect(page.locator("#time")).toHaveText(/^(1:0\d|0:\d\d)$/);
});

test("tapping a round while the clock runs keeps the round going", async ({ page }) => {
  await open(page);
  await page.locator("#go").click();
  await page.clock.runFor(PREP + 10_000);
  await openDetails(page);
  await page.locator("#round-list [data-round='2']").click();
  await expect(page.locator("#toast")).toContainText("Runde läuft weiter");
  await expect(page.locator("#round-label")).toHaveText("Runde 1 von 3");
  await expect(page.locator("#time")).not.toHaveText("1:30");
  await expect(page.locator("#next")).toBeDisabled();
});

test("loading a previewed game needs a second tap while a round is in progress", async ({ page }) => {
  await open(page);
  await page.locator("#go").click();
  await page.clock.runFor(PREP + 5_000);
  await page.locator("#plan [data-game='1']").click();
  await page.locator("#peek-load").click();
  await expect(page.locator("#peek-load")).toContainText("Wirklich laden");
  await expect(page.locator("#time")).not.toHaveText("1:30");
  await expect(page.locator("#go")).toHaveText("Anhalten");
  await page.locator("#peek-load").click();
  await expect(page.locator("#game h2")).toHaveText("Kopf & Ellbogen");
  await expect(page.locator("#phase")).toHaveText("Bereit");
});

test("floor view: briefing before the game, toggle between now and next while running", async ({ page }) => {
  await open(page);
  await expect(page.locator("#glance-label")).toHaveText("Ansage · Füße folgen");
  await expect(page.locator("#glance-list li")).toHaveCount(4);
  await page.locator("#go").click();
  await page.clock.runFor(PREP + 5_000);
  await expect(page.locator("#glance-list")).toHaveText("B nur gehen");
  await page.locator("#glance-body").click();
  await expect(page.locator("#mode-next")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#glance-label")).toHaveText("Danach Runde 2");
  await page.reload();
  await expect(page.locator("#mode-next")).toHaveAttribute("aria-pressed", "true");
});

test("details stay folded until asked for", async ({ page }) => {
  await open(page);
  await expect(page.locator("#game .details")).not.toHaveAttribute("open", "");
  await expect(page.locator("#game .safety")).toBeHidden();
  await page.locator("#game .details > summary").click();
  await expect(page.locator("#game .safety")).toBeVisible();
});

test("glance text is large enough to read from standing height", async ({ page }) => {
  await open(page);
  const size = await page.locator("#glance-list li").first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(24);
});
