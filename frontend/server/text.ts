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

export function containsWord(text: string, word: string): boolean {
  const normalizedWord = normalizeText(word);
  if (normalizedWord === "") return false;

  const escapedWord = normalizedWord.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
  const wholeWord = new RegExp(`(?<![\\p{L}\\p{N}])${escapedWord}(?![\\p{L}\\p{N}])`, "u");
  const normalizedText = normalizeText(text);
  return wholeWord.test(normalizedText) || wholeWord.test(joinSplitWords(normalizedText));
}
