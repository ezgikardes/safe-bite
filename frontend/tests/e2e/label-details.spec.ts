import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import type { LabelResult, Match, TriggerResult, Verdict } from "../../server/types.js";
import { makePhoto, type PhotoFile } from "./photos.js";

const NO_RESULT_MESSAGE = "Couldn't check this label. Please try another photo.";
const CHECKING_MESSAGE = "Checking the label…";
const TEXT_HEADING = "Text read from the label";
const INGREDIENTS_TEXT = "Weizenmehl, Tomatenmark, Gewürze, Zucker";
const PHOTO_ALT = "Selected label photo";
const ANY_NOTE = /may contain traces/i;
// Match lines are the only texts on the page with a double quote.
const ANY_QUOTE = /["“”]/;

// Fake answers. No test reaches the backend.

type OkAnswer = Extract<LabelResult, { status: "ok" }>;

function match(original: string, english: string, reason = "Fake reason"): Match {
  return { original, english, reason };
}

function result(trigger: string, verdict: Verdict, ...matches: Match[]): TriggerResult {
  return { trigger, verdict, matches };
}

function okAnswer(results: TriggerResult[], details: Partial<OkAnswer> = {}): OkAnswer {
  return {
    status: "ok",
    ingredientsText: INGREDIENTS_TEXT,
    ingredients: [{ original: "Weizenmehl", english: "wheat flour" }],
    results,
    traces: [],
    ...details,
  };
}

function answerWith(body: unknown, status = 200) {
  return (route: Route) => route.fulfill({ status, json: body });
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

async function openScanPage(page: Page, triggers: string[]) {
  await page.addInitScript((saved) => localStorage.setItem("myTriggers", saved), JSON.stringify(triggers));
  await page.goto("/scan");
}

async function choosePhoto(page: Page, photo?: PhotoFile) {
  await page.locator('input[type="file"]').setInputFiles(photo ?? (await makePhoto(page)), { timeout: 5000 });
}

// Opens the page with the triggers of the answer and chooses a photo.
async function checkPhoto(page: Page, answer: OkAnswer) {
  await fakeCheckLabel(page, answerWith(answer));
  await openScanPage(
    page,
    answer.results.map((r) => r.trigger),
  );
  await choosePhoto(page);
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

function resultItem(page: Page, trigger: string): Locator {
  return resultItems(page).filter({ has: page.getByText(trigger, { exact: true }) });
}

async function expectResult(page: Page, trigger: string, verdictText: "Found" | "Possible" | "Not found") {
  const item = resultItem(page, trigger);
  await expect(item).toHaveCount(1);
  await expect(item.getByText(trigger, { exact: true })).toBeVisible();
  await expect(item.getByText(verdictText, { exact: true })).toBeVisible();
}

// Each element starts below the end of the one before it, so two of them cannot share a line.
async function expectFromTopToBottom(...locators: Locator[]) {
  let end = 0;
  for (const [index, locator] of locators.entries()) {
    await expect(locator).toBeVisible();
    const box = (await locator.boundingBox())!;
    // One pixel of tolerance for rounding.
    expect(box.y, `element ${index + 1} is below the one before it`).toBeGreaterThanOrEqual(end - 1);
    end = box.y + box.height;
  }
}

// The match lines are inside the result, below its verdict, in the given order.
async function expectMatchLines(page: Page, trigger: string, verdictText: "Found" | "Possible", ...lines: string[]) {
  await expectResult(page, trigger, verdictText);
  const item = resultItem(page, trigger);
  await expectFromTopToBottom(
    item.getByText(trigger, { exact: true }),
    item.getByText(verdictText, { exact: true }),
    ...lines.map((line) => item.getByText(line, { exact: true })),
  );
}

async function expectNoDetails(page: Page) {
  await expect(page.getByText(ANY_QUOTE)).toHaveCount(0);
  await expect(page.getByText(ANY_NOTE)).toHaveCount(0);
  await expect(heading(page, TEXT_HEADING)).toHaveCount(0);
  await expect(page.getByText(INGREDIENTS_TEXT)).toHaveCount(0);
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

async function saveScreenshot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/screenshots/${name}.png`, fullPage: true });
}

test.describe("matches", () => {
  test("F11 shows the matched word and its English meaning under a found result", async ({ page }) => {
    await checkPhoto(
      page,
      okAnswer([result("tomato", "found", match("Tomatenmark", "tomato paste", "Made from tomatoes"))]),
    );

    await expectMatchLines(page, "tomato", "Found", '"Tomatenmark" (tomato paste)');
    await expect(resultItems(page)).toHaveCount(1);
    await expect(page.getByText(/Made from tomatoes/)).toHaveCount(0);
  });

  test("F12 shows the general word under a possible result", async ({ page }) => {
    await checkPhoto(page, okAnswer([result("hot pepper", "possible", match("Gewürze", "spices"))]));

    await expectMatchLines(page, "hot pepper", "Possible", '"Gewürze" (spices)');
    await expect(resultItems(page)).toHaveCount(1);
  });

  test("F13 shows every match on its own line in the order of the answer", async ({ page }) => {
    await checkPhoto(
      page,
      okAnswer([result("tomato", "found", match("Tomatenmark", "tomato paste"), match("Tomaten", "tomatoes"))]),
    );

    await expectMatchLines(page, "tomato", "Found", '"Tomatenmark" (tomato paste)', '"Tomaten" (tomatoes)');
    await expect(resultItems(page)).toHaveCount(1);
  });

  const sameWordExamples = [
    { name: "english is empty", english: "" },
    { name: "english differs from the original only in case", english: "zucker" },
  ];

  for (const { name, english } of sameWordExamples) {
    test(`F14 shows only the original word when ${name}`, async ({ page }) => {
      await checkPhoto(page, okAnswer([result("sugar", "found", match("Zucker", english))]));

      await expectMatchLines(page, "sugar", "Found", '"Zucker"');
      await expect(resultItem(page, "sugar").getByText(/[()]/)).toHaveCount(0);
    });
  }

  test("F15 adds no line under a possible result without matches", async ({ page }) => {
    await checkPhoto(page, okAnswer([result("hazelnut", "possible")]));

    await expectResult(page, "hazelnut", "Possible");
    await expect(page.getByText(ANY_QUOTE)).toHaveCount(0);
    const lines = (await resultItem(page, "hazelnut").innerText()).split("\n").filter((line) => line.trim() !== "");
    expect(lines).toEqual(["hazelnut", "Possible"]);
  });
});

test.describe("traces note", () => {
  test("F16 shows the note and leaves the result not found", async ({ page }) => {
    await checkPhoto(page, okAnswer([result("hazelnut", "not_found")], { traces: ["hazelnut"] }));

    await expectResult(page, "hazelnut", "Not found");
    await expect(text(page, "Note: may contain traces of hazelnut.")).toBeVisible();
    await expect(text(page, "No triggers found")).toBeVisible();
    await expect(heading(page, "Watch out")).toHaveCount(0);
    await expect(resultItems(page)).toHaveCount(1);
    await expect(page.getByText(ANY_QUOTE)).toHaveCount(0);
  });

  test("F17 joins several traces and trims them", async ({ page }) => {
    await checkPhoto(page, okAnswer([result("tomato", "not_found")], { traces: ["hazelnut", " soy "] }));

    await expectResult(page, "tomato", "Not found");
    const note = page.getByText(ANY_NOTE);
    await expect(note).toBeVisible();
    // The raw text, so that a space left around a value is noticed.
    await expect.poll(() => note.textContent()).toBe("Note: may contain traces of hazelnut, soy.");
  });

  test("F17 shows no note when every trace is blank", async ({ page }) => {
    await checkPhoto(page, okAnswer([result("tomato", "not_found")], { traces: ["", "  "] }));

    await expectResult(page, "tomato", "Not found");
    await expect(page.getByText(ANY_NOTE)).toHaveCount(0);
  });
});

test.describe("label text", () => {
  test("F18 shows the text read from the label under its heading", async ({ page }) => {
    await checkPhoto(page, okAnswer([result("tomato", "not_found")]));

    await expectResult(page, "tomato", "Not found");
    const paragraph = page.getByRole("main").getByRole("paragraph").filter({ hasText: INGREDIENTS_TEXT });
    await expect(heading(page, TEXT_HEADING)).toBeVisible();
    await expect(paragraph).toHaveText(INGREDIENTS_TEXT);
    await expectFromTopToBottom(resultItem(page, "tomato"), heading(page, TEXT_HEADING), paragraph);
    await expect(resultItems(page)).toHaveCount(1);
  });
});

test.describe("malformed details", () => {
  // The first result, its match, the trace and the text are all fine, so showing any part of the answer is noticed.
  const good = okAnswer([result("tomato", "found", match("Tomatenmark", "tomato paste"))], { traces: ["hazelnut"] });

  function withSecondMatch(broken: unknown) {
    return {
      ...good,
      results: [...good.results, { trigger: "hot pepper", verdict: "possible", matches: [broken] }],
    };
  }

  const examples: { name: string; answer: unknown }[] = [
    { name: "ingredientsText is missing", answer: { ...good, ingredientsText: undefined } },
    { name: "ingredientsText is blank", answer: { ...good, ingredientsText: "  " } },
    { name: "traces is not an array", answer: { ...good, traces: "hazelnut" } },
    { name: "a trace is not a text", answer: { ...good, traces: ["hazelnut", 5] } },
    { name: "a match is not an object", answer: withSecondMatch("Gewürze") },
    { name: "a match has an empty original", answer: withSecondMatch(match("", "spices")) },
    { name: "a match has no english", answer: withSecondMatch({ original: "Gewürze", reason: "Fake reason" }) },
  ];

  for (const { name, answer } of examples) {
    test(`F19 shows only the message when ${name}`, async ({ page }) => {
      await fakeCheckLabel(page, answerWith(answer));
      await openScanPage(page, ["tomato", "hot pepper"]);

      await choosePhoto(page);

      // Wait for the check to end in either way, so that a shown result fails here without a timeout.
      await expect(text(page, CHECKING_MESSAGE)).toHaveCount(0);
      await expect(page.getByText(NO_RESULT_MESSAGE).or(heading(page, "Watch out"))).toBeVisible();
      await expect(text(page, NO_RESULT_MESSAGE)).toBeVisible();
      await expectNoVerdict(page);
      await expectNoDetails(page);
      await expect(page.getByText(/Tomatenmark|Gewürze|hazelnut/)).toHaveCount(0);
    });
  }
});

test.describe("new photo", () => {
  test("F20 removes the old matches, note and text for a new photo", async ({ page }) => {
    let release = () => {};
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const calls = await fakeCheckLabel(page, async (route, call) => {
      if (call === 1) {
        const first = okAnswer([result("tomato", "found", match("Tomatenmark", "tomato paste"))], {
          traces: ["hazelnut"],
        });
        return answerWith(first)(route);
      }
      await released;
      return answerWith(
        { error: { code: "label_check_failed", message: "Couldn't check right now, please try again" } },
        502,
      )(route);
    });
    await openScanPage(page, ["tomato"]);
    await choosePhoto(page);
    await expect(text(page, '"Tomatenmark" (tomato paste)')).toBeVisible();
    await expect(text(page, "Note: may contain traces of hazelnut.")).toBeVisible();
    await expect(heading(page, TEXT_HEADING)).toBeVisible();
    await expect(text(page, INGREDIENTS_TEXT)).toBeVisible();

    await choosePhoto(page, await makePhoto(page, { width: 300, height: 400, name: "second.jpg" }));

    await expect(text(page, CHECKING_MESSAGE)).toBeVisible();
    await expect.poll(calls).toBe(2);
    await expectNoDetails(page);

    release();

    await expect(text(page, NO_RESULT_MESSAGE)).toBeVisible();
    await expect(text(page, "Choose another photo")).toBeVisible();
    await expectNoVerdict(page);
    await expectNoDetails(page);
  });
});

test.describe("layout", () => {
  test("F21 shows the summary, the groups, the note and the text from top to bottom", async ({ page }) => {
    await checkPhoto(
      page,
      okAnswer(
        [
          result("caffeine", "not_found"),
          result("hot pepper", "possible", match("Gewürze", "spices")),
          result("tomato", "found", match("Tomatenmark", "tomato paste")),
        ],
        { traces: ["hazelnut"] },
      ),
    );

    await expectMatchLines(page, "tomato", "Found", '"Tomatenmark" (tomato paste)');
    await expectMatchLines(page, "hot pepper", "Possible", '"Gewürze" (spices)');
    await expectResult(page, "caffeine", "Not found");
    await expect(resultItems(page)).toHaveCount(3);
    await expectFromTopToBottom(
      text(page, "1 trigger found"),
      text(page, "1 possible"),
      heading(page, "Watch out"),
      resultItem(page, "tomato"),
      resultItem(page, "hot pepper"),
      heading(page, "No match"),
      resultItem(page, "caffeine"),
      text(page, "Note: may contain traces of hazelnut."),
      heading(page, TEXT_HEADING),
      text(page, INGREDIENTS_TEXT),
    );
    await saveScreenshot(page, "details-result");
  });

  test("F22 wraps long content inside the card on a narrow screen", async ({ page }) => {
    // Single words that are wider than the card, so they must break inside the word.
    const original = "Tomatenmarkkonzentratzubereitungsgrundmischungsanteil";
    const english = "concentratedtomatopastepreparationbasemixtureportion";
    const trace = "Schalenfruchtzubereitungsrueckstandsverarbeitungsreste";
    const labelText = `Zutaten: Weizenmehl, ${original}, Gewürze, Säureregulatorzubereitungsmischungsbestandteile.`;
    await page.setViewportSize({ width: 320, height: 700 });

    await checkPhoto(
      page,
      okAnswer([result("tomato", "found", match(original, english))], {
        traces: [trace],
        ingredientsText: labelText,
      }),
    );

    const details = [
      text(page, `"${original}" (${english})`),
      text(page, `Note: may contain traces of ${trace}.`),
      heading(page, TEXT_HEADING),
      text(page, labelText),
    ];
    for (const detail of details) await expect(detail).toBeVisible();

    const widths = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      page: document.documentElement.clientWidth,
    }));
    expect(widths.content).toBeLessThanOrEqual(widths.page);
    expect(widths.page).toBeLessThanOrEqual(320);

    // The card is the innermost element that holds both the photo and the results.
    const card = page
      .getByRole("main")
      .locator("*")
      .filter({ has: page.getByRole("img", { name: PHOTO_ALT }) })
      .filter({ has: heading(page, "Watch out") })
      .last();
    const cardBox = (await card.boundingBox())!;
    expect(cardBox.x).toBeGreaterThanOrEqual(0);
    expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(320);

    for (const detail of details) {
      // The box of the text itself: an element can be narrow while its text sticks out of it.
      const box = await detail.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const { left, right, top, bottom } = range.getBoundingClientRect();
        return { left, right, top: top + window.scrollY, bottom: bottom + window.scrollY };
      });
      const cardTop = cardBox.y + (await page.evaluate(() => window.scrollY));
      const content = await detail.textContent();
      expect(box.left, `left edge of ${content}`).toBeGreaterThanOrEqual(cardBox.x);
      expect(box.right, `right edge of ${content}`).toBeLessThanOrEqual(cardBox.x + cardBox.width);
      expect(box.top, `top of ${content}`).toBeGreaterThanOrEqual(cardTop);
      expect(box.bottom, `bottom of ${content}`).toBeLessThanOrEqual(cardTop + cardBox.height);
    }
    await saveScreenshot(page, "details-narrow");
  });
});
