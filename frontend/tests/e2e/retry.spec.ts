import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import type { LabelRequest, LabelResult, Verdict } from "../../server/types.js";
import { makePhoto, type PhotoFile } from "./photos.js";

const RETRY_MESSAGE = "Couldn't check right now, please try again";
const NO_RESULT_MESSAGE = "Couldn't check this label. Please try another photo.";
const CHECKING_MESSAGE = "Checking the label…";
const WAIT_MESSAGE = "This usually takes a few seconds.";
const SLOW_MESSAGE = "Still working. A slow connection can take longer.";
const TEXT_HEADING = "Text read from the label";
const CHOOSE_ANOTHER = "Choose another photo";
const PHOTO_ALT = "Selected label photo";

// Fake answers. No test reaches the backend.

function okAnswer(verdict: Verdict = "found"): LabelResult {
  const matches = [{ original: "Tomatenmark", english: "tomato paste", reason: "Fake match" }];
  return {
    status: "ok",
    ingredientsText: "Tomatenmark, Zucker",
    ingredients: [{ original: "Tomatenmark", english: "tomato paste" }],
    results: [{ trigger: "tomato", verdict, matches }],
    traces: [],
  };
}

function answerWith(body: unknown, status = 200) {
  return (route: Route) => route.fulfill({ status, json: body });
}

const answerFound = answerWith(okAnswer());
const answer502 = answerWith({ error: { code: "label_check_failed", message: RETRY_MESSAGE } }, 502);

// An answer that is not sent before release() is called.
function held(answer: (route: Route) => Promise<void>) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    release: () => release(),
    answer: async (route: Route) => {
      await released;
      await answer(route);
    },
  };
}

// Returns the bodies of the requests, in the order they arrived.
async function fakeCheckLabel(page: Page, answer: (route: Route, call: number) => unknown): Promise<LabelRequest[]> {
  const requests: LabelRequest[] = [];
  await page.route("**/api/check-label", async (route) => {
    requests.push(route.request().postDataJSON() as LabelRequest);
    await answer(route, requests.length);
  });
  return requests;
}

async function openScanPage(page: Page) {
  await page.addInitScript((saved) => localStorage.setItem("myTriggers", saved), JSON.stringify(["tomato"]));
  await page.goto("/scan");
}

// The time of the page stands still and only moves with page.clock.runFor, so a time limit is exact.
async function openScanPageWithStoppedClock(page: Page) {
  await page.clock.install({ time: new Date("2027-01-01T10:00:00Z") });
  await openScanPage(page);
  await page.clock.pauseAt(new Date("2027-01-01T11:00:00Z"));
}

async function choosePhoto(page: Page, photo?: PhotoFile) {
  await page.locator('input[type="file"]').setInputFiles(photo ?? (await makePhoto(page)), { timeout: 5000 });
}

// What the user sees on the page.

function text(page: Page, value: string): Locator {
  return page.getByText(value, { exact: true });
}

function tryAgain(page: Page): Locator {
  return page.getByRole("button", { name: "Try again", exact: true });
}

function photoOnScreen(page: Page): Locator {
  return page.getByRole("img", { name: PHOTO_ALT });
}

function resultItems(page: Page): Locator {
  return page.getByRole("main").getByRole("listitem");
}

async function expectTomatoFound(page: Page) {
  const item = resultItems(page).filter({ has: text(page, "tomato") });
  await expect(item.getByText("Found", { exact: true })).toBeVisible();
}

async function expectNoResult(page: Page) {
  for (const verdictText of ["Found", "Possible", "Not found", "No triggers found"]) {
    await expect(text(page, verdictText)).toHaveCount(0);
  }
  await expect(page.getByText(/\d+ (possible|triggers? found)/)).toHaveCount(0);
  for (const name of ["Watch out", "No match", TEXT_HEADING]) {
    await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0);
  }
  await expect(resultItems(page)).toHaveCount(0);
  await expect(page.getByText(/may contain traces/i)).toHaveCount(0);
}

// The screen after a failure that is worth another attempt.
async function expectRetryScreen(page: Page) {
  // The status region is what screen readers announce.
  await expect(page.getByRole("status").getByText(RETRY_MESSAGE, { exact: true })).toBeVisible();
  await expect(tryAgain(page)).toBeVisible();
  await expect(text(page, CHOOSE_ANOTHER)).toBeVisible();
  await expect(page.locator('input[type="file"]')).toBeEnabled();
  await expect(photoOnScreen(page)).toBeVisible();
  await expect(text(page, CHECKING_MESSAGE)).toHaveCount(0);
  await expect(text(page, NO_RESULT_MESSAGE)).toHaveCount(0);
  await expectNoResult(page);
}

