import type { LabelRequest, TriggerResult, Verdict } from "../../server/types";

const VERDICTS: Verdict[] = ["found", "possible", "not_found"];

// Throws unless there is a complete, well-formed result, so that a failure is never shown as "not found".
export async function checkLabel(request: LabelRequest): Promise<TriggerResult[]> {
  const response = await fetch("/api/check-label", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (!response.ok) throw new Error("The label check failed");

  const answer: unknown = await response.json();
  if (!isObject(answer) || answer.status !== "ok") throw new Error("The label was not read");

  const { results } = answer;
  if (!Array.isArray(results) || results.length === 0 || !results.every(isTriggerResult)) {
    throw new Error("The answer has the wrong format");
  }
  return results;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTriggerResult(value: unknown): value is TriggerResult {
  return (
    isObject(value) &&
    typeof value.trigger === "string" &&
    VERDICTS.includes(value.verdict as Verdict) &&
    Array.isArray(value.matches)
  );
}
