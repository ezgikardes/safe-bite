import { readFakeLabel } from "../server/fakeLabelReader.js";
import { createCheckLabelHandler } from "../server/handler.js";
import { createMistralLabelReader } from "../server/mistralLabelReader.js";

// Environment variables are read on every request, because the dev server may load .env.local after this module.
export default {
  fetch: (request: Request): Promise<Response> => {
    const reader =
      process.env.LABEL_READER === "fake"
        ? readFakeLabel
        : createMistralLabelReader({
            apiKey: process.env.MISTRAL_API_KEY,
            model: process.env.MISTRAL_MODEL || undefined,
          });
    return createCheckLabelHandler(reader)(request);
  },
};
