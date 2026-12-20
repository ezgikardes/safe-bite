import type { LabelResult } from "./types.js";

export class InvalidReadingError extends Error {}

export function checkLabel(_reading: unknown, _triggers: string[]): LabelResult {
  throw new Error("Not implemented");
}