async function saveScreenshot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/screenshots/${name}.png`, fullPage: true });
}

test.describe("messages", () => {
  const retryExamples: { name: string; answer: (route: Route) => Promise<void>; screenshot?: string }[] = [
    { name: "the backend answers 502", answer: answer502, screenshot: "retry-failed" },
    { name: "the backend answers 504", answer: (route) => route.fulfill({ status: 504, body: "Gateway Timeout" }) },
    { name: "there is no connection", answer: (route) => route.abort("failed") },
    {
      name: "a sign-in page answers 200 with HTML",
      answer: (route) =>
        route.fulfill({
          status: 200,
          contentType: "text/html",
          body: "<!doctype html><title>Market Wi-Fi</title><h1>Sign in to continue</h1>",
        }),
    },
  ];

  for (const { name, answer, screenshot } of retryExamples) {
    test(`F27 offers to try again and sends nothing by itself when ${name}`, async ({ page }) => {
      const requests = await fakeCheckLabel(page, answer);
      await openScanPageWithStoppedClock(page);

      await choosePhoto(page);

      await expectRetryScreen(page);
      if (screenshot) await saveScreenshot(page, screenshot);

      // Long enough for any delayed second attempt.
      await page.clock.runFor(120_000);

      await expectRetryScreen(page);
      expect(requests).toHaveLength(1);
    });
  }

  const finalExamples: { name: string; answer: (route: Route) => Promise<void>; file?: PhotoFile }[] = [
    {
      name: "the backend answers 400",
      answer: answerWith(
        { error: { code: "invalid_request", message: "Send a JPEG photo and 1 to 30 triggers" } },
        400,
      ),
    },
    {
      name: "the backend answers 413",
      answer: (route) => route.fulfill({ status: 413, body: "Request Entity Too Large" }),
    },
    { name: "the reason is not known", answer: answerWith({ status: "unreadable", reason: "too_dark" }) },
    {
      name: "the file is not a photo",
      answer: answerFound,
      file: { name: "label.jpg", mimeType: "image/jpeg", buffer: Buffer.from("Weizenmehl, Tomatenmark, Zucker") },
    },
  ];

  for (const { name, answer, file } of finalExamples) {
    test(`F28 asks for another photo and does not offer to try again when ${name}`, async ({ page }) => {
      await fakeCheckLabel(page, answer);
      await openScanPage(page);

      await choosePhoto(page, file);

      await expect(text(page, NO_RESULT_MESSAGE)).toBeVisible();
      await expect(text(page, CHOOSE_ANOTHER)).toBeVisible();
      await expect(tryAgain(page)).toHaveCount(0);
      await expect(text(page, RETRY_MESSAGE)).toHaveCount(0);
      await expectNoResult(page);
    });
  }
});

test.describe("try again", () => {
  test("F29 sends the same photo and triggers again and shows the result", async ({ page }) => {
    const second = held(answerFound);
    const requests = await fakeCheckLabel(page, (route, call) =>
      call === 1 ? answer502(route) : second.answer(route),
    );
    await openScanPage(page);
    await choosePhoto(page);
    await expectRetryScreen(page);

    await tryAgain(page).click();

    await expect.poll(() => requests.length).toBe(2);
    await expect(text(page, CHECKING_MESSAGE)).toBeVisible();
    await expect(text(page, WAIT_MESSAGE)).toBeVisible();
    await expect(photoOnScreen(page)).toBeVisible();
    await expect(text(page, RETRY_MESSAGE)).toHaveCount(0);
    await expect(text(page, NO_RESULT_MESSAGE)).toHaveCount(0);
    await expect(tryAgain(page)).toHaveCount(0);
    await expect(text(page, CHOOSE_ANOTHER)).toBeHidden();
    await expect(page.locator('input[type="file"]:enabled')).toHaveCount(0);

    second.release();

    await expectTomatoFound(page);
    await expect(text(page, CHECKING_MESSAGE)).toHaveCount(0);
    await expect(text(page, RETRY_MESSAGE)).toHaveCount(0);
    await expect(tryAgain(page)).toHaveCount(0);
    await expect(text(page, CHOOSE_ANOTHER)).toBeVisible();
    await expect(photoOnScreen(page)).toBeVisible();
    expect(requests).toHaveLength(2);
    expect(requests[1].image).toBe(requests[0].image);
    expect(requests[1].triggers).toEqual(requests[0].triggers);
  });

  test("F30 can try again after the second failure", async ({ page }) => {
    const requests = await fakeCheckLabel(page, (route, call) =>
      call < 3 ? answer502(route) : answerFound(route),
    );
    await openScanPage(page);
    await choosePhoto(page);
    await expectRetryScreen(page);

    await tryAgain(page).click();

    // The request is counted first, so that the screen of the first failure does not pass for the second.
    await expect.poll(() => requests.length).toBe(2);
    await expectRetryScreen(page);

    await tryAgain(page).click();

    await expectTomatoFound(page);
    await expect(text(page, RETRY_MESSAGE)).toHaveCount(0);
    await expect(tryAgain(page)).toHaveCount(0);
    expect(requests).toHaveLength(3);
  });

  test("F33 checks another photo after a failure", async ({ page }) => {
    const requests = await fakeCheckLabel(page, (route, call) =>
      call === 1 ? answer502(route) : answerFound(route),
    );
    await openScanPage(page);
    await choosePhoto(page);
    await expectRetryScreen(page);

    await choosePhoto(page, await makePhoto(page, { width: 300, height: 400, name: "second.jpg" }));

    await expectTomatoFound(page);
    await expect(text(page, RETRY_MESSAGE)).toHaveCount(0);
    await expect(tryAgain(page)).toHaveCount(0);
    expect(requests).toHaveLength(2);
    expect(requests[1].image).not.toBe(requests[0].image);
  });

  const keyboardExamples = [
    { name: "keeps the focus on Try again when the second attempt fails", secondAnswer: answer502, fails: true },
    { name: "moves the focus to the file input when the second attempt works", secondAnswer: answerFound, fails: false },
  ];

  for (const { name, secondAnswer, fails } of keyboardExamples) {
    test(`F34 ${name}`, async ({ page }) => {
      const second = held(secondAnswer);
      const requests = await fakeCheckLabel(page, (route, call) =>
        call === 1 ? answer502(route) : second.answer(route),
      );
      await openScanPage(page);
      await choosePhoto(page);
      await expectRetryScreen(page);

      await tryAgain(page).focus();
      await expect(tryAgain(page)).toBeFocused();
      await page.keyboard.press("Enter");

      await expect.poll(() => requests.length).toBe(2);
      // The button is gone while the check runs, so the focus has to be given back afterwards.
      await expect(tryAgain(page)).toHaveCount(0);

      second.release();

      if (fails) {
        await expectRetryScreen(page);
        await expect(tryAgain(page)).toBeFocused();
      } else {
        await expectTomatoFound(page);
        await expect(page.locator('input[type="file"]')).toBeFocused();
      }
    });
  }
});

test.describe("slow answer", () => {
  test("F31 changes the second waiting line after 10 seconds", async ({ page }) => {
    const answer = held(answerFound);
    const requests = await fakeCheckLabel(page, answer.answer);
    await openScanPageWithStoppedClock(page);
    await choosePhoto(page);
    // Preparing the photo takes real time, and the limits count from the moment the request is sent.
    await expect.poll(() => requests.length).toBe(1);

    await page.clock.runFor(9_000);

    await expect(text(page, CHECKING_MESSAGE)).toBeVisible();
    await expect(text(page, WAIT_MESSAGE)).toBeVisible();
    await expect(text(page, SLOW_MESSAGE)).toHaveCount(0);

    await page.clock.runFor(2_000);

    await expect(text(page, SLOW_MESSAGE)).toBeVisible();
    await expect(text(page, WAIT_MESSAGE)).toHaveCount(0);
    await expect(text(page, CHECKING_MESSAGE)).toBeVisible();
    await saveScreenshot(page, "retry-slow");
  });

  test("F32 gives up after 45 seconds and ignores the late answer", async ({ page }) => {
    let finish = () => {};
    const lateAnswerSent = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const answer = held(async (route) => {
      // The page has cancelled the request by now, so there may be nothing left to answer.
      await answerFound(route).catch(() => {});
      finish();
    });
    const requests = await fakeCheckLabel(page, answer.answer);
    await openScanPageWithStoppedClock(page);
    await choosePhoto(page);
    await expect.poll(() => requests.length).toBe(1);

    await page.clock.runFor(44_000);

    await expect(text(page, CHECKING_MESSAGE)).toBeVisible();
    await expect(text(page, RETRY_MESSAGE)).toHaveCount(0);
    await expect(tryAgain(page)).toHaveCount(0);

    await page.clock.runFor(2_000);

    await expectRetryScreen(page);

    answer.release();
    await lateAnswerSent;
    // A full round trip to the server, so that a late answer has had time to reach the screen.
    await page.evaluate(async () => (await fetch("/")).text());
    await page.clock.runFor(1_000);

    await expectRetryScreen(page);
    expect(requests).toHaveLength(1);
  });
});

test.describe("layout", () => {
  test("F35 keeps the message and both buttons inside the card on a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await fakeCheckLabel(page, answer502);
    await openScanPage(page);

    await choosePhoto(page);

    const message = text(page, RETRY_MESSAGE);
    const retry = tryAgain(page);
    const another = text(page, CHOOSE_ANOTHER);
    for (const part of [message, retry, another]) await expect(part).toBeVisible();

    const widths = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      page: document.documentElement.clientWidth,
    }));
    expect(widths.content).toBeLessThanOrEqual(widths.page);
    expect(widths.page).toBeLessThanOrEqual(320);

    // The innermost element that holds the photo, the message and both buttons: the card or a part of it.
    const card = page
      .getByRole("main")
      .locator("*")
      .filter({ has: photoOnScreen(page) })
      .filter({ has: message })
      .filter({ has: retry })
      .filter({ has: another })
      .last();
    const cardBox = (await card.boundingBox())!;
    expect(cardBox.x).toBeGreaterThanOrEqual(0);
    expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(320);

    for (const part of [message, retry, another]) {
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
