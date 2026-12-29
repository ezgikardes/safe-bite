import { expect, test, type FileChooser, type Locator, type Page, type Route } from "@playwright/test";
import type { LabelRequest, LabelResult } from "../../server/types.js";
import { makePhoto, type PhotoFile } from "./photos.js";

const RETRY_MESSAGE = "Couldn't check right now, please try again";
const NO_RESULT_MESSAGE = "Couldn't check this label. Please try another photo.";
const BLURRY_TITLE = "We couldn't read this photo clearly";
const CHECKING_MESSAGE = "Checking the label…";
const NO_TRIGGERS_TITLE = "Add your triggers first";
const TAKE = "Take photo";
const TAKE_ANOTHER = "Take another photo";
const CHOOSE = "Choose photo";
const CHOOSE_ANOTHER = "Choose another photo";
const PHOTO_ALT = "Selected label photo";

// Fake answers. No test reaches the backend.

function okAnswer(ingredientsText = "Tomatenmark, Zucker"): LabelResult {
  const matches = [{ original: "Tomatenmark", english: "tomato paste", reason: "Fake match" }];
  return {
    status: "ok",
    ingredientsText,
    ingredients: [{ original: "Tomatenmark", english: "tomato paste" }],
    results: [{ trigger: "tomato", verdict: "found", matches }],
    traces: [],
  };
}

function answerWith(body: unknown, status = 200) {
  return (route: Route) => route.fulfill({ status, json: body });
}

const answerFound = answerWith(okAnswer());
const answerBlurry = answerWith({ status: "unreadable", reason: "blurry" });
const answer400 = answerWith(
  { error: { code: "invalid_request", message: "Send a JPEG photo and 1 to 30 triggers" } },
  400,
);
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

// What the file field looked like at the moment it was clicked, which is when the browser reads capture.
type PickerWindow = Window & { pickerClick?: { capture: string | null } };

function recordPickerClicks() {
  document.addEventListener(
    "click",
    ({ target }) => {
      if (target instanceof HTMLInputElement && target.type === "file") {
        (window as PickerWindow).pickerClick = { capture: target.getAttribute("capture") };
      }
    },
    true,
  );
}

async function openScanPage(page: Page, triggers: string[] = ["tomato"]) {
  await page.addInitScript(recordPickerClicks);
  await page.addInitScript((saved) => localStorage.setItem("myTriggers", saved), JSON.stringify(triggers));
  await page.goto("/scan");
}

// Puts a photo into the file field, for the steps that are not about how the photo was picked.
async function givePhoto(page: Page, photo?: PhotoFile) {
  await page.locator('input[type="file"]').setInputFiles(photo ?? (await makePhoto(page)), { timeout: 5000 });
}

// The file picker. No real camera is opened: the picker is caught, and the capture value is the one recorded at the
// click that opened it. Changing the attribute later is too late for a real phone, and harmless.

async function openPicker(page: Page, open: () => Promise<void>) {
  // Catching the picker is switched on in the browser without waiting for it, and a key press does not wait for
  // anything, so the picker could open uncaught. The round trip to the page that follows lets it take effect first.
  const caught = page.waitForEvent("filechooser", { timeout: 5000 });
  await page.evaluate(() => delete (window as PickerWindow).pickerClick);
  const [chooser] = await Promise.all([caught, open()]);
  const click = await page.evaluate(() => (window as PickerWindow).pickerClick);
  // A missing record must not pass for a picker without capture.
  expect(click, "a click on the file field was recorded").toBeDefined();
  return { chooser, capture: click!.capture };
}

function press(page: Page, control: Locator) {
  return openPicker(page, () => control.click({ timeout: 5000 }));
}

// What a browser does when the camera or the picker is closed without a photo.
async function closeWithoutPhoto(chooser: FileChooser) {
  await chooser.element().dispatchEvent("cancel");
}

// What the user sees on the page.

function text(page: Page, value: string): Locator {
  return page.getByText(value, { exact: true });
}

function button(page: Page, name: string): Locator {
  return page.getByRole("button", { name, exact: true });
}

function resultItems(page: Page): Locator {
  return page.getByRole("main").getByRole("listitem");
}

async function expectTomatoFound(page: Page) {
  const item = resultItems(page).filter({ has: text(page, "tomato") });
  await expect(item.getByText("Found", { exact: true })).toBeVisible();
}

async function expectNoCameraButtons(page: Page) {
  await expect(button(page, TAKE)).toBeHidden();
  await expect(button(page, TAKE_ANOTHER)).toBeHidden();
}

// A full round trip to the server, so that anything the page started has had time to happen.
async function roundTrip(page: Page) {
  await page.evaluate(async () => (await fetch("/")).text());
}

function hasCoarsePointer(page: Page): Promise<boolean> {
  return page.evaluate(() => window.matchMedia("(pointer: coarse)").matches);
}

