import { expect, it } from "vitest";

it("B28 tests cannot reach Mistral", async () => {
  await expect(fetch("https://api.mistral.ai/v1/models")).rejects.toThrow("Tests must not call Mistral");
  expect(process.env.LABEL_READER).toBe("fake");
});
