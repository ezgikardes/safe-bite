export function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/\u00AD/g, "")
    .toLowerCase()
    .replace(/\u0307/g, "")
    .replace(/ı/g, "i")
    .replace(/ß/g, "ss")
    .replace(/\s+/g, " ")
    .trim();
}

// Labels split words at the end of a line ("getrockne- te"). Both expect normalized text.
function joinHyphenated(text: string): string {
  return text.replace(/(?<=\p{L})- ?(?=\p{L})/gu, "");
}

function joinSplitWords(text: string): string {
  return text.replace(/(?<=\p{L})- (?=\p{L})/gu, "");
}

export function containsText(text: string, part: string): boolean {
  const normalizedText = normalizeText(text);
  const normalizedPart = normalizeText(part);
  if (normalizedPart === "") return false;
  return normalizedText.includes(normalizedPart) || joinHyphenated(normalizedText).includes(joinHyphenated(normalizedPart));
}

// Letters, numbers, accents and soft hyphens never stand at the edge of a word.
const WORD_CHARACTER = /[\p{L}\p{M}\p{N}\u00AD]/u;

// The positions where cutting the text would cut a word, also one split at a line end.
function insideWords(text: string): Set<number> {
  const inside = new Set<number>();
  for (let i = 1; i < text.length; i++) {
    if (WORD_CHARACTER.test(text[i - 1]) && WORD_CHARACTER.test(text[i])) inside.add(i);
  }
  for (const split of text.matchAll(/(?<=[\p{L}\p{M}])-\s+(?=\p{L})/gu)) {
    for (let i = split.index; i <= split.index + split[0].length; i++) inside.add(i);
  }
  return inside;
}

// The letters and numbers of text as findWords compares them, with the place each one has in the text.
function lettersOf(text: string) {
  let letters = "";
  const starts: number[] = [];
  const ends: number[] = [];
  // A character is normalized with its accents, so that a decomposed "ä" equals "ä".
  for (const { 0: written, index } of text.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const kept = normalizeText(written).replace(/[^\p{L}\p{N}]/gu, "").replace(/ς/g, "σ");
    for (let i = 0; i < kept.length; i++) {
      starts.push(index);
      ends.push(index + written.length);
    }
    letters += kept;
  }
  return { letters, starts, ends };
}

// Moves from position over the marks that the text has too, also behind spaces.
function takeMarks(text: string, position: number, marks: string[], step: 1 | -1): number {
  let taken = position;
  let next = position;
  for (const mark of marks) {
    do next += step;
    while (/\s/.test(text[next] ?? ""));
    if (normalizeText(text[next] ?? "") !== mark) break;
    taken = next;
  }
  return taken;
}

// Finds part in text as whole words, comparing only letters and numbers.
// Returns the start and end in the text as written, with the marks part starts or ends with.
export function findWords(text: string, part: string, from: number): { start: number; end: number } | undefined {
  const wanted = lettersOf(part).letters;
  if (wanted === "") return undefined;
  const { letters, starts, ends } = lettersOf(text);
  const inside = insideWords(text);
  for (let at = letters.indexOf(wanted); at !== -1; at = letters.indexOf(wanted, at + 1)) {
    const after = at + wanted.length;
    const start = starts[at];
    const end = ends[after - 1];
    // One character can stand for several letters ("ﬁ"), which cannot be cut apart.
    if (start < from || starts[at - 1] === start || ends[after] === end) continue;
    if (inside.has(start) || inside.has(end)) continue;

    const normalizedPart = normalizeText(part).replace(/ /g, "");
    const before = [...(normalizedPart.match(/^[^\p{L}\p{N}]*/u)?.[0] ?? "")].reverse();
    const behind = [...(normalizedPart.match(/[^\p{L}\p{M}\p{N}]*$/u)?.[0] ?? "")];
    return { start: takeMarks(text, start, before, -1), end: takeMarks(text, end - 1, behind, 1) + 1 };
  }
  return undefined;
}

export function containsWord(text: string, word: string): boolean {
  const normalizedWord = normalizeText(word);
  if (normalizedWord === "") return false;

  const escapedWord = normalizedWord.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
  const wholeWord = new RegExp(`(?<![\\p{L}\\p{N}])${escapedWord}(?![\\p{L}\\p{N}])`, "u");
  const normalizedText = normalizeText(text);
  return wholeWord.test(normalizedText) || wholeWord.test(joinSplitWords(normalizedText));
}
