import { afterEach, describe, expect, it, vi } from "vitest";
import { createMistralLabelReader, DEFAULT_MODEL } from "../server/mistralLabelReader.js";
import type { LabelReader } from "../server/types.js";

const OCR_URL = "https://api.mistral.ai/v1/ocr";
const CHAT_URL = "https://api.mistral.ai/v1/chat/completions";

const apiKey = "sk-test-key-12345";
const image = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64");
const triggers = ["tomato", "süt"];
const labelText =
  "Tomatensoße. Zutaten: Weizenmehl, Tomatenmark. Ingrédients: farine de blé, concentré de tomate. Kühl lagern.";

const ingredients = [
  { original: "Weizenmehl", english: "wheat flour" },
  { original: "Tomatenmark", english: "tomato paste" },
];
const tomato = {
  trigger: "tomato",
  verdict: "found",
  matches: [{ original: "Tomatenmark", english: "tomato paste", reason: "Made from tomatoes" }],
};
const milk = { trigger: "süt", verdict: "not_found", matches: [] };

// The second list is in another language, so it is in the items but not in "ingredients".
const searchAnswer = {
  ingredientItems: ["Weizenmehl", "Tomatenmark", "farine de blé", "concentré de tomate"],
  results: [tomato, milk],
  traces: ["nuts"],
  ingredients,
};

const reading = {
  status: "ok",
  // Cut out of the OCR text: from the first item to the end of the last one.
  ingredientsText: "Weizenmehl, Tomatenmark. Ingrédients: farine de blé, concentré de tomate",
  ingredients,
  results: [tomato, milk],
  traces: ["nuts"],
};

function ocrAnswer(markdown = labelText, score = 0.95) {
  return Response.json({
    pages: [{ index: 0, markdown, confidence_scores: { average_page_confidence_score: score } }],
    model: "mistral-ocr-2512",
    usage_info: { pages_processed: 1 },
  });
}

function chatAnswer(content: string = JSON.stringify(searchAnswer), finishReason = "stop") {
  return Response.json({
    choices: [{ message: { content }, finish_reason: finishReason }],
    usage: { prompt_tokens: 4000, completion_tokens: 500 },
  });
}

// Answers by address, so each test only replaces the answer it cares about.
function stubFetch({ ocr = () => ocrAnswer(), chat = () => chatAnswer() }: { ocr?: () => Response; chat?: () => Response } = {}) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    if (input === OCR_URL) return ocr();
    if (input === CHAT_URL) return chat();
    throw new Error("Unexpected address");
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

type FetchMock = ReturnType<typeof stubFetch>;

function bodyOf(fetchMock: FetchMock, call: number) {
  return JSON.parse(String(fetchMock.mock.calls[call][1]?.body));
}

// The text of every message except the instructions.
function dataSentToSearch(fetchMock: FetchMock): string {
  const messages = bodyOf(fetchMock, 1).messages as { role: string; content: string | { text?: string }[] }[];
  return messages
    .filter((message) => message.role !== "system")
    .map(({ content }) => (typeof content === "string" ? content : content.map((part) => part.text ?? "").join("\n")))
    .join("\n");
}

const read = (readLabel: LabelReader = createMistralLabelReader({ apiKey })) =>
  readLabel({ image, triggers }, new AbortController().signal);

afterEach(() => void vi.unstubAllGlobals());

