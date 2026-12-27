import type { Match, TriggerResult, Verdict } from "../../server/types";
import type { CheckedLabel } from "../utils/checkLabel";

const VERDICT_STYLES: Record<Verdict, { label: string; dot: string }> = {
  found: { label: "Found", dot: "bg-red-500" },
  possible: { label: "Possible", dot: "bg-orange-500" },
  not_found: { label: "Not found", dot: "bg-green-500" },
};

function Dot({ verdict }: { verdict: Verdict }) {
  return <span aria-hidden="true" className={`size-3.5 shrink-0 rounded-full ${VERDICT_STYLES[verdict].dot}`} />;
}

function countTriggers(count: number) {
  return `${count} ${count === 1 ? "trigger" : "triggers"}`;
}

export function LabelSummary({ results }: { results: TriggerResult[] }) {
  const found = results.filter((r) => r.verdict === "found").length;
  const possible = results.filter((r) => r.verdict === "possible").length;

  let verdict: Verdict = "not_found";
  let title = "No triggers found";
  if (found > 0) {
    verdict = "found";
    title = `${countTriggers(found)} found`;
  } else if (possible > 0) {
    verdict = "possible";
    title = `${possible} possible ${possible === 1 ? "trigger" : "triggers"}`;
  }

  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-7 items-center">
        <Dot verdict={verdict} />
      </span>
      <div>
        <p className="text-lg font-bold text-text">{title}</p>
        {found > 0 && possible > 0 && <p className="text-sm text-text-secondary">{possible} possible</p>}
      </div>
    </div>
  );
}

// Hyphenates long words only; a word that cannot be hyphenated still breaks.
const WRAP_LONG_WORDS = "wrap-break-word hyphens-auto [hyphenate-limit-chars:12_4_4]";

// The English meaning is left out when it adds nothing to the word on the label.
function MatchLine({ match }: { match: Match }) {
  const word = match.original.trim();
  const meaning = match.english.trim();
  const same = meaning === "" || meaning.toLowerCase() === word.toLowerCase();

  return (
    <p className={`${WRAP_LONG_WORDS} text-sm text-text-secondary`}>
      {/* Labels are mostly German, and English rules do not hyphenate capitalized words. */}
      "<span lang="de">{word}</span>"{!same && ` (${meaning})`}
    </p>
  );
}

function TracesNote({ traces }: { traces: string[] }) {
  const names = traces.map((trace) => trace.trim()).filter(Boolean);
  if (names.length === 0) return null;

  return (
    <p className={`mt-4 ${WRAP_LONG_WORDS} text-sm text-text-secondary`}>{`Note: may contain traces of ${names.join(", ")}.`}</p>
  );
}

const GROUPS: { title: string; verdicts: Verdict[] }[] = [
  { title: "Watch out", verdicts: ["found", "possible"] },
  { title: "No match", verdicts: ["not_found"] },
];

function ResultGroups({ results }: { results: TriggerResult[] }) {
  return GROUPS.map(({ title, verdicts }) => {
    // Ordered by verdict first, then as in the answer.
    const items = verdicts.flatMap((verdict) => results.filter((r) => r.verdict === verdict));
    if (items.length === 0) return null;

    return (
      <div key={title} className="mt-6 border-t border-border pt-5">
        <h2 className="text-base font-bold text-text">{title}</h2>
        <ul className="divide-y divide-border">
          {items.map(({ trigger, verdict, matches }) => (
            <li key={trigger} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="wrap-break-word text-sm font-medium text-text">{trigger}</p>
                <p className="text-sm text-text-secondary">{VERDICT_STYLES[verdict].label}</p>
                {verdict !== "not_found" &&
                  matches.map((match, index) => <MatchLine key={index} match={match} />)}
              </div>
              <Dot verdict={verdict} />
            </li>
          ))}
        </ul>
      </div>
    );
  });
}

function LabelText({ text }: { text: string }) {
  return (
    <div className="mt-6 border-t border-border pt-5">
      <h2 className="text-base font-bold text-text">Text read from the label</h2>
      <p lang="de" className={`mt-2 ${WRAP_LONG_WORDS} text-sm text-text-secondary`}>
        {text}
      </p>
    </div>
  );
}

export function LabelResults({ results, traces, ingredientsText }: CheckedLabel) {
  return (
    <>
      <ResultGroups results={results} />
      <TracesNote traces={traces} />
      <LabelText text={ingredientsText} />
    </>
  );
}
