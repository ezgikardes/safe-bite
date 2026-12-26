import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import type { LabelRequest, LabelResult, TriggerResult, Verdict } from "../../server/types.js";
import {
  hasExif,
  isJpeg,
  makePhoto,
  readPhoto,
  STORED_QUARTERS,
  TURNED_QUARTERS,
  withExifOrientation,
  type PhotoFile,
} from "./photos.js";

const NO_RESULT_MESSAGE = "Couldn't check this label. Please try another photo.";
const CHECKING_MESSAGE = "Checking the label…";
const WAIT_MESSAGE = "This usually takes a few seconds.";
const ALLERGY_NOTE = "SafeBites can make mistakes. Don't rely on it if you have a severe allergy.";
const OLD_ALLERGY_NOTE = "Not suitable for severe allergies.";
const TIP = "Tip: get close to the label and make sure the whole list is visible.";
const PHOTO_ALT = "Selected label photo";
const PAGES = ["Home", "Scan", "Search", "Favorites", "My Triggers"];

// Fake answers. No test reaches the backend.

function result(trigger: string, verdict: Verdict, matched?: string): TriggerResult {
  const matches = matched ? [{ original: matched, english: matched, reason: "Fake match" }] : [];
  return { trigger, verdict, matches };
}

function okAnswer(...results: TriggerResult[]): LabelResult {
  return {
    status: "ok",
    ingredientsText: "Weizenmehl, Tomatenmark, Gewürze, Zucker",
    ingredients: [
      { original: "Weizenmehl", english: "wheat flour" },
      { original: "Tomatenmark", english: "tomato paste" },
      { original: "Gewürze", english: "spices" },
      { original: "Zucker", english: "sugar" },
    ],
    results,
    traces: [],
  };
}

