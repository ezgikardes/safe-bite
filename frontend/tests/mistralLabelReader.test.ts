import { afterEach, describe, expect, it, vi } from "vitest";
import { createMistralLabelReader, DEFAULT_MODEL } from "../server/mistralLabelReader.js";
import type { LabelReader } from "../server/types.js";

const apiKey = "sk-test-key-12345";
const image = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64");
const triggers = ["tomato", "süt"];

const reading = {
  status: "ok",
  ingredientsText: "Weizenmehl, Tomatenmark",
  ingredients: [
    { original: "Weizenmehl", english: "wheat flour" },
    { original: "Tomatenmark", english: "tomato paste" },
  ],
  results: [
    { trigger: "tomato", verdict: "found", matches: [{ original: "Tomatenmark", english: "tomato paste", reason: "Made from tomatoes" }] },
    { trigger: "süt", verdict: "not_found", matches: [] },
  ],
  traces: [],
};

// Mistral wraps the reading with the answer to "do ingredient lines leave the photo?".
function wrapped(value: unknown, linesLeavePhoto: unknown = false) {
  return JSON.stringify({ linesLeavePhoto, reading: value });
}

function mistralAnswer(content: string, finishReason = "stop") {
  return Response.json({
    choices: [{ message: { content }, finish_reason: finishReason }],
    usage: { prompt_tokens: 4000, completion_tokens: 500 },
  });
}

function stubFetch(answer: () => Response = () => mistralAnswer(wrapped(reading))) {
  const fetchMock = vi.fn<typeof fetch>(async () => answer());
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => void vi.unstubAllGlobals());

describe("request", () => {
  it("B21 sends the photo and triggers to Mistral", async () => {
    const fetchMock = stubFetch();
    const signal = new AbortController().signal;
    const sentTriggers = ["zz-test-trigger", "süt"];
    await createMistralLabelReader({ apiKey })({ image, triggers: sentTriggers }, signal);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.mistral.ai/v1/chat/completions");
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe(`Bearer ${apiKey}`);
    const text = String(init?.body);
    const body = JSON.parse(text);
    expect(body.model).toBe("ministral-8b-2512");
    expect(text).toContain(`data:image/jpeg;base64,${image}`);
    expect(text).toContain("zz-test-trigger");
    expect(text).toContain("süt");
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.strict).toBe(true);
    const { schema } = body.response_format.json_schema;
    expect(schema.type).toBe("object");
    expect(Object.keys(schema.properties)).toEqual(["linesLeavePhoto", "reading"]);
    expect(schema.properties.linesLeavePhoto.type).toBe("boolean");
    expect([...schema.required].sort()).toEqual(["linesLeavePhoto", "reading"]);
    expect(body.max_tokens).toBe(1500);
    expect(init?.signal).toBe(signal);
  });

  it("B22 uses the model from the options", async () => {
    const fetchMock = stubFetch();
    await createMistralLabelReader({ apiKey, model: "ministral-14b-2512" })({ image, triggers }, new AbortController().signal);
    expect(DEFAULT_MODEL).toBe("ministral-8b-2512");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).model).toBe("ministral-14b-2512");
  });
});

describe("valid answer", () => {
  it("B23 returns the parsed JSON and reports token counts", async () => {
    stubFetch();
    const onUsage = vi.fn();
    const result = await createMistralLabelReader({ apiKey, onUsage })({ image, triggers }, new AbortController().signal);
    expect(result).toEqual(reading);
    expect(onUsage).toHaveBeenCalledWith({ promptTokens: 4000, completionTokens: 500 });
  });
});

describe("cut off photo", () => {
  const read = (onUsage?: () => void) =>
    createMistralLabelReader({ apiKey, onUsage })({ image, triggers }, new AbortController().signal);

  it("B39 answers cut_off when ingredient lines leave the photo", async () => {
    stubFetch(() => mistralAnswer(wrapped(reading, true)));
    const onUsage = vi.fn();
    expect(await read(onUsage)).toEqual({ status: "unreadable", reason: "cut_off" });
    expect(onUsage).toHaveBeenCalledWith({ promptTokens: 4000, completionTokens: 500 });
  });

  it("B40 keeps the reason of an already unreadable reading", async () => {
    stubFetch(() => mistralAnswer(wrapped({ status: "unreadable", reason: "blurry" }, true)));
    expect(await read()).toEqual({ status: "unreadable", reason: "blurry" });
  });
});

describe("failures", () => {
  const read = (readLabel: LabelReader) => readLabel({ image, triggers }, new AbortController().signal);

  it.each([[""], [undefined]])("B24 throws without calling Mistral when the key is %j", async (key) => {
    const fetchMock = stubFetch();
    await expect(read(createMistralLabelReader({ apiKey: key }))).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each<[string, () => Response]>([
    ["status 401", () => new Response(`bad key ${apiKey} tomato`, { status: 401 })],
    ["status 429", () => new Response(`limit ${apiKey} tomato`, { status: 429 })],
    ["status 500", () => new Response(`oops ${apiKey} tomato`, { status: 500 })],
    ["finish_reason length", () => mistralAnswer(wrapped(reading), "length")],
    ["content that is not JSON", () => mistralAnswer(`not json tomato ${apiKey}`)],
    ["a missing linesLeavePhoto", () => mistralAnswer(JSON.stringify({ reading }))],
    ["linesLeavePhoto given as text", () => mistralAnswer(wrapped(reading, "true"))],
  ])("B25 throws a clean error for %s", async (_name, answer) => {
    stubFetch(answer);
    const error = await read(createMistralLabelReader({ apiKey })).then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Error);
    const { name, message } = error as Error;
    expect(`${name} ${message}`).not.toMatch(/sk-test-key-12345|tomato|süt/);
  });
});
