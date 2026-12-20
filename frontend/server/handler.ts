import type { LabelReader } from "./types.js";

export function createCheckLabelHandler(
  _readLabel: LabelReader,
  _options?: { timeoutMs?: number },
): (request: Request) => Promise<Response> {
  throw new Error("Not implemented");
}