describe("requests", () => {
  it("B21 reads the photo with OCR and then searches the text", async () => {
    const fetchMock = stubFetch();
    const signal = new AbortController().signal;
    await createMistralLabelReader({ apiKey })({ image, triggers }, signal);

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([OCR_URL, CHAT_URL]);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init?.method).toBe("POST");
      expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${apiKey}`);
      expect(init?.signal).toBe(signal);
    }

    const ocr = bodyOf(fetchMock, 0);
    expect(ocr.model).toBe("mistral-ocr-2512");
    expect(ocr.document).toEqual({ type: "image_url", image_url: `data:image/jpeg;base64,${image}` });
    expect(ocr.confidence_scores_granularity).toBe("word");
    expect(String(fetchMock.mock.calls[0][1]?.body)).not.toMatch(/tomato|süt/);

    const search = bodyOf(fetchMock, 1);
    expect(search.model).toBe("ministral-8b-2512");
    const data = dataSentToSearch(fetchMock);
    expect(data).toContain(labelText);
    expect(data).toContain("tomato");
    expect(data).toContain("süt");
    const text = String(fetchMock.mock.calls[1][1]?.body);
    expect(text).not.toContain(image);
    expect(text).not.toContain("data:image");
    expect(search.response_format.type).toBe("json_schema");
    expect(search.response_format.json_schema.strict).toBe(true);
    const { schema } = search.response_format.json_schema;
    expect(schema.type).toBe("object");
    const fields = ["ingredientItems", "ingredients", "results", "traces"];
    expect(Object.keys(schema.properties).sort()).toEqual(fields);
    expect([...schema.required].sort()).toEqual(fields);
    expect(search.max_tokens).toBe(3000);
  });

  it("B22 uses the model from the options for the search only", async () => {
    const fetchMock = stubFetch();
    await read(createMistralLabelReader({ apiKey, model: "ministral-14b-2512" }));
    expect(DEFAULT_MODEL).toBe("ministral-8b-2512");
    expect(bodyOf(fetchMock, 0).model).toBe("mistral-ocr-2512");
    expect(bodyOf(fetchMock, 1).model).toBe("ministral-14b-2512");
  });
});

describe("valid answer", () => {
  it("B23 returns the reading and reports the usage of both calls", async () => {
    stubFetch();
    const onUsage = vi.fn();
    expect(await read(createMistralLabelReader({ apiKey, onUsage }))).toEqual(reading);
    expect(onUsage.mock.calls).toEqual([
      [{ model: "mistral-ocr-2512", promptTokens: 0, completionTokens: 0, pages: 1 }],
      [{ model: "ministral-8b-2512", promptTokens: 4000, completionTokens: 500, pages: 0 }],
    ]);
  });
});

describe("unreadable photo", () => {
  it.each<[string, string, number, "blurry" | "cut_off" | "no_ingredients"]>([
    ["a score of 0.79", labelText, 0.79, "blurry"],
    ["empty text", "", 0.95, "no_ingredients"],
    ["only an image line", "![img-0.jpeg](img-0.jpeg)", 0.95, "no_ingredients"],
    ["text ending with a comma", "Zutaten: Weizenmehl, Salz,", 0.95, "cut_off"],
    ["text ending with a hyphen", "Zutaten: Weizenmehl, Toma-", 0.95, "cut_off"],
    ["text ending with an open parenthesis", "Zutaten: Weizenmehl, Gewürze (", 0.95, "cut_off"],
    ["empty text and a score of 0.5", "", 0.5, "no_ingredients"],
    ["text ending with a comma and a score of 0.5", "Zutaten: Weizenmehl, Salz,", 0.5, "blurry"],
    ["text ending with an en dash", "Zutaten: Weizenmehl, Toma\u2013", 0.95, "cut_off"],
    ["text ending with a U+2010 hyphen", "Zutaten: Weizenmehl, Toma\u2010", 0.95, "cut_off"],
  ])("B39 stops after OCR for %s", async (_name, markdown, score, reason) => {
    const fetchMock = stubFetch({ ocr: () => ocrAnswer(markdown, score) });
    const onUsage = vi.fn();
    expect(await read(createMistralLabelReader({ apiKey, onUsage }))).toEqual({ status: "unreadable", reason });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(onUsage).toHaveBeenCalledOnce();
  });

  it("B40 searches when the score is exactly 0.8", async () => {
    const fetchMock = stubFetch({ ocr: () => ocrAnswer(labelText, 0.8) });
    expect(await read()).toEqual(reading);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("B41 answers no_ingredients when the label has no list", async () => {
    stubFetch({ chat: () => chatAnswer(JSON.stringify({ ...searchAnswer, ingredientItems: [], ingredients: [] })) });
    expect(await read()).toEqual({ status: "unreadable", reason: "no_ingredients" });
  });
});

describe("ingredient text", () => {
  const cakes = "Lezzetli Kekler. Zutaten: Weizenmehl, Milch, Salz. Frei von Soja.";

  it.each<[string, string, string[], string]>([
    ["a skipped middle item", cakes, ["Weizenmehl", "Salz"], "Weizenmehl, Milch, Salz"],
    ["an invented item and another letter case", cakes, ["weizenmehl", "Kakao", "SALZ"], "Weizenmehl, Milch, Salz"],
    ["a repeated item", "Zucker, Milch, Zucker", ["Zucker", "Zucker"], "Zucker, Milch, Zucker"],
    ["an item inside a longer word", "Haferdrink. Zutaten: Wasser, Hafer, Salz.", ["Hafer", "Salz"], "Hafer, Salz"],
    [
      "a word split at a line end",
      "Mehl, Speisefett-\nsäuren. Kühl lagern.",
      ["Mehl", "Speisefettsäuren"],
      "Mehl, Speisefett-\nsäuren",
    ],
  ])("B44 cuts the ingredient text out of the OCR text with %s", async (_name, markdown, ingredientItems, expected) => {
    stubFetch({
      ocr: () => ocrAnswer(markdown),
      chat: () => chatAnswer(JSON.stringify({ ...searchAnswer, ingredientItems })),
    });
    expect(await read()).toMatchObject({ status: "ok", ingredientsText: expected });
  });

  it.each<[string, string, string[], string]>([
    [
      "a space before a percent sign",
      "Zutaten: Tomatenmark 35 %, Zucker, Salz. Kühl lagern.",
      ["Tomatenmark 35%", "Zucker", "Salz"],
      "Tomatenmark 35 %, Zucker, Salz",
    ],
    [
      "a colon inside an item",
      "Sauce. Zutaten: Zucker, Emulgator: Lecithine (Soja). Kühl lagern.",
      ["Zucker", "Emulgator Lecithine (Soja)"],
      "Zucker, Emulgator: Lecithine (Soja)",
    ],
    [
      "a last item ending with a sign",
      "Zutaten: Zucker, Kakao 35 %. Kühl lagern.",
      ["Zucker", "Kakao 35%"],
      "Zucker, Kakao 35 %",
    ],
    [
      "an item that is also the end of an earlier word",
      "Hafer-Drink-Pulver. Zutaten: Rohrzucker, Zucker, Salz.",
      ["Zucker", "Salz"],
      "Zucker, Salz",
    ],
  ])("B49 matches items by letters and numbers with %s", async (_name, markdown, ingredientItems, expected) => {
    stubFetch({
      ocr: () => ocrAnswer(markdown),
      chat: () => chatAnswer(JSON.stringify({ ...searchAnswer, ingredientItems })),
    });
    expect(await read()).toMatchObject({ status: "ok", ingredientsText: expected });
  });

  const sauce = "Sauce. Zutaten: Tomatenmark, Zucker, Salz. Kühl lagern.";

  it.each<[string, string[], string]>([
    ["the first item", ["Tomatemark", "Zucker", "Salz"], "Sauce. Zutaten: Tomatenmark, Zucker, Salz"],
    ["the last item", ["Tomatenmark", "Zucker", "Saltz"], "Tomatenmark, Zucker, Salz. Kühl lagern."],
    ["both end items", ["Tomatemark", "Zucker", "Saltz"], sauce],
  ])("B50 keeps the end of the OCR text when it cannot find %s", async (_name, ingredientItems, expected) => {
    stubFetch({
      ocr: () => ocrAnswer(sauce),
      chat: () => chatAnswer(JSON.stringify({ ...searchAnswer, ingredientItems })),
    });
    expect(await read()).toMatchObject({ status: "ok", ingredientsText: expected });
  });

  it("B45 throws a clean error when no item is in the text", async () => {
    const fetchMock = stubFetch({
      chat: () => chatAnswer(JSON.stringify({ ...searchAnswer, ingredientItems: ["Kakao", "Honig"] })),
    });
    const error = await read().then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Error);
    const { name, message } = error as Error;
    expect(`${name} ${message}`).not.toMatch(/sk-test-key-12345|tomat|süt|Weizen|Zutaten|farine|lagern/i);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("repeated results", () => {
  const first = tomato;
  const sameVerdict = { ...tomato, matches: [{ original: "concentré de tomate", english: "tomato paste", reason: "Tomatoes" }] };
  const otherVerdict = { trigger: "tomato", verdict: "not_found", matches: [] };

  it.each([
    ["the same verdict", sameVerdict, [first, milk]],
    ["a different verdict", otherVerdict, [first, otherVerdict, milk]],
  ])("B42 handles a trigger answered twice with %s", async (_name, second, expected) => {
    stubFetch({ chat: () => chatAnswer(JSON.stringify({ ...searchAnswer, results: [first, second, milk] })) });
    expect(await read()).toMatchObject({ status: "ok", results: expected });
  });
});

describe("markdown", () => {
  it("B43 removes markdown marks and image lines before the search", async () => {
    const markdown = "# Zutaten\n\nWeizenmehl, **Milch**, Salz\n\n![img-0.jpeg](img-0.jpeg)";
    const fetchMock = stubFetch({ ocr: () => ocrAnswer(markdown) });
    await read();
    const data = dataSentToSearch(fetchMock);
    expect(data).toContain("Zutaten");
    expect(data).toContain("Milch");
    expect(data).toContain("Salz");
    expect(data).not.toMatch(/#|\*\*|!\[|img-0/);
  });
});

describe("tables", () => {
  // The spec does not say which white space is left between the cells.
  const singleSpaced = (text: string) => text.replace(/\s+/g, " ").trim();

  it("B52 removes table marks before the search and from the ingredient text", async () => {
    // OCR reads a label with one language under another as a table. The NL row has no spaces around the pipes.
    const markdown = [
      "| EN | Ingredients: Tomato, Salt. |",
      "| --- | --- |",
      "| DE | Zutaten: Tomaten, Salz. |",
      "| FR | Ingrédients: Tomate, Sel. |",
      "|NL|Ingrediënten: Tomaten, Zout.|",
      "| RO | Ingrediente: Rosii, Sare. |",
    ].join("\n");
    const ingredientItems = ["Tomato", "Salt", "Tomaten", "Salz", "Tomate", "Sel", "Tomaten", "Zout", "Rosii", "Sare"];
    const fetchMock = stubFetch({
      ocr: () => ocrAnswer(markdown),
      chat: () => chatAnswer(JSON.stringify({ ...searchAnswer, ingredientItems })),
    });
    const result = await read();

    const { labelText: searched } = JSON.parse(dataSentToSearch(fetchMock)) as { labelText: string };
    expect(searched).not.toMatch(/\||---/);
    expect(singleSpaced(searched)).toBe(
      "EN Ingredients: Tomato, Salt. DE Zutaten: Tomaten, Salz. FR Ingrédients: Tomate, Sel. " +
        "NL Ingrediënten: Tomaten, Zout. RO Ingrediente: Rosii, Sare.",
    );

    expect(result).toMatchObject({ status: "ok" });
    const { ingredientsText } = result as { ingredientsText: string };
    expect(ingredientsText).not.toMatch(/\||---/);
    expect(singleSpaced(ingredientsText)).toBe(
      "Tomato, Salt. DE Zutaten: Tomaten, Salz. FR Ingrédients: Tomate, Sel. " +
        "NL Ingrediënten: Tomaten, Zout. RO Ingrediente: Rosii, Sare",
    );
  });

  it("B53 answers cut_off without a search when the last table cell ends with a comma", async () => {
    const markdown = [
      "| EN | Ingredients: Tomato, Salt. |",
      "| --- | --- |",
      "| DE | Zutaten: Tomaten, Salz, |",
    ].join("\n");
    // The items are in the text, so a search would give a normal result.
    const ingredientItems = ["Tomato", "Salt", "Tomaten", "Salz"];
    const fetchMock = stubFetch({
      ocr: () => ocrAnswer(markdown),
      chat: () => chatAnswer(JSON.stringify({ ...searchAnswer, ingredientItems })),
    });
    expect(await read()).toEqual({ status: "unreadable", reason: "cut_off" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

describe("failures", () => {
  it.each([[""], [undefined]])("B24 throws without calling Mistral when the key is %j", async (key) => {
    const fetchMock = stubFetch();
    await expect(read(createMistralLabelReader({ apiKey: key }))).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  const secret = `${apiKey} tomato Weizenmehl`;
  const errorStatus = (status: number) => () => new Response(`error ${secret}`, { status });
  const pagesAnswer = (pages: unknown[]) => () =>
    Response.json({ pages, model: "mistral-ocr-2512", usage_info: { pages_processed: 1 } });
  const scoredPage = (index: number, score: number) => ({
    index,
    markdown: labelText,
    confidence_scores: { average_page_confidence_score: score },
  });
  // JSON.parse quotes the first characters of the body in its message, so the body starts with label text.
  const notJson = `Weizenmehl tomato ${apiKey}`;
  // The search was answered with 2xx, so it is paid for and reported even though it is cut off.
  const bothCalls = [
    [{ model: "mistral-ocr-2512", promptTokens: 0, completionTokens: 0, pages: 1 }],
    [{ model: "ministral-8b-2512", promptTokens: 4000, completionTokens: 500, pages: 0 }],
  ];
  // JSON.stringify leaves out undefined fields.
  const withoutItems = { ...searchAnswer, ingredientItems: undefined };

  it.each<[string, Parameters<typeof stubFetch>[0], number, unknown[]?]>([
    ["OCR status 401", { ocr: errorStatus(401) }, 1],
    ["OCR status 429", { ocr: errorStatus(429) }, 1],
    ["OCR status 500", { ocr: errorStatus(500) }, 1],
    ["an OCR answer that is not JSON", { ocr: () => new Response(notJson) }, 1],
    ["an OCR answer without a page", { ocr: pagesAnswer([]) }, 1],
    ["an OCR answer with two pages", { ocr: pagesAnswer([scoredPage(0, 0.95), scoredPage(1, 0.95)]) }, 1],
    ["an OCR answer without a confidence score", { ocr: pagesAnswer([{ index: 0, markdown: labelText }]) }, 1],
    ["an OCR answer with a confidence score of 43", { ocr: pagesAnswer([scoredPage(0, 43)]) }, 1],
    ["search status 500", { chat: errorStatus(500) }, 2],
    ["finish_reason length", { chat: () => chatAnswer(JSON.stringify(searchAnswer), "length") }, 2, bothCalls],
    ["search content that is not JSON", { chat: () => chatAnswer(notJson) }, 2],
    ["a missing ingredientItems", { chat: () => chatAnswer(JSON.stringify(withoutItems)) }, 2],
  ])("B25 throws a clean error for %s", async (_name, answers, calls, usage) => {
    const fetchMock = stubFetch(answers);
    const onUsage = vi.fn();
    const error = await read(createMistralLabelReader({ apiKey, onUsage })).then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Error);
    const { name, message } = error as Error;
    expect(`${name} ${message}`).not.toMatch(/sk-test-key-12345|tomato|süt|Weizen/i);
    expect(fetchMock).toHaveBeenCalledTimes(calls);
    if (usage) expect(onUsage.mock.calls).toEqual(usage);
  });
});
