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

export function containsText(text: string, part: string): boolean {
  const normalizedPart = normalizeText(part);
  return normalizedPart !== "" && normalizeText(text).includes(normalizedPart);
}

export function containsWord(text: string, word: string): boolean {
  const normalizedWord = normalizeText(word);
  if (normalizedWord === "") return false;

  const escapedWord = normalizedWord.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
  const wholeWord = new RegExp(`(?<![\\p{L}\\p{N}])${escapedWord}(?![\\p{L}\\p{N}])`, "u");
  return wholeWord.test(normalizeText(text));
}
