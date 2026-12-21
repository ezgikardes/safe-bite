import type { LabelReader } from "./types.js";

export const MISTRAL_URL = "https://api.mistral.ai/v1/chat/completions";
export const DEFAULT_MODEL = "ministral-3b-2512";

export type MistralUsage = { promptTokens: number; completionTokens: number };

export type MistralReaderOptions = {
  apiKey: string | undefined;
  model?: string;
  onUsage?: (usage: MistralUsage) => void;
};

export function createMistralLabelReader(_options: MistralReaderOptions): LabelReader {
  throw new Error("Not implemented");
}
