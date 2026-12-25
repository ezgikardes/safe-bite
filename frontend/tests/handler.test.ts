import { inspect } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCheckLabelHandler } from "../server/handler.js";
import { createMistralLabelReader } from "../server/mistralLabelReader.js";
import type { LabelReader } from "../server/types.js";

const image = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64");

const reader: LabelReader = async ({ triggers }) => ({
  status: "ok",
  ingredientsText: "Weizenmehl",
  ingredients: [{ original: "Weizenmehl", english: "wheat flour" }],
  results: triggers.map((trigger) => ({ trigger, verdict: "not_found", matches: [] })),
  traces: [],
});

function post(body: unknown, readLabel = reader, options?: { timeoutMs?: number }) {
  const request = new Request("http://localhost/api/check-label", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return createCheckLabelHandler(readLabel, options)(request);
}

describe("requests", () => {
  it("B13 returns the checked label", async () => {
    const response = await post({ image, triggers: ["tomato"] });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      results: [{ trigger: "tomato", verdict: "not_found" }],
    });
  });

  it("B14 trims triggers and removes duplicates", async () => {
    const response = await post({ image, triggers: ["Tomato ", "tomato", "milk"] });
    const body = (await response.json()) as { results: { trigger: string }[] };
    expect(body.results.map((r) => r.trigger)).toEqual(["Tomato", "milk"]);
  });

  it("B15 accepts only POST", async () => {
    const response = await createCheckLabelHandler(reader)(new Request("http://localhost/api/check-label"));
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
  });

  it.each([
    ["broken JSON", "{"],
    ["no image", { triggers: ["tomato"] }],
    ["an image that is not JPEG", { image: Buffer.from("hello").toString("base64"), triggers: ["tomato"] }],
    ["no triggers", { image, triggers: [] }],
    ["an empty trigger", { image, triggers: [" "] }],
    ["a trigger over 50 characters", { image, triggers: ["a".repeat(51)] }],
    ["more than 30 triggers", { image, triggers: Array.from({ length: 31 }, (_, i) => `t${i}`) }],
  ])("B16 rejects %s with 400", async (_name, body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "invalid_request" } });
  });

  it("B17 rejects a body over 4 MB with 413", async () => {
    const response = await post("a".repeat(4_000_001));
    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ error: { code: "too_large" } });
  });
});

describe("AI failures", () => {
  const log = vi.spyOn(console, "error");
  beforeEach(() => void log.mockReset().mockImplementation(() => {}));
  afterEach(() => void log.mockReset());

  const message = "Couldn't check right now, please try again";
  // JSON.stringify turns an Error into {}, so a logged error message would go unnoticed.
  const logged = () => inspect(log.mock.calls, { depth: null });

  it.each<[string, LabelReader]>([
    ["the AI call fails", async () => { throw new Error("secret label text"); }],
    ["the AI answer is invalid", async () => ({ status: "ok" })],
  ])("B18 returns 502 when %s", async (_name, readLabel) => {
    const response = await post({ image, triggers: ["tomato"] }, readLabel);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: { code: "label_check_failed", message } });
    expect(log).toHaveBeenCalledOnce();
    expect(logged()).not.toMatch(/secret label text|tomato/);
  });

  it("B19 returns 504 and cancels the call when the AI does not answer", async () => {
    let signal: AbortSignal | undefined;
    const silent: LabelReader = (_request, s) => {
      signal = s;
      return new Promise(() => {});
    };
    const response = await post({ image, triggers: ["tomato"] }, silent, { timeoutMs: 20 });
    expect(response.status).toBe(504);
    expect(await response.json()).toEqual({ error: { code: "timeout", message } });
    expect(signal?.aborted).toBe(true);
    expect(log).toHaveBeenCalledOnce();
    expect(logged()).not.toMatch(/tomato/);
  });
});

describe("Mistral reader", () => {
  const apiKey = "sk-test-key-12345";
  const log = vi.spyOn(console, "error");
  beforeEach(() => void log.mockReset().mockImplementation(() => {}));
  afterEach(() => {
    log.mockReset();
    vi.unstubAllGlobals();
  });

  const searchAnswer = {
    ingredientItems: ["Tomato", "Salt"],
    results: [
      { trigger: "tomato", verdict: "possible", matches: [{ original: "Tomato", english: "tomato", reason: "Maybe" }] },
    ],
    traces: [],
    ingredients: [
      { original: "Tomato", english: "tomato" },
      { original: "Salt", english: "salt" },
    ],
  };

  function readWithMistral() {
    return createCheckLabelHandler(createMistralLabelReader({ apiKey }));
  }

  function send(triggers = ["tomato"]) {
    const request = new Request("http://localhost/api/check-label", {
      method: "POST",
      body: JSON.stringify({ image, triggers }),
    });
    return readWithMistral()(request);
  }

  function stubMistral(markdown: string, answer: unknown) {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async (input) => {
        if (input === "https://api.mistral.ai/v1/ocr") {
          return Response.json({
            pages: [{ index: 0, markdown, confidence_scores: { average_page_confidence_score: 0.95 } }],
            model: "mistral-ocr-2512",
            usage_info: { pages_processed: 1 },
          });
        }
        return Response.json({
          choices: [{ message: { content: JSON.stringify(answer) }, finish_reason: "stop" }],
          usage: { prompt_tokens: 10, completion_tokens: 10 },
        });
      }),
    );
  }

  it("B26 turns a word written on the label into found", async () => {
    stubMistral("Tomato, Salt", searchAnswer);
    const response = await send();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      results: [{ trigger: "tomato", verdict: "found" }],
    });
  });

  it("B46 finds a word written on the label when the model skips its ingredient", async () => {
    stubMistral("Lezzetli Kekler. Zutaten: Weizenmehl, Milch, Salz. Frei von Soja.", {
      ingredientItems: ["Weizenmehl", "Salz"],
      results: [
        { trigger: "Milch", verdict: "not_found", matches: [] },
        { trigger: "Soja", verdict: "not_found", matches: [] },
      ],
      traces: [],
      ingredients: [
        { original: "Weizenmehl", english: "wheat flour" },
        { original: "Salz", english: "salt" },
      ],
    });
    const response = await send(["Milch", "Soja"]);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      results: [
        { trigger: "Milch", verdict: "found", matches: [{ reason: "Written on the label" }] },
        { trigger: "Soja", verdict: "not_found", matches: [] },
      ],
    });
  });

  it("B51 finds a word at the end of the list when the model rewrites and misses it", async () => {
    stubMistral("Sauce. Zutaten: Tomatenmark, Zucker, Salz. Kühl lagern.", {
      ingredientItems: ["Tomatemark", "Zucker", "Salz"],
      results: [{ trigger: "Tomatenmark", verdict: "not_found", matches: [] }],
      traces: [],
      ingredients: [
        { original: "Tomatemark", english: "tomato paste" },
        { original: "Zucker", english: "sugar" },
        { original: "Salz", english: "salt" },
      ],
    });
    const response = await send(["Tomatenmark"]);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      results: [{ trigger: "Tomatenmark", verdict: "found", matches: [{ reason: "Written on the label" }] }],
    });
  });

  it("B27 returns 502 when Mistral fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(`error ${apiKey} tomato`, { status: 500 })));
    const response = await send();
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ error: { code: "label_check_failed" } });
    expect(log).toHaveBeenCalledOnce();
    expect(inspect(log.mock.calls, { depth: null })).not.toMatch(/sk-test-key-12345|tomato/);
  });
});
