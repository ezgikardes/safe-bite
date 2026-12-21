export const CALL_LIMIT = 38;

export function estimateCostCents(_model: string, _promptTokens: number, _completionTokens: number): number | "unknown" {
  throw new Error("Not implemented");
}

export function checkCallLimit(
  _previousCalls: number,
  _photoCount: number,
): { allowed: true } | { allowed: false; remaining: number } {
  throw new Error("Not implemented");
}
