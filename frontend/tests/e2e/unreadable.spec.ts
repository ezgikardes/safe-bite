import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import type { LabelResult } from "../../server/types.js";
import { makePhoto, type PhotoFile } from "./photos.js";

const NO_RESULT_MESSAGE = "Couldn't check this label. Please try another photo.";
const CHECKING_MESSAGE = "Checking the label…";
const TEXT_HEADING = "Text read from the label";
const CHOOSE_ANOTHER = "Choose another photo";
const PHOTO_ALT = "Selected label photo";

const MESSAGES = {
  blurry: {
    title: "We couldn't read this photo clearly",
    advice: "Hold your phone steady, get close and make sure the whole ingredients list is in the photo.",
  },
  cut_off: {
    title: "Part of the ingredients list is missing",
    advice: "Take a photo that shows the whole list, from the first ingredient to the last.",
  },
  no_ingredients: {
    title: "No ingredients list found",
    advice:
      "Take a photo of the ingredients list, often on the back of the pack. Get close so the text is sharp.",
  },
};

// Fake answers. No test reaches the backend.

function answerWith(body: unknown) {
  return (route: Route) => route.fulfill({ status: 200, json: body });
}

function unreadable(reason: keyof typeof MESSAGES): LabelResult {
  return { status: "unreadable", reason };
}

// Returns a function that tells how many requests have arrived.
async function fakeCheckLabel(page: Page, answer: (route: Route, call: number) => unknown): Promise<() => number> {
  let calls = 0;
  await page.route("**/api/check-label", async (route) => {
    calls += 1;
    await answer(route, calls);
  });
  return () => calls;
}

async function openScanPage(page: Page, triggers: string[] = ["tomato"]) {
  await page.addInitScript((saved) => localStorage.setItem("myTriggers", saved), JSON.stringify(triggers));
  await page.goto("/scan");
}

async function choosePhoto(page: Page, photo?: PhotoFile) {
  await page.locator('input[type="file"]').setInputFiles(photo ?? (await makePhoto(page)), { timeout: 5000 });
}

// What the user sees on the page.

function text(page: Page, value: string): Locator {
  return page.getByText(value, { exact: true });
}

function heading(page: Page, name: string): Locator {
  return page.getByRole("heading", { name, exact: true });
}

function resultItems(page: Page): Locator {
  return page.getByRole("main").getByRole("listitem");
}

async function expectNoResult(page: Page) {
  for (const verdictText of ["Found", "Possible", "Not found", "No triggers found"]) {
    await expect(text(page, verdictText)).toHaveCount(0);
  }
  await expect(page.getByText(/\d+ (possible|triggers? found)/)).toHaveCount(0);
  await expect(heading(page, "Watch out")).toHaveCount(0);
  await expect(heading(page, "No match")).toHaveCount(0);
  await expect(resultItems(page)).toHaveCount(0);
  await expect(page.getByText(/may contain traces/i)).toHaveCount(0);
  await expect(text(page, TEXT_HEADING)).toHaveCount(0);
}

async function expectNoReasonMessage(page: Page, ...reasons: (keyof typeof MESSAGES)[]) {
  for (const reason of reasons) {
    await expect(text(page, MESSAGES[reason].title)).toHaveCount(0);
    await expect(text(page, MESSAGES[reason].advice)).toHaveCount(0);
  }
}

