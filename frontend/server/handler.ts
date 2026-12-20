import { z } from "zod";
import { checkLabel } from "./checkLabel.js";
import { normalizeText } from "./text.js";
import type { LabelReader, LabelRequest } from "./types.js";

const MAX_BODY_BYTES = 4_000_000;
const DEFAULT_TIMEOUT_MS = 30_000;

const errors = {
  invalid_request: { status: 400, message: "Send a JPEG photo and 1 to 30 triggers" },
  method_not_allowed: { status: 405, message: "Use POST" },
  too_large: { status: 413, message: "The photo is too large" },
  label_check_failed: { status: 502, message: "Couldn't check right now, please try again" },
  timeout: { status: 504, message: "Couldn't check right now, please try again" },
};

const requestSchema = z.object({
  image: z.string().refine(isJpeg),
  triggers: z
    .array(
      z
        .string()
        .trim()
        .max(50)
        .refine((trigger) => normalizeText(trigger) !== ""),
    )
    .min(1)
    .max(30),
});

export function createCheckLabelHandler(
  readLabel: LabelReader,
  options?: { timeoutMs?: number },
): (request: Request) => Promise<Response> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return async (request) => {
    if (request.method !== "POST") return errorResponse("method_not_allowed", { Allow: "POST" });

    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES) return errorResponse("too_large");

    const labelRequest = parseRequest(new TextDecoder().decode(body));
    if (!labelRequest) return errorResponse("invalid_request");

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Racing against this promise ends the request even if the reader ignores the signal.
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new DOMException("The label reader took too long", "TimeoutError"));
        controller.abort();
      }, timeoutMs);
    });

    try {
      const reading = await Promise.race([readLabel(labelRequest, controller.signal), timeout]);
      return Response.json(checkLabel(reading, labelRequest.triggers));
    } catch (error) {
      const code = controller.signal.aborted ? "timeout" : "label_check_failed";
      // Only the name is logged, because the message could contain the label text or the triggers.
      console.error(code, error instanceof Error ? error.name : "UnknownError");
      return errorResponse(code);
    } finally {
      clearTimeout(timer);
    }
  };
}

function errorResponse(code: keyof typeof errors, headers?: Record<string, string>): Response {
  const { status, message } = errors[code];
  return Response.json({ error: { code, message } }, { status, headers });
}

function parseRequest(body: string): LabelRequest | null {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return null;
  }
  const parsed = requestSchema.safeParse(json);
  if (!parsed.success) return null;
  return { image: parsed.data.image, triggers: removeDuplicates(parsed.data.triggers) };
}

// checkLabel relies on triggers being unique after normalizeText. The first spelling is kept.
function removeDuplicates(triggers: string[]): string[] {
  const normalized = triggers.map(normalizeText);
  return triggers.filter((_, index) => normalized.indexOf(normalized[index]) === index);
}

function isJpeg(image: string): boolean {
  const bytes = Buffer.from(image, "base64");
  // Buffer skips invalid characters, so only valid base64 survives the round trip.
  return bytes.toString("base64") === image && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
