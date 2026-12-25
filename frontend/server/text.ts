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

// Ignores what can differ between a text and a slice of it, so a part missing here is in no slice.
// Expects normalized text.
function looseText(text: string): string {
  return text.replace(/[- ]/g, "").replace(/ς/g, "σ");
}

// Finds part in text as whole words, with the same equalities as containsText.
// Returns the start and end in the text as written.
export function findWords(text: string, part: string, from: number): { start: number; end: number } | undefined {
  const wanted = joinHyphenated(normalizeText(part));
  // Trying every slice is slow for a long part, so a missing part is ruled out first.
  if (!looseText(normalizeText(text.slice(from))).includes(looseText(wanted))) return undefined;
  const inside = insideWords(text);
  for (let start = from; start < text.length; start++) {
    if (inside.has(start) || /\s/.test(text[start])) continue;
    for (let end = start + 1; end <= text.length; end++) {
      if (inside.has(end) || /\s/.test(text[end - 1])) continue;
      const candidate = joinHyphenated(normalizeText(text.slice(start, end)));
      if (candidate === wanted) return { start, end };
      if (candidate.length > wanted.length) break;
    }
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
