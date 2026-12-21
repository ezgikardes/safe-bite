// Safety net: no test may reach the real Mistral API.
// Tests can still replace fetch with vi.stubGlobal("fetch", ...).
const originalFetch = globalThis.fetch;

function hostOf(input: Parameters<typeof fetch>[0]): string {
  try {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

globalThis.fetch = (input, init) => {
  if (hostOf(input) === "api.mistral.ai") {
    return Promise.reject(new Error("Tests must not call Mistral"));
  }
  return originalFetch(input, init);
};
