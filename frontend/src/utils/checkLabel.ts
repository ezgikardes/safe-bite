import type { LabelRequest, LabelResult, Match, TriggerResult, Verdict } from "../../server/types";
import { isUnreadableReason, type UnreadableReason } from "./unreadableMessages";

export type CheckedLabel = Pick<Extract<LabelResult, { status: "ok" }>, "ingredientsText" | "results" | "traces">;

const VERDICTS: Verdict[] = ["found", "possible", "not_found"];

// Throws unless there is a complete, well-formed result or a known reason why the label could not be read,
// so that a failure is never shown as "not found".
export async function checkLabel(request: LabelRequest): Promise<CheckedLabel | { reason: UnreadableReason }> {
  const response = await fetch("/api/check-label", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (!response.ok) throw new Error("The label check failed");

  const answer: unknown = await response.json();
  if (isObject(answer) && answer.status === "unreadable" && isUnreadableReason(answer.reason)) {
    return { reason: answer.reason };
  }
  if (!isObject(answer) || answer.status !== "ok") throw new Error("The label was not read");

  const { ingredientsText, results, traces } = answer;
  if (!Array.isArray(results) || results.length === 0 || !results.every(isTriggerResult)) {
    throw new Error("The answer has the wrong format");
  }
  if (!Array.isArray(traces) || !traces.every((trace) => typeof trace === "string")) {
    throw new Error("The answer has the wrong format");
  }
  if (typeof ingredientsText !== "string" || ingredientsText.trim() === "") {
    throw new Error("The answer has the wrong format");
  }
  return { ingredientsText, results, traces };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTriggerResult(value: unknown): value is TriggerResult {
  return (
    isObject(value) &&
    typeof value.trigger === "string" &&
    VERDICTS.includes(value.verdict as Verdict) &&
    Array.isArray(value.matches) &&
    value.matches.every(isMatch)
  );
}

// The reason is not shown, so it is not checked.
function isMatch(value: unknown): value is Match {
  return (
    isObject(value) &&
    typeof value.original === "string" &&
    value.original.trim() !== "" &&
    typeof value.english === "string"
  );
}
