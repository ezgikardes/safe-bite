export type Verdict = "found" | "possible" | "not_found";

export type Match = { original: string; english: string; reason: string };

export type TriggerResult = { trigger: string; verdict: Verdict; matches: Match[] };

export type LabelResult =
  | {
      status: "ok";
      ingredientsText: string;
      ingredients: { original: string; english: string }[];
      results: TriggerResult[];
      traces: string[];
    }
  | { status: "unreadable"; reason: "blurry" | "cut_off" | "no_ingredients" };

export type LabelRequest = { image: string; triggers: string[] };

// The AI answer is untrusted, so it is `unknown` until checkLabel has checked it.
export type LabelReader = (request: LabelRequest, signal: AbortSignal) => Promise<unknown>;