function answerWith(body: unknown, status = 200) {
  return (route: Route) => route.fulfill({ status, json: body });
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

async function openScanPage(page: Page, triggers: string[] = ["tomato"]) {
  await page.addInitScript((saved) => localStorage.setItem("myTriggers", saved), JSON.stringify(triggers));
  await page.goto("/scan");
}

// What the user sees on the page.

async function choosePhoto(page: Page, photo?: PhotoFile) {
  await page.locator('input[type="file"]').setInputFiles(photo ?? (await makePhoto(page)), { timeout: 5000 });
}

function text(page: Page, value: string): Locator {
  return page.getByText(value, { exact: true });
}

function heading(page: Page, name: string): Locator {
  return page.getByRole("heading", { name, exact: true });
}

function resultItems(page: Page): Locator {
  return page.getByRole("main").getByRole("listitem");
}

function resultItem(page: Page, trigger: string): Locator {
  return resultItems(page).filter({ has: page.getByText(trigger, { exact: true }) });
}

async function expectResult(page: Page, trigger: string, verdictText: "Found" | "Possible" | "Not found") {
  const item = resultItem(page, trigger);
  await expect(item).toHaveCount(1);
  await expect(item.getByText(trigger, { exact: true })).toBeVisible();
  await expect(item.getByText(verdictText, { exact: true })).toBeVisible();
}

async function expectFromTopToBottom(...locators: Locator[]) {
  const tops: number[] = [];
  for (const locator of locators) {
    await expect(locator).toBeVisible();
    tops.push((await locator.boundingBox())!.y);
  }
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
}

async function expectNoVerdict(page: Page) {
  for (const verdictText of ["Found", "Possible", "Not found", "No triggers found"]) {
    await expect(text(page, verdictText)).toHaveCount(0);
  }
  await expect(page.getByText(/\d+ (possible|triggers? found)/)).toHaveCount(0);
  await expect(heading(page, "Watch out")).toHaveCount(0);
  await expect(heading(page, "No match")).toHaveCount(0);
  await expect(resultItems(page)).toHaveCount(0);
}

async function expectAllergyNote(page: Page) {
  await expect(text(page, ALLERGY_NOTE)).toBeVisible();
  await expect(page.getByText(OLD_ALLERGY_NOTE)).toHaveCount(0);
}

async function saveScreenshot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/screenshots/${name}.png`, fullPage: true });
}

test.describe("choosing a photo", () => {
  test("F1 shows the button, the tip and the allergy note, and no barcode field", async ({ page }) => {
    await openScanPage(page);

    await expect(heading(page, "Check a label")).toBeVisible();
    await expect(text(page, "Choose a photo of the ingredients list to check it against your triggers.")).toBeVisible();
    await expect(text(page, "Choose photo")).toBeVisible();
    await expect(page.locator('input[type="file"]')).toBeEnabled();
    await expect(text(page, TIP)).toBeVisible();
    await expectAllergyNote(page);
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(page.getByText(/barcode/i)).toHaveCount(0);
    await saveScreenshot(page, "scan-empty");
  });

  test("F2 shows three results in their groups with a summary", async ({ page }) => {
    const requests = await fakeCheckLabel(
      page,
      answerWith(
        okAnswer(
          result("caffeine", "not_found"),
          result("hot pepper", "possible", "Gewürze"),
          result("tomato", "found", "Tomatenmark"),
        ),
      ),
    );
    await openScanPage(page, ["caffeine", "hot pepper", "tomato"]);

    await choosePhoto(page);

    await expect(text(page, "1 trigger found")).toBeVisible();
    await expect(text(page, "1 possible")).toBeVisible();
    await expect(resultItems(page)).toHaveCount(3);
    await expectResult(page, "tomato", "Found");
    await expectResult(page, "hot pepper", "Possible");
    await expectResult(page, "caffeine", "Not found");
    await expectFromTopToBottom(
      heading(page, "Watch out"),
      resultItem(page, "tomato"),
      resultItem(page, "hot pepper"),
      heading(page, "No match"),
      resultItem(page, "caffeine"),
    );
    await expect(page.getByRole("img", { name: PHOTO_ALT })).toBeVisible();
    await expect(text(page, "Choose another photo")).toBeVisible();
    await expectAllergyNote(page);

    expect(requests).toHaveLength(1);
    expect([...requests[0].triggers].sort()).toEqual(["caffeine", "hot pepper", "tomato"]);
    expect(isJpeg(Buffer.from(requests[0].image, "base64"))).toBe(true);
    await saveScreenshot(page, "scan-result");
  });

  test("F3 shows a possible result without matches", async ({ page }) => {
    await fakeCheckLabel(page, answerWith(okAnswer(result("hazelnut", "possible"))));
    await openScanPage(page, ["hazelnut"]);

    await choosePhoto(page);

    await expectResult(page, "hazelnut", "Possible");
  });

  test("F8 counts two found triggers", async ({ page }) => {
    await fakeCheckLabel(
      page,
      answerWith(okAnswer(result("tomato", "found", "Tomatenmark"), result("sugar", "found", "Zucker"))),
    );
    await openScanPage(page, ["tomato", "sugar"]);

    await choosePhoto(page);

    await expect(text(page, "2 triggers found")).toBeVisible();
    await expect(page.getByText(/\d+ possible/)).toHaveCount(0);
    await expect(heading(page, "No match")).toHaveCount(0);
  });

  test("F8 counts a possible trigger when nothing is found", async ({ page }) => {
    await fakeCheckLabel(
      page,
      answerWith(okAnswer(result("hot pepper", "possible", "Gewürze"), result("caffeine", "not_found"))),
    );
    await openScanPage(page, ["hot pepper", "caffeine"]);

    await choosePhoto(page);

    await expect(text(page, "1 possible trigger")).toBeVisible();
    await expect(page.getByText(/triggers? found/)).toHaveCount(0);
  });

  test("F8 says no triggers found when every result is not found", async ({ page }) => {
    await fakeCheckLabel(
      page,
      answerWith(okAnswer(result("caffeine", "not_found"), result("hazelnut", "not_found"))),
    );
    await openScanPage(page, ["caffeine", "hazelnut"]);

    await choosePhoto(page);

    await expect(text(page, "No triggers found")).toBeVisible();
    await expect(heading(page, "No match")).toBeVisible();
    await expect(heading(page, "Watch out")).toHaveCount(0);
    await expect(page.getByText(/\bsafe\b/i)).toHaveCount(0);
  });
});

test.describe("no result", () => {
  const examples: { name: string; answer: (route: Route) => Promise<void>; screenshot?: string }[] = [
    {
      name: "the label is unreadable",
      answer: answerWith({ status: "unreadable", reason: "blurry" } satisfies LabelResult),
      screenshot: "scan-no-result",
    },
    {
      name: "the backend answers 400",
      answer: answerWith(
        { error: { code: "invalid_request", message: "Send a JPEG photo and 1 to 30 triggers" } },
        400,
      ),
    },
    {
      name: "the backend answers 502",
      answer: answerWith(
        { error: { code: "label_check_failed", message: "Couldn't check right now, please try again" } },
        502,
      ),
    },
    { name: "there is no connection", answer: (route) => route.abort("failed") },
    {
      name: "the answer has no results",
      answer: answerWith({ status: "ok", ingredientsText: "Zucker", ingredients: [], traces: [] }),
    },
    {
      name: "one of the verdicts is unknown",
      answer: answerWith({
        ...okAnswer(),
        results: [result("tomato", "not_found"), { trigger: "caffeine", verdict: "maybe", matches: [] }],
      }),
    },
  ];

  for (const { name, answer, screenshot } of examples) {
    test(`F4 shows only the message when ${name}`, async ({ page }) => {
      const requests = await fakeCheckLabel(page, answer);
      await openScanPage(page, ["tomato", "caffeine"]);

      await choosePhoto(page);

      await expect(text(page, NO_RESULT_MESSAGE)).toBeVisible();
      await expectAllergyNote(page);
      await expectNoVerdict(page);
      await expect(text(page, CHECKING_MESSAGE)).toHaveCount(0);
      await expect(page.locator('input[type="file"]')).toBeEnabled();
      expect(requests).toHaveLength(1);
      if (screenshot) await saveScreenshot(page, screenshot);
    });
  }

  test("F7 shows the message and sends nothing for a file that is not a photo", async ({ page }) => {
    const requests = await fakeCheckLabel(page, answerWith(okAnswer(result("tomato", "not_found"))));
    await openScanPage(page);

    await choosePhoto(page, {
      name: "label.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("Weizenmehl, Tomatenmark, Zucker"),
    });

    await expect(text(page, NO_RESULT_MESSAGE)).toBeVisible();
    await expectAllergyNote(page);
    await expectNoVerdict(page);
    expect(requests).toHaveLength(0);
  });
});

test.describe("second photo", () => {
  test("F5 removes the old result while the second photo is checked", async ({ page }) => {
    let release = () => {};
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const requests = await fakeCheckLabel(page, async (route, call) => {
      if (call === 1) return answerWith(okAnswer(result("tomato", "found", "Tomatenmark")))(route);
      await released;
      return answerWith(
        { error: { code: "label_check_failed", message: "Couldn't check right now, please try again" } },
        502,
      )(route);
    });
    await openScanPage(page);
    await choosePhoto(page);
    await expect(text(page, "1 trigger found")).toBeVisible();

    await choosePhoto(page, await makePhoto(page, { width: 300, height: 400, name: "second.jpg" }));

    await expect(text(page, CHECKING_MESSAGE)).toBeVisible();
    await expect(text(page, WAIT_MESSAGE)).toBeVisible();
    await expect(text(page, "1 trigger found")).toHaveCount(0);
    await expectNoVerdict(page);
    await expect(text(page, "Choose another photo")).toBeHidden();
    await expect(text(page, ALLERGY_NOTE)).toBeHidden();
    await expect(page.getByText(OLD_ALLERGY_NOTE)).toHaveCount(0);
    await expect(page.locator('input[type="file"]:enabled')).toHaveCount(0);
    await expect.poll(() => requests.length).toBe(2);
    await saveScreenshot(page, "scan-checking");

    release();

    await expect(text(page, NO_RESULT_MESSAGE)).toBeVisible();
    await expectAllergyNote(page);
    await expect(text(page, "Choose another photo")).toBeVisible();
    await expect(text(page, CHECKING_MESSAGE)).toHaveCount(0);
    await expect(text(page, WAIT_MESSAGE)).toHaveCount(0);
    await expectNoVerdict(page);
    await expect(page.locator('input[type="file"]')).toBeEnabled();
  });
});

test.describe("photo preparation", () => {
  const examples = [
    {
      name: "turns and shrinks a 2000x1000 JPEG with EXIF orientation 6",
      photo: async (page: Page) => withExifOrientation(await makePhoto(page, { width: 2000, height: 1000 }), 6),
      expected: { width: 770, height: 1540, quarters: TURNED_QUARTERS },
    },
    {
      name: "keeps the size of a 400x300 JPEG",
      photo: (page: Page) => makePhoto(page, { width: 400, height: 300 }),
      expected: { width: 400, height: 300, quarters: STORED_QUARTERS },
    },
    {
      name: "sends a 400x300 PNG as a JPEG of the same size",
      photo: (page: Page) => makePhoto(page, { width: 400, height: 300, type: "image/png", name: "label.png" }),
      expected: { width: 400, height: 300, quarters: STORED_QUARTERS },
    },
  ];

  for (const { name, photo, expected } of examples) {
    test(`F6 ${name}`, async ({ page }) => {
      const requests = await fakeCheckLabel(page, answerWith(okAnswer(result("tomato", "not_found"))));
      await openScanPage(page);

      await choosePhoto(page, await photo(page));

      await expect(text(page, "No triggers found")).toBeVisible();
      expect(requests).toHaveLength(1);
      const sent = Buffer.from(requests[0].image, "base64");
      expect(isJpeg(sent)).toBe(true);
      expect(hasExif(sent)).toBe(false);
      expect(await readPhoto(page, requests[0].image)).toEqual(expected);
      // The photo on the screen is the one that was sent.
      const shown = page.getByRole("img", { name: PHOTO_ALT });
      await expect(shown).toHaveJSProperty("naturalWidth", expected.width);
      await expect(shown).toHaveJSProperty("naturalHeight", expected.height);
    });
  }
});

test.describe("menu", () => {
  async function expectAllPages(menu: Locator) {
    await expect(menu).toHaveCount(1);
    await expect(menu.getByRole("link")).toHaveCount(PAGES.length);
    for (const name of PAGES) {
      await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
    }
  }

  test("F9 keeps the menu at the bottom of a phone screen without covering the page", async ({ page }) => {
    // Enough results to make the page longer than the screen.
    const triggers = ["caffeine", "hazelnut", "peanut", "soy", "garlic", "onion", "mint", "cocoa", "citrus", "egg"];
    await fakeCheckLabel(page, answerWith(okAnswer(...triggers.map((trigger) => result(trigger, "not_found")))));
    await openScanPage(page, triggers);
    const screen = page.viewportSize()!;
    const menu = page.getByRole("navigation");

    await choosePhoto(page);
    await expect(text(page, "No triggers found")).toBeVisible();

    await expectAllPages(menu);
    await expect(menu.getByRole("link", { name: "Scan", exact: true })).toHaveAttribute("aria-current", "page");
    for (const name of PAGES) {
      await expect(menu.getByRole("link", { name, exact: true })).toBeInViewport({ ratio: 1 });
    }
    const box = (await menu.boundingBox())!;
    expect(box.y).toBeGreaterThan(screen.height / 2);
    expect(Math.abs(box.y + box.height - screen.height)).toBeLessThanOrEqual(1);
    const widths = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      page: document.documentElement.clientWidth,
    }));
    expect(widths.content).toBeLessThanOrEqual(widths.page);
    expect(widths.content).toBeLessThanOrEqual(screen.width);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

    const lastText = page.getByRole("contentinfo").getByText(/individual dietary needs\.$/);
    await expect(lastText).toBeInViewport();
    const lastBox = (await lastText.boundingBox())!;
    const menuBox = (await menu.boundingBox())!;
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(menuBox.y);
    // The menu has not moved with the page.
    expect(menuBox.y).toBeCloseTo(box.y, 0);

    await menu.getByRole("link", { name: "My Triggers", exact: true }).click();

    await expect(page).toHaveURL(/\/my-triggers$/);
    await expect(page.getByRole("main").getByRole("heading", { name: /triggers/i }).first()).toBeVisible();
  });

  test.describe(() => {
    test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

    test("F10 keeps the menu on the left of a wide screen", async ({ page }) => {
      await openScanPage(page);
      const menu = page.getByRole("navigation");

      // Only one menu is visible, so there is no bottom menu.
      await expectAllPages(menu);
      const links = await Promise.all(
        PAGES.map(async (name) => (await menu.getByRole("link", { name, exact: true }).boundingBox())!),
      );
      for (const link of links) {
        expect(link.x + link.width).toBeLessThan(320);
        expect(link.x).toBe(links[0].x);
      }
      const tops = links.map((link) => link.y);
      expect(tops).toEqual([...tops].sort((a, b) => a - b));
      expect(new Set(tops).size).toBe(PAGES.length);
    });
  });
});
