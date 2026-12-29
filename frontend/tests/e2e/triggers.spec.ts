import { expect, test, type Locator, type Page } from "@playwright/test";
import type { LabelRequest, LabelResult } from "../../server/types.js";
import { makePhoto } from "./photos.js";

const CARD_TITLE = "Add your triggers first";
const CARD_TEXT = "We compare the label with the ingredients you want to avoid.";
const CARD_LINK = "Go to My Triggers";
const DESCRIPTION = "Choose a photo of the ingredients list to check it against your triggers.";
const TIP = "Tip: get close to the label and make sure the whole list is visible.";

const EMPTY_MESSAGE = "Please enter a trigger ingredient.";
const NO_LETTER_MESSAGE = "A trigger needs at least one letter or number.";
const TOO_LONG_MESSAGE = "Keep it to 50 characters or fewer.";
const DUPLICATE_MESSAGE = "You've already added this trigger.";
const LIMIT_MESSAGE = "You can have up to 30 triggers. Remove one to add another.";
const MESSAGES = [EMPTY_MESSAGE, NO_LETTER_MESSAGE, TOO_LONG_MESSAGE, DUPLICATE_MESSAGE, LIMIT_MESSAGE];

// Fake answer. No test reaches the backend.
const NOT_FOUND_ANSWER: LabelResult = {
  status: "ok",
  ingredientsText: "Weizenmehl, Zucker",
  ingredients: [{ original: "Zucker", english: "sugar" }],
  results: [{ trigger: "tomato", verdict: "not_found", matches: [] }],
  traces: [],
};

// Returns the bodies of the requests, in the order they arrived.
async function fakeCheckLabel(page: Page): Promise<LabelRequest[]> {
  const requests: LabelRequest[] = [];
  await page.route("**/api/check-label", async (route) => {
    requests.push(route.request().postDataJSON() as LabelRequest);
    await route.fulfill({ json: NOT_FOUND_ANSWER });
  });
  return requests;
}

// The script runs again on every page load, so it must not overwrite what the page has saved since.
async function saveTriggersBeforeFirstLoad(page: Page, triggers: string[]) {
  await page.addInitScript((saved) => {
    if (localStorage.getItem("myTriggers") === null) localStorage.setItem("myTriggers", saved);
  }, JSON.stringify(triggers));
}

async function openTriggersPage(page: Page, triggers: string[] = []) {
  await saveTriggersBeforeFirstLoad(page, triggers);
  await page.goto("/my-triggers");
  await expect(triggerField(page)).toBeVisible();
}

function savedTriggers(page: Page): Promise<unknown> {
  return page.evaluate(() => JSON.parse(localStorage.getItem("myTriggers") ?? "null") as unknown);
}

// What the user sees on the page.

function text(page: Page, value: string): Locator {
  return page.getByText(value, { exact: true });
}

function triggerField(page: Page): Locator {
  return page.getByRole("main").getByRole("textbox");
}

function addButton(page: Page): Locator {
  return page.getByRole("button", { name: "Add trigger", exact: true });
}

function cardLink(page: Page): Locator {
  return page.getByRole("link", { name: CARD_LINK, exact: true });
}

function menuLink(page: Page, name: string): Locator {
  return page.getByRole("navigation").getByRole("link", { name, exact: true });
}

// The element that shows the text of a saved trigger, leaving out a hidden name inside its button.
// The text must not contain a double quote.
function triggerText(page: Page, trigger: string): Locator {
  return page.getByRole("main").locator(`xpath=.//*[not(ancestor-or-self::button) and text()[normalize-space()="${trigger}"]]`);
}

// The box of a saved trigger: the closest element around its text that also has a button.
function triggerBox(page: Page, trigger: string): Locator {
  return triggerText(page, trigger).locator("xpath=ancestor-or-self::*[descendant::button][1]");
}

// The remove button has no agreed name, so it is found by being in the same box as the text.
function removeButton(page: Page, trigger: string): Locator {
  return triggerBox(page, trigger).getByRole("button");
}

// One remove button for each saved trigger, next to the "Add trigger" button.
async function expectTriggerCount(page: Page, count: number) {
  await expect(page.getByRole("main").getByRole("button")).toHaveCount(count + 1);
}

async function addTrigger(page: Page, value: string) {
  await triggerField(page).fill(value);
  await addButton(page).click();
}

