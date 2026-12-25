import { z } from "zod";
import { containsText, containsWord, normalizeText } from "./text.js";
import type { LabelResult } from "./types.js";

export class InvalidReadingError extends Error {
  name = "InvalidReadingError";
}

const readingSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ok"),
    ingredientsText: z.string().regex(/\S/),
    ingredients: z.array(z.object({ original: z.string(), english: z.string() })).min(1),
    results: z.array(
      z.object({
        trigger: z.string(),
        verdict: z.enum(["found", "possible", "not_found"]),
        matches: z.array(z.object({ original: z.string(), english: z.string(), reason: z.string() })),
      }),
    ),
    traces: z.array(z.string()),
  }),
  z.object({
    status: z.literal("unreadable"),
    reason: z.enum(["blurry", "cut_off", "no_ingredients"]),
  }),
]);

// Error messages never include the label text or the triggers, because errors can end up in logs.
export function checkLabel(reading: unknown, triggers: string[]): LabelResult {
  const parsed = readingSchema.safeParse(reading);
  if (!parsed.success) throw new InvalidReadingError("The reading has the wrong format");

  const label = parsed.data;
  if (label.status === "unreadable") return label;

  // Every trigger must also be found below, so an equal count rules out extra and repeated ones.
  if (label.results.length !== triggers.length) {
    throw new InvalidReadingError("The number of results does not match the number of triggers");
  }

  const results = triggers.map((trigger) => {
    const result = label.results.find((item) => normalizeText(item.trigger) === normalizeText(trigger));
    if (!result) throw new InvalidReadingError("A trigger has no result");
    if ((result.verdict === "not_found") !== (result.matches.length === 0)) {
      throw new InvalidReadingError("A verdict does not fit its matches");
    }
    // Quotes that are not on the label are dropped, but a found or possible verdict needs at least one that is.
    const matches = result.matches.filter((match) => containsText(label.ingredientsText, match.original));
    if (result.verdict !== "not_found" && matches.length === 0) {
      throw new InvalidReadingError("A match is not in the label text");
    }
    // A trigger written on the label is always found, whatever the AI said.
    if (result.verdict !== "found" && containsWord(label.ingredientsText, trigger)) {
      const ingredient = label.ingredients.find(
        (item) => containsWord(item.original, trigger) && containsText(label.ingredientsText, item.original),
      );
      const match = {
        original: ingredient?.original ?? trigger,
        english: ingredient?.english ?? trigger,
        reason: "Written on the label",
      };
      return { trigger, verdict: "found" as const, matches: [match, ...matches] };
    }
    return { ...result, trigger, matches };
  });

  return { ...label, results };
}
