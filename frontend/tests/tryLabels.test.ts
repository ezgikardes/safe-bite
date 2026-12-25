import { describe, expect, it } from "vitest";
import { checkCallLimit, estimateCostCents } from "../scripts/usage.js";

describe("cost", () => {
  it.each<[string, number | "unknown"]>([
    ["ministral-3b-2512", 0.045],
    ["ministral-8b-2512", 0.0675],
    ["ministral-14b-2512", 0.09],
    ["some-other-model", "unknown"],
  ])("B29 estimates the cost for %s", (model, expected) => {
    const cents = estimateCostCents(model, 4000, 500);
    if (expected === "unknown") expect(cents).toBe("unknown");
    else expect(cents).toBeCloseTo(expected, 6);
  });
});

describe("call limit", () => {
  it.each<[number, number, { allowed: true } | { allowed: false; remaining: number }]>([
    [140, 10, { allowed: true }],
    [140, 11, { allowed: false, remaining: 10 }],
    [0, 0, { allowed: true }],
  ])("B30 checks %i previous calls and %i photos", (previous, photos, expected) => {
    expect(checkCallLimit(previous, photos)).toEqual(expected);
  });
});