async function expectNoMessage(page: Page) {
  for (const message of MESSAGES) await expect(text(page, message)).toHaveCount(0);
}

async function expectTriggersAskedFor(page: Page) {
  await expect(text(page, CARD_TITLE)).toBeVisible();
  await expect(cardLink(page)).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  await expect(text(page, "Choose photo")).toHaveCount(0);
  await expect(text(page, DESCRIPTION)).toHaveCount(0);
  await expect(text(page, TIP)).toHaveCount(0);
}

async function saveScreenshot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/screenshots/${name}.png`, fullPage: true });
}

test.describe("scan without triggers", () => {
  test("F36 asks for triggers instead of a photo", async ({ page }) => {
    const requests = await fakeCheckLabel(page);

    await page.goto("/scan");

    await expect(page.getByRole("heading", { name: "Check a label", exact: true })).toBeVisible();
    await expectTriggersAskedFor(page);
    await expect(text(page, CARD_TEXT)).toBeVisible();
    await expect(cardLink(page)).toHaveAttribute("href", "/my-triggers");
    expect(requests).toHaveLength(0);
    await saveScreenshot(page, "triggers-scan-none");
  });

  test("F37 lets the user add a trigger, come back and check a photo", async ({ page }) => {
    const requests = await fakeCheckLabel(page);
    await page.goto("/scan");

    await expect(cardLink(page)).toBeVisible();
    await cardLink(page).click();
    await expect(page).toHaveURL(/\/my-triggers$/);
    await addTrigger(page, "tomato");
    await expect(triggerText(page, "tomato")).toBeVisible();
    await expect(triggerField(page)).toHaveValue("");
    await menuLink(page, "Scan").click();

    await expect(text(page, "Choose photo")).toBeVisible();
    await expect(text(page, CARD_TITLE)).toHaveCount(0);
    await expect(cardLink(page)).toHaveCount(0);
    expect(requests).toHaveLength(0);

    await page.locator('input[type="file"]').setInputFiles(await makePhoto(page), { timeout: 5000 });

    await expect(text(page, "No triggers found")).toBeVisible();
    const item = page.getByRole("main").getByRole("listitem").filter({ has: text(page, "tomato") });
    await expect(item.getByText("Not found", { exact: true })).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(requests[0].triggers).toEqual(["tomato"]);
  });

  test("F38 asks for triggers again after the last one is removed", async ({ page }) => {
    const requests = await fakeCheckLabel(page);
    await openTriggersPage(page, ["tomato"]);

    await removeButton(page, "tomato").click();
    await expect(triggerText(page, "tomato")).toHaveCount(0);
    await menuLink(page, "Scan").click();

    await expectTriggersAskedFor(page);
    expect(requests).toHaveLength(0);
  });
});

test.describe("adding a trigger", () => {
  const rejected = [
    { name: "an empty text", typed: "", message: EMPTY_MESSAGE },
    { name: "only spaces", typed: "   ", message: EMPTY_MESSAGE },
    { name: "no letter or number", typed: "!!!", message: NO_LETTER_MESSAGE },
    { name: "51 letters", typed: "a".repeat(51), message: TOO_LONG_MESSAGE },
    { name: "a saved trigger in other letter case with spaces", typed: " Tomato ", message: DUPLICATE_MESSAGE },
  ];

  for (const { name, typed, message } of rejected) {
    test(`F39 rejects ${name} and keeps the typed text`, async ({ page }) => {
      await openTriggersPage(page, ["tomato"]);

      await addTrigger(page, typed);

      await expect(text(page, message)).toBeVisible();
      await expect(triggerField(page)).toHaveValue(typed);
      await expect(triggerText(page, "tomato")).toBeVisible();
      await expectTriggerCount(page, 1);
      expect(await savedTriggers(page)).toEqual(["tomato"]);
    });
  }

  test("F40 rejects the 31st trigger and accepts it after one is removed", async ({ page }) => {
    const thirty = Array.from({ length: 30 }, (_, index) => `trigger ${index + 1}`);
    await openTriggersPage(page, thirty);

    await addTrigger(page, "tomato");

    await expect(text(page, LIMIT_MESSAGE)).toBeVisible();
    await expect(triggerField(page)).toHaveValue("tomato");
    await expect(triggerText(page, "tomato")).toHaveCount(0);
    await expectTriggerCount(page, 30);
    expect(await savedTriggers(page)).toEqual(thirty);

    await removeButton(page, "trigger 1").click();
    await expectTriggerCount(page, 29);
    await addTrigger(page, "tomato");

    await expect(triggerText(page, "tomato")).toBeVisible();
    await expect(triggerField(page)).toHaveValue("");
    await expectNoMessage(page);
    await expectTriggerCount(page, 30);
    expect(await savedTriggers(page)).toEqual([...thirty.slice(1), "tomato"]);
  });

  const accepted = [
    { name: "50 letters", typed: "a".repeat(50), saved: "a".repeat(50) },
    { name: "50 letters with spaces on both sides", typed: `  ${"b".repeat(50)}  `, saved: "b".repeat(50) },
    { name: "a word with capital and German letters between spaces", typed: " Süßmolke ", saved: "Süßmolke" },
  ];

  for (const { name, typed, saved } of accepted) {
    test(`F41 accepts ${name} and saves it without the outer spaces`, async ({ page }) => {
      await openTriggersPage(page);

      await addTrigger(page, typed);

      await expect(triggerText(page, saved)).toBeVisible();
      await expect(triggerField(page)).toHaveValue("");
      await expectNoMessage(page);
      await expectTriggerCount(page, 1);
      await expect.poll(() => savedTriggers(page)).toEqual([saved]);
    });
  }
});

test.describe("layout", () => {
  const SCREEN_WIDTH = 320;
  test.use({ viewport: { width: SCREEN_WIDTH, height: 700 } });

  const LONG_WORD = "a".repeat(50);

  // With isMobile the window grows with a page that is too wide, so the width is compared with the screen.
  async function expectNoSidewaysScroll(page: Page) {
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, "width of the page").toBeLessThanOrEqual(SCREEN_WIDTH);
  }

  async function expectInsideScreen(part: Locator, name: string) {
    await expect(part).toBeVisible();
    const box = (await part.boundingBox())!;
    expect(box.x, `left edge of ${name}`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `right edge of ${name}`).toBeLessThanOrEqual(SCREEN_WIDTH);
  }

  async function expectFormInsideScreen(page: Page) {
    await expectNoSidewaysScroll(page);
    await expectInsideScreen(triggerField(page), "the text field");
    await expectInsideScreen(addButton(page), "Add trigger");
  }

  test("F42 fits a 320 pixel screen with an empty list", async ({ page }) => {
    await openTriggersPage(page);

    await expect(text(page, "No triggers added yet")).toBeVisible();
    await expectFormInsideScreen(page);
  });

  test("F42 wraps a 50 letter word inside its own box on a 320 pixel screen", async ({ page }) => {
    await openTriggersPage(page, [LONG_WORD]);

    await expectFormInsideScreen(page);
    await expectInsideScreen(triggerText(page, LONG_WORD), "the trigger");
    await expectInsideScreen(triggerBox(page, LONG_WORD), "the box of the trigger");
    await expectInsideScreen(removeButton(page, LONG_WORD), "the remove button");

    // The letters themselves: an element can be narrow while its text sticks out of it.
    const box = (await triggerBox(page, LONG_WORD).boundingBox())!;
    const letters = await triggerText(page, LONG_WORD).evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents([...element.childNodes].find((node) => node.textContent!.trim() !== "")!);
      const { left, right, top, bottom } = range.getBoundingClientRect();
      return { left, right, top: top + window.scrollY, bottom: bottom + window.scrollY };
    });
    const boxTop = box.y + (await page.evaluate(() => window.scrollY));
    // One pixel of tolerance for rounding.
    expect(letters.left).toBeGreaterThanOrEqual(box.x - 1);
    expect(letters.right).toBeLessThanOrEqual(box.x + box.width + 1);
    expect(letters.top).toBeGreaterThanOrEqual(boxTop - 1);
    expect(letters.bottom).toBeLessThanOrEqual(boxTop + box.height + 1);

    await saveScreenshot(page, "triggers-narrow-long-word");
  });

  test("F42 fits a 320 pixel screen while the error for 51 letters is shown", async ({ page }) => {
    await openTriggersPage(page);

    await addTrigger(page, "a".repeat(51));

    await expectInsideScreen(text(page, TOO_LONG_MESSAGE), "the error message");
    await expectFormInsideScreen(page);
  });
});