async function saveScreenshot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/screenshots/${name}.png`, fullPage: true });
}

const ALL_REASONS = Object.keys(MESSAGES) as (keyof typeof MESSAGES)[];

test.describe("reasons", () => {
  const examples = [
    { reason: "blurry", screenshot: "unreadable-blurry" },
    { reason: "cut_off", screenshot: "unreadable-cut-off" },
    { reason: "no_ingredients", screenshot: "unreadable-no-ingredients" },
  ] as const;

  for (const { reason, screenshot } of examples) {
    test(`F23 shows the title and the advice when the reason is ${reason}`, async ({ page }) => {
      await fakeCheckLabel(page, answerWith(unreadable(reason)));
      await openScanPage(page, ["tomato", "caffeine"]);

      await choosePhoto(page);

      // The status region is what screen readers announce.
      const status = page.getByRole("status");
      await expect(status.getByText(MESSAGES[reason].title, { exact: true })).toBeVisible();
      await expect(status.getByText(MESSAGES[reason].advice, { exact: true })).toBeVisible();
      await expectNoReasonMessage(page, ...ALL_REASONS.filter((other) => other !== reason));
      await expect(text(page, NO_RESULT_MESSAGE)).toHaveCount(0);
      await expect(text(page, CHECKING_MESSAGE)).toHaveCount(0);
      await expectNoResult(page);
      await expect(page.getByRole("img", { name: PHOTO_ALT })).toBeVisible();
      await expect(text(page, CHOOSE_ANOTHER)).toBeVisible();
      await expect(page.locator('input[type="file"]')).toBeEnabled();
      await saveScreenshot(page, screenshot);
    });
  }

  const unknownExamples = [
    { name: "is missing", answer: { status: "unreadable" } },
    { name: "is too_dark", answer: { status: "unreadable", reason: "too_dark" } },
  ];

  for (const { name, answer } of unknownExamples) {
    test(`F24 shows the general message when the reason ${name}`, async ({ page }) => {
      await fakeCheckLabel(page, answerWith(answer));
      await openScanPage(page);

      await choosePhoto(page);

      await expect(text(page, NO_RESULT_MESSAGE)).toBeVisible();
      await expectNoReasonMessage(page, ...ALL_REASONS);
      await expectNoResult(page);
    });
  }
});

test.describe("new photo", () => {
  test("F25 replaces the message with the result of the second photo", async ({ page }) => {
    let release = () => {};
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const calls = await fakeCheckLabel(page, async (route, call) => {
      if (call === 1) return answerWith(unreadable("blurry"))(route);
      await released;
      const second: LabelResult = {
        status: "ok",
        ingredientsText: "Tomatenmark, Zucker",
        ingredients: [{ original: "Tomatenmark", english: "tomato paste" }],
        results: [
          {
            trigger: "tomato",
            verdict: "found",
            matches: [{ original: "Tomatenmark", english: "tomato paste", reason: "Fake match" }],
          },
        ],
        traces: [],
      };
      return answerWith(second)(route);
    });
    await openScanPage(page);
    await choosePhoto(page);
    await expect(text(page, MESSAGES.blurry.title)).toBeVisible();

    await choosePhoto(page, await makePhoto(page, { width: 300, height: 400, name: "second.jpg" }));

    await expect(text(page, CHECKING_MESSAGE)).toBeVisible();
    await expectNoReasonMessage(page, "blurry");
    await expect.poll(calls).toBe(2);

    release();

    const item = resultItems(page).filter({ has: text(page, "tomato") });
    await expect(item.getByText("Found", { exact: true })).toBeVisible();
    await expectNoReasonMessage(page, "blurry");
    await expect(text(page, CHECKING_MESSAGE)).toHaveCount(0);
  });
});

test.describe("layout", () => {
  test("F26 keeps the message and the button inside the card on a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await fakeCheckLabel(page, answerWith(unreadable("no_ingredients")));
    await openScanPage(page);

    await choosePhoto(page);

    const title = text(page, MESSAGES.no_ingredients.title);
    const advice = text(page, MESSAGES.no_ingredients.advice);
    const button = text(page, CHOOSE_ANOTHER);
    for (const part of [title, advice, button]) await expect(part).toBeVisible();

    const widths = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      page: document.documentElement.clientWidth,
    }));
    expect(widths.content).toBeLessThanOrEqual(widths.page);
    expect(widths.page).toBeLessThanOrEqual(320);

    // The innermost element that holds the photo, the message and the button: the card or a part of it.
    const card = page
      .getByRole("main")
      .locator("*")
      .filter({ has: page.getByRole("img", { name: PHOTO_ALT }) })
      .filter({ has: title })
      .filter({ has: advice })
      .filter({ has: button })
      .last();
    const cardBox = (await card.boundingBox())!;
    expect(cardBox.x).toBeGreaterThanOrEqual(0);
    expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(320);

    for (const part of [title, advice, button]) {
      // The element and its text: an element can be narrow while its text sticks out of it.
      const boxes = await part.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return [element.getBoundingClientRect(), range.getBoundingClientRect()].map((box) => ({
          left: box.left,
          right: box.right,
          top: box.top + window.scrollY,
          bottom: box.bottom + window.scrollY,
        }));
      });
      const cardTop = cardBox.y + (await page.evaluate(() => window.scrollY));
      const content = await part.textContent();
      for (const box of boxes) {
        // One pixel of tolerance for rounding.
        expect(box.left, `left edge of ${content}`).toBeGreaterThanOrEqual(cardBox.x - 1);
        expect(box.right, `right edge of ${content}`).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
        expect(box.top, `top of ${content}`).toBeGreaterThanOrEqual(cardTop - 1);
        expect(box.bottom, `bottom of ${content}`).toBeLessThanOrEqual(cardTop + cardBox.height + 1);
      }
    }
  });
});
