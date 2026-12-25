export const CALL_LIMIT = 200;

// Dollars per 1 million tokens, same price for input and output.
const PRICE_PER_MILLION_USD: Record<string, number> = {
  "ministral-3b-2512": 0.1,
  "ministral-8b-2512": 0.15,
  "ministral-14b-2512": 0.2,
};

// OCR is priced per page instead.
const CENTS_PER_PAGE: Record<string, number> = { "mistral-ocr-2512": 0.2 };

export function estimateCostCents(
  model: string,
  promptTokens: number,
  completionTokens: number,
  pages = 0,
): number | "unknown" {
  if (Object.hasOwn(CENTS_PER_PAGE, model)) return pages * CENTS_PER_PAGE[model];
  if (!Object.hasOwn(PRICE_PER_MILLION_USD, model)) return "unknown";
  const dollars = ((promptTokens + completionTokens) * PRICE_PER_MILLION_USD[model]) / 1_000_000;
  return dollars * 100;
}

export function checkCallLimit(
  previousCalls: number,
  plannedCalls: number,
): { allowed: true } | { allowed: false; remaining: number } {
  if (previousCalls + plannedCalls <= CALL_LIMIT) return { allowed: true };
  return { allowed: false, remaining: Math.max(0, CALL_LIMIT - previousCalls) };
}

export const CSV_HEADER = "date,file,model,prompt_tokens,completion_tokens,cost_cents";

function csvField(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// Never contains label text or triggers.
export function formatUsageRow(
  date: Date,
  file: string,
  model: string,
  promptTokens: number | "unknown",
  completionTokens: number | "unknown",
  cost: number | "unknown",
): string {
  return [date.toISOString(), csvField(file), csvField(model), promptTokens, completionTokens, cost].join(",");
}

// Counts the rows after the header line.
export function countCalls(csv: string): number {
  const lines = csv.split("\n").filter((line) => line.trim() !== "");
  return Math.max(0, lines.length - 1);
}
