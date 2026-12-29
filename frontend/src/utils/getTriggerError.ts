import { normalizeText } from "../../server/text";

// The same limits as the request schema of /api/check-label.
const MAX_LENGTH = 50;
const MAX_TRIGGERS = 30;

// The first rule that applies wins, so the order matters.
export function getTriggerError(value: string, savedTriggers: string[]): string | undefined {
  const trigger = value.trim();
  if (trigger === "") return "Please enter a trigger ingredient.";
  if (!/[\p{L}\p{N}]/u.test(trigger)) return "A trigger needs at least one letter or number.";
  if (trigger.length > MAX_LENGTH) return "Keep it to 50 characters or fewer.";

  const normalized = normalizeText(trigger);
  if (savedTriggers.some((saved) => normalizeText(saved) === normalized)) return "You've already added this trigger.";

  if (savedTriggers.length >= MAX_TRIGGERS) return "You can have up to 30 triggers. Remove one to add another.";
  return undefined;
}
