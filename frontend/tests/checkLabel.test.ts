import { describe, expect, it } from "vitest";
import { checkLabel, InvalidReadingError } from "../server/checkLabel.js";

const tomatoMatch = { original: "Tomatenmark", english: "tomato paste", reason: "Made from tomatoes" };
const spiceMatch = { original: "Gewürze", english: "spices", reason: "Spices are not specified" };

function reading(results: unknown[], changes: object = {}) {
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
    ...changes,
  };
}

const notFound = (trigger: string) => ({ trigger, verdict: "not_found", matches: [] });

describe("valid readings", () => {
  it("B6 returns found, possible and not_found in the order of the request", () => {
    const answer = reading([
      notFound("caffeine"),
      { trigger: "hot pepper", verdict: "possible", matches: [spiceMatch] },
      { trigger: "tomato", verdict: "found", matches: [tomatoMatch] },
    ]);
    expect(checkLabel(answer, ["tomato", "hot pepper", "caffeine"])).toEqual(
      reading([
        { trigger: "tomato", verdict: "found", matches: [tomatoMatch] },
        { trigger: "hot pepper", verdict: "possible", matches: [spiceMatch] },
        notFound("caffeine"),
      ]),
    );
  });

  it("B7 keeps not_found when the ingredient is only a trace", () => {
    const answer = reading([notFound("hazelnut")], { traces: ["hazelnut"] });
    expect(checkLabel(answer, ["hazelnut"])).toMatchObject({
      results: [notFound("hazelnut")],
      traces: ["hazelnut"],
    });
  });

  it.each(["blurry", "cut_off", "no_ingredients"])("B8 passes on unreadable: %s", (reason) => {
    expect(checkLabel({ status: "unreadable", reason }, ["tomato"])).toEqual({ status: "unreadable", reason });
  });
});

describe("trigger written on the label", () => {
  const sugar = { original: "Zucker", english: "sugar", reason: "Written on the label" };

  it("B9 turns not_found into found", () => {
    expect(checkLabel(reading([notFound("zucker")]), ["zucker"])).toMatchObject({
      results: [{ trigger: "zucker", verdict: "found", matches: [sugar] }],
    });
  });

  it("B10 turns possible into found and keeps the AI match", () => {
    const answer = reading([{ trigger: "zucker", verdict: "possible", matches: [spiceMatch] }]);
    expect(checkLabel(answer, ["zucker"])).toMatchObject({
      results: [{ trigger: "zucker", verdict: "found", matches: [sugar, spiceMatch] }],
    });
  });

  it("B11 works when the ingredient list misses the word", () => {
    const answer = reading([notFound("zucker")], { ingredients: [{ original: "Gewürze", english: "spices" }] });
    expect(checkLabel(answer, ["zucker"])).toMatchObject({
      results: [
        { verdict: "found", matches: [{ original: "zucker", english: "zucker", reason: "Written on the label" }] },
      ],
    });
  });
});

describe("invalid readings", () => {
  it.each([
    ["not an object", "sorry, I cannot read this"],
    ["empty ingredients", reading([notFound("tomato")], { ingredients: [] })],
    ["empty text", reading([notFound("tomato")], { ingredientsText: " " })],
    ["a missing trigger", reading([])],
    ["a trigger answered twice", reading([notFound("tomato"), notFound("tomato")])],
    ["an unknown trigger", reading([notFound("tomato"), notFound("milk")])],
    ["found without a match", reading([{ trigger: "tomato", verdict: "found", matches: [] }])],
    ["possible without a match", reading([{ trigger: "tomato", verdict: "possible", matches: [] }])],
    ["not_found with a match", reading([{ trigger: "tomato", verdict: "not_found", matches: [tomatoMatch] }])],
  ])("B12 rejects %s", (_name, answer) => {
    expect(() => checkLabel(answer, ["tomato"])).toThrow(InvalidReadingError);
  });
});

describe("split words on the label", () => {
  it("B33 accepts a match that joins a split word and keeps the label text", () => {
    const ingredientsText = "Sonnenblumenöl, getrockne- te Tomaten*, Salz";
    const match = { original: "getrocknete Tomaten*", english: "dried tomatoes", reason: "Made from tomatoes" };
    const answer = reading([{ trigger: "tomato", verdict: "found", matches: [match] }], {
      ingredientsText,
      ingredients: [{ original: "getrocknete Tomaten*", english: "dried tomatoes" }],
    });
    expect(checkLabel(answer, ["tomato"])).toMatchObject({
      status: "ok",
      ingredientsText,
      results: [{ trigger: "tomato", verdict: "found", matches: [match] }],
    });
  });

  it("B34 finds a split word that the AI missed", () => {
    const answer = reading([notFound("Paprikapulver")], {
      ingredientsText: "Salz, Paprika- pulver scharf",
      ingredients: [{ original: "Salz", english: "salt" }],
    });
    expect(checkLabel(answer, ["Paprikapulver"])).toMatchObject({
      results: [{ trigger: "Paprikapulver", verdict: "found", matches: [{ reason: "Written on the label" }] }],
    });
  });
});

describe("quotes that are not on the label", () => {
  const madeUpMatch = { ...spiceMatch, original: "Gewürze (Chili, ...)" };

  it("B35 drops only the quote that is not on the label", () => {
    const answer = reading([
      { trigger: "hot pepper", verdict: "possible", matches: [spiceMatch, madeUpMatch] },
      { trigger: "tomato", verdict: "found", matches: [tomatoMatch] },
    ]);
    expect(checkLabel(answer, ["hot pepper", "tomato"])).toEqual(
      reading([
        { trigger: "hot pepper", verdict: "possible", matches: [spiceMatch] },
        { trigger: "tomato", verdict: "found", matches: [tomatoMatch] },
      ]),
    );
  });

  it("B36 rejects not_found with a quote that is not on the label", () => {
    const match = { ...tomatoMatch, original: "Ketchup" };
    const answer = reading([{ trigger: "tomato", verdict: "not_found", matches: [match] }]);
    expect(() => checkLabel(answer, ["tomato"])).toThrow(InvalidReadingError);
  });

  it.each(["possible", "found"])("B47 returns possible without matches when no quote of %s is on the label", (verdict) => {
    const traceMatch = {
      original: "Kann Spuren von Haselnüssen enthalten",
      english: "may contain traces of hazelnuts",
      reason: "Mentions hazelnuts",
    };
    const tomato = { trigger: "tomato", verdict: "found", matches: [tomatoMatch] };
    const answer = reading([{ trigger: "hazelnut", verdict, matches: [traceMatch] }, tomato], {
      traces: ["hazelnut"],
    });
    expect(checkLabel(answer, ["hazelnut", "tomato"])).toEqual(
      reading([{ trigger: "hazelnut", verdict: "possible", matches: [] }, tomato], { traces: ["hazelnut"] }),
    );
  });

  it.each(["possible", "found"])("B48 finds a written trigger when no quote of %s is on the label", (verdict) => {
    const match = { ...tomatoMatch, original: "Ketchup" };
    const answer = reading([{ trigger: "zucker", verdict, matches: [match] }]);
    expect(checkLabel(answer, ["zucker"])).toMatchObject({
      results: [
        {
          trigger: "zucker",
          verdict: "found",
          matches: [{ original: "Zucker", english: "sugar", reason: "Written on the label" }],
        },
      ],
    });
  });
});
