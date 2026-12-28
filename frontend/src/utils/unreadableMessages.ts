import type { LabelResult } from "../../server/types";

export type UnreadableReason = Extract<LabelResult, { status: "unreadable" }>["reason"];

export const UNREADABLE_MESSAGES: Record<UnreadableReason, { title: string; advice: string }> = {
  blurry: {
    title: "We couldn't read this photo clearly",
    advice: "Hold your phone steady, get close and make sure the whole ingredients list is in the photo.",
  },
  cut_off: {
    title: "Part of the ingredients list is missing",
    advice: "Take a photo that shows the whole list, from the first ingredient to the last.",
  },
  no_ingredients: {
    title: "No ingredients list found",
    advice: "Take a photo of the ingredients list, often on the back of the pack. Get close so the text is sharp.",
  },
};

// Own keys only: a reason such as "toString" must not count as known.
export function isUnreadableReason(value: unknown): value is UnreadableReason {
  return typeof value === "string" && Object.hasOwn(UNREADABLE_MESSAGES, value);
}
