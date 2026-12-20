// Fake: ignores the photo and always "reads" the same label. Mistral replaces it in Story 1.1, step b.
import { normalizeText } from "./text.js";
import type { LabelReader, TriggerResult } from "./types.js";

const FOUND_TRIGGERS = ["tomato", "tomate", "domates"].map(normalizeText);
const POSSIBLE_TRIGGERS = ["hot pepper", "chili", "acı biber"].map(normalizeText);

export const readFakeLabel: LabelReader = async ({ triggers }) => ({
  status: "ok",
  ingredientsText: "Weizenmehl, Tomatenmark, Gewürze, Zucker",
  ingredients: [
    { original: "Weizenmehl", english: "wheat flour" },
    { original: "Tomatenmark", english: "tomato paste" },
    { original: "Gewürze", english: "spices" },
    { original: "Zucker", english: "sugar" },
  ],
  results: triggers.map(judgeTrigger),
  traces: ["hazelnut"],
});

function judgeTrigger(trigger: string): TriggerResult {
  const normalized = normalizeText(trigger);
  if (FOUND_TRIGGERS.includes(normalized)) {
    const match = { original: "Tomatenmark", english: "tomato paste", reason: "Made from tomatoes" };
    return { trigger, verdict: "found", matches: [match] };
  }
  if (POSSIBLE_TRIGGERS.includes(normalized)) {
    const match = { original: "Gewürze", english: "spices", reason: "Spices are not specified" };
    return { trigger, verdict: "possible", matches: [match] };
  }
  return { trigger, verdict: "not_found", matches: [] };
}