async function saveScreenshot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/screenshots/${name}.png`, fullPage: true });
}

test.describe("taking a photo", () => {
  test("F43 opens the back camera and checks the photo that was taken", async ({ page }) => {
    const requests = await fakeCheckLabel(page, answerFound);
    await openScanPage(page);

    await expect(button(page, TAKE)).toBeVisible();
    await expect(text(page, CHOOSE)).toBeVisible();
    // Both ways use the same file field.
    await expect(page.locator('input[type="file"]')).toHaveCount(1);
    await saveScreenshot(page, "camera-first-screen");

    const { chooser, capture } = await press(page, button(page, TAKE));
    expect(capture).toBe("environment");
    await chooser.setFiles(await makePhoto(page));

    await expectTomatoFound(page);
    expect(requests).toHaveLength(1);

    // The camera was used, and the other way still does not force it.
    const gallery = await press(page, text(page, CHOOSE_ANOTHER));
    expect(gallery.capture).toBeNull();
    await closeWithoutPhoto(gallery.chooser);
  });

  test("F44 does not force the camera on Choose photo after the camera was used", async ({ page }) => {
    const requests = await fakeCheckLabel(page, answerFound);
    await openScanPage(page);

    const camera = await press(page, button(page, TAKE));
    expect(camera.capture).toBe("environment");
    await closeWithoutPhoto(camera.chooser);

    const gallery = await press(page, text(page, CHOOSE));
    expect(gallery.capture).toBeNull();
    await gallery.chooser.setFiles(await makePhoto(page));

    await expectTomatoFound(page);
    expect(requests).toHaveLength(1);
  });

  const cancelExamples = [
    { screen: "the first screen", control: TAKE, afterResult: false },
    { screen: "the result screen", control: TAKE_ANOTHER, afterResult: true },
  ];

  for (const { screen, control, afterResult } of cancelExamples) {
    test(`F46 changes nothing when the camera is closed without a photo on ${screen}`, async ({ page }) => {
      const requests = await fakeCheckLabel(page, answerFound);
      await openScanPage(page);
      if (afterResult) {
        await givePhoto(page);
        await expectTomatoFound(page);
      }
      await expect(button(page, control)).toBeVisible();
      const main = page.getByRole("main");
      const before = await main.innerText();
      const sent = requests.length;

      const { chooser, capture } = await press(page, button(page, control));
      expect(capture).toBe("environment");
      await closeWithoutPhoto(chooser);
      await roundTrip(page);

      expect(await main.innerText()).toBe(before);
      await expect(button(page, control)).toBeVisible();
      if (afterResult) {
        await expectTomatoFound(page);
        await expect(page.getByRole("img", { name: PHOTO_ALT })).toBeVisible();
      }
      expect(requests).toHaveLength(sent);
    });
  }

  test("F47 offers no new photo while the check runs", async ({ page }) => {
    const answer = held(answerFound);
    const requests = await fakeCheckLabel(page, answer.answer);
    await openScanPage(page);

    const { chooser } = await press(page, button(page, TAKE));
    await chooser.setFiles(await makePhoto(page));
    await expect.poll(() => requests.length).toBe(1);

    await expect(text(page, CHECKING_MESSAGE)).toBeVisible();
    await expectNoCameraButtons(page);
    await expect(text(page, CHOOSE)).toBeHidden();
    await expect(text(page, CHOOSE_ANOTHER)).toBeHidden();
    await expect(page.locator('input[type="file"]:enabled')).toHaveCount(0);

    answer.release();
    await expectTomatoFound(page);
  });

  test("F51 shows no camera button to a user without triggers", async ({ page }) => {
    await openScanPage(page, []);

    await expect(text(page, NO_TRIGGERS_TITLE)).toBeVisible();
    await expectNoCameraButtons(page);
  });
});

test.describe("taking another photo", () => {
  const retakeExamples = [
    { name: "a result", answer: answerFound, shown: "1 trigger found", screenshot: "camera-after-result" },
    { name: "a blurry photo", answer: answerBlurry, shown: BLURRY_TITLE, screenshot: "camera-after-blurry" },
    { name: "a 400 answer", answer: answer400, shown: NO_RESULT_MESSAGE },
    { name: "a 502 answer", answer: answer502, shown: RETRY_MESSAGE, screenshot: "camera-after-502" },
  ];

  for (const { name, answer, shown, screenshot } of retakeExamples) {
    test(`F45 takes another photo after ${name}`, async ({ page }) => {
      // The second result has its own label text, so that the first one does not pass for it.
      const secondText = "Tomatenmark, Salz";
      const requests = await fakeCheckLabel(page, (route, call) =>
        call === 1 ? answer(route) : answerWith(okAnswer(secondText))(route),
      );
      await openScanPage(page);
      await givePhoto(page);
      await expect(text(page, shown)).toBeVisible();

      await expect(button(page, TAKE_ANOTHER)).toBeVisible();
      await expect(text(page, CHOOSE_ANOTHER)).toBeVisible();
      if (screenshot) await saveScreenshot(page, screenshot);

      const { chooser, capture } = await press(page, button(page, TAKE_ANOTHER));
      expect(capture).toBe("environment");
      await chooser.setFiles(await makePhoto(page, { width: 300, height: 400, name: "second.jpg" }));

      await expect(text(page, secondText)).toBeVisible();
      await expectTomatoFound(page);
      expect(requests).toHaveLength(2);
      expect(requests[1].image).not.toBe(requests[0].image);
    });
  }

  const keyboardExamples = [
    { name: "Take another photo after a result", answer: answerFound, shown: "1 trigger found", focused: TAKE_ANOTHER },
    { name: "Try again after a 502 answer", answer: answer502, shown: RETRY_MESSAGE, focused: "Try again" },
  ];

  for (const { name, answer, shown, focused } of keyboardExamples) {
    test(`F49 moves the keyboard focus to ${name}`, async ({ page }) => {
      const first = held(answer);
      const requests = await fakeCheckLabel(page, first.answer);
      await openScanPage(page);

      await button(page, TAKE).focus({ timeout: 5000 });
      await expect(button(page, TAKE)).toBeFocused();
      const { chooser, capture } = await openPicker(page, () => page.keyboard.press("Enter"));
      expect(capture).toBe("environment");
      await chooser.setFiles(await makePhoto(page));

      await expect.poll(() => requests.length).toBe(1);
      // The button is gone while the check runs, so the focus has to be given back afterwards.
      await expect(button(page, TAKE)).toBeHidden();

      first.release();

      await expect(text(page, shown)).toBeVisible();
      await expect(button(page, focused)).toBeFocused();
    });
  }
});

test.describe("layout", () => {
  for (const width of [1280, 390]) {
    test(`F48 shows no camera button on a computer ${width} pixels wide`, async ({ page, browser }) => {
      // The phone context of the other tests, to show that the two contexts really differ in their pointer.
      await page.goto("/scan");
      expect(await hasCoarsePointer(page)).toBe(true);

      const context = await browser.newContext({
        viewport: { width, height: 844 },
        hasTouch: false,
        isMobile: false,
      });
      try {
        const desktop = await context.newPage();
        const requests = await fakeCheckLabel(desktop, answerFound);
        await openScanPage(desktop);
        expect(await hasCoarsePointer(desktop)).toBe(false);

        await expect(text(desktop, CHOOSE)).toBeVisible();
        await expectNoCameraButtons(desktop);
        if (width === 1280) await saveScreenshot(desktop, "camera-desktop-first-screen");

        const first = await press(desktop, text(desktop, CHOOSE));
        expect(first.capture).toBeNull();
        await first.chooser.setFiles(await makePhoto(desktop));
        await expectTomatoFound(desktop);

        await expect(text(desktop, CHOOSE_ANOTHER)).toBeVisible();
        await expectNoCameraButtons(desktop);
        const second = await press(desktop, text(desktop, CHOOSE_ANOTHER));
        expect(second.capture).toBeNull();
        await closeWithoutPhoto(second.chooser);
        expect(requests).toHaveLength(1);
      } finally {
        await context.close();
      }
    });
  }

  const narrowExamples = [
    {
      screen: "the first screen",
      answer: undefined,
      shown: "Check a label",
      controls: (page: Page) => [button(page, TAKE), text(page, CHOOSE)],
    },
    {
      screen: "the unreadable screen",
      answer: answerBlurry,
      shown: BLURRY_TITLE,
      controls: (page: Page) => [button(page, TAKE_ANOTHER), text(page, CHOOSE_ANOTHER)],
    },
    {
      screen: "the retry screen",
      answer: answer502,
      shown: RETRY_MESSAGE,
      controls: (page: Page) => [button(page, "Try again"), button(page, TAKE_ANOTHER), text(page, CHOOSE_ANOTHER)],
    },
  ];

  for (const { screen, answer, shown, controls } of narrowExamples) {
    test(`F50 keeps the buttons apart and on the screen at 320 pixels on ${screen}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      if (answer) await fakeCheckLabel(page, answer);
      await openScanPage(page);
      if (answer) await givePhoto(page);
      await expect(text(page, shown)).toBeVisible();
      const parts = controls(page);
      for (const part of parts) await expect(part).toBeVisible();

      const widths = await page.evaluate(() => ({
        content: document.documentElement.scrollWidth,
        page: document.documentElement.clientWidth,
      }));
      expect(widths.content).toBeLessThanOrEqual(widths.page);
      expect(widths.page).toBeLessThanOrEqual(320);

      const placed = [];
      for (const part of parts) {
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
        const content = await part.textContent();
        for (const box of boxes) {
          // One pixel of tolerance for rounding.
          expect(box.left, `left edge of ${content}`).toBeGreaterThanOrEqual(-1);
          expect(box.right, `right edge of ${content}`).toBeLessThanOrEqual(widths.page + 1);
          expect(box.top, `top of ${content}`).toBeGreaterThanOrEqual(-1);
        }
        placed.push({ content, box: boxes[0] });
      }

      for (const [index, first] of placed.entries()) {
        for (const second of placed.slice(index + 1)) {
          const apart =
            first.box.right <= second.box.left + 1 ||
            second.box.right <= first.box.left + 1 ||
            first.box.bottom <= second.box.top + 1 ||
            second.box.bottom <= first.box.top + 1;
          expect(apart, `${first.content} and ${second.content} do not overlap`).toBe(true);
        }
      }
    });
  }
});
