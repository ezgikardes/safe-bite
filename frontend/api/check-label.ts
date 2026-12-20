import { readFakeLabel } from "../server/fakeLabelReader.js";
import { createCheckLabelHandler } from "../server/handler.js";

export default { fetch: createCheckLabelHandler(readFakeLabel) };
