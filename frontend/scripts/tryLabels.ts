import { execFile } from "node:child_process";
import { appendFileSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { checkLabel, InvalidReadingError } from "../server/checkLabel.js";
import { createCheckLabelHandler } from "../server/handler.js";
import { createMistralLabelReader, DEFAULT_MODEL, MistralReaderError, type MistralUsage } from "../server/mistralLabelReader.js";
import type { LabelReader } from "../server/types.js";
import { removeExif, uprightRotation } from "./orientation.js";
import { checkCallLimit, countCalls, CSV_HEADER, estimateCostCents, formatUsageRow } from "./usage.js";

type LabelBody = {
  status?: string;
  reason?: string;
  ingredientsText: string;
  traces: string[];
  results: { trigger: string; verdict: string; matches: { original: string; english: string; reason: string }[] }[];
  error?: { code?: string; message?: string };
};

const run = promisify(execFile);
const PHOTO_DIR = "label-photos";
const PHOTO_EXTENSIONS = [".jpg", ".jpeg", ".png", ".heic"];

function formatCost(cost: number | "unknown"): string {
  return cost === "unknown" ? "unknown" : `${cost.toFixed(4)} cents`;
}

function formatTotal(cost: number, unknownCalls: number): string {
  return unknownCalls === 0 ? formatCost(cost) : `at least ${formatCost(cost)}, ${unknownCalls} unknown`;
}

type Call = { model: string; usage?: MistralUsage };

function callCost({ model, usage }: Call): number | "unknown" {
  return usage ? estimateCostCents(model, usage.promptTokens, usage.completionTokens, usage.pages) : "unknown";
}

// Other errors may quote the label text or the triggers, so only their name is printed.
function describeError(error: Error): string {
  const own = error instanceof MistralReaderError || error instanceof InvalidReadingError;
  return own ? `${error.name}: ${error.message}` : error.name;
}

const MAX_SIDE = 1540;
const CALLS_PER_PHOTO = 2;

// The handler hides why it rejected an answer, so the same answer is checked again to get the reason.
function rejectionReason(reading: unknown, triggers: string[]): string | undefined {
  try {
    checkLabel(reading, triggers);
  } catch (error) {
    if (error instanceof Error) return describeError(error);
  }
  return undefined;
}

async function longSide(photo: string): Promise<number> {
  const { stdout } = await run("sips", ["-g", "pixelWidth", "-g", "pixelHeight", photo]);
  const width = Number(/pixelWidth:\s*(\d+)/.exec(stdout)?.[1]);
  const height = Number(/pixelHeight:\s*(\d+)/.exec(stdout)?.[1]);
  if (!Number.isFinite(width) || !Number.isFinite(height)) throw new Error("no size");
  return Math.max(width, height);
}

async function toJpeg(photo: string, tempDir: string, index: number): Promise<string> {
  const output = join(tempDir, `photo-${index}.jpg`);
  // Only shrink big photos, never enlarge small ones.
  const resize = (await longSide(photo)) > MAX_SIDE ? ["-Z", String(MAX_SIDE)] : [];
  await run("sips", ["-s", "format", "jpeg", ...resize, photo, "--out", output]);
  // Read the orientation once, before rotating: sips may keep the EXIF note on the rotated file.
  const rotation = uprightRotation(await readFile(output));
  if (rotation !== 0) await run("sips", ["-r", String(rotation), output]);
  return Buffer.from(removeExif(await readFile(output))).toString("base64");
}

export async function main(): Promise<void> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) {
    console.error("MISTRAL_API_KEY is missing. Add it to frontend/.env.local as MISTRAL_API_KEY=<your key>.");
    process.exitCode = 1;
    return;
  }
  const model = process.env.MISTRAL_MODEL || DEFAULT_MODEL;

  let entries: string[];
  let triggers: string[];
  try {
    entries = await readdir(PHOTO_DIR);
    triggers = (await readFile(join(PHOTO_DIR, "triggers.txt"), "utf8"))
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
  } catch {
    console.error(`Put photos and a triggers.txt file (one trigger per line) in frontend/${PHOTO_DIR}/.`);
    process.exitCode = 1;
    return;
  }
  const photos = entries.filter((name) => !name.startsWith(".") && PHOTO_EXTENSIONS.includes(extname(name).toLowerCase())).sort();
  if (triggers.length === 0 || photos.length === 0) {
    console.error(`frontend/${PHOTO_DIR}/ needs at least one trigger in triggers.txt and one photo.`);
    process.exitCode = 1;
    return;
  }

  const csvPath = join(PHOTO_DIR, "usage.csv");
  let previousCalls = 0;
  let csvStart = "";
  try {
    previousCalls = countCalls(await readFile(csvPath, "utf8"));
  } catch (error) {
    const { code, name } = error as NodeJS.ErrnoException;
    if (code !== "ENOENT") {
      console.error(`Stopped without calling Mistral: could not read frontend/${csvPath} (${code ?? name}).`);
      process.exitCode = 1;
      return;
    }
    csvStart = `${CSV_HEADER}\n`;
  }
  try {
    // Adds the header to a new file. For an old one this only checks that rows can be added.
    appendFileSync(csvPath, csvStart);
  } catch (error) {
    const { code, name } = error as NodeJS.ErrnoException;
    console.error(`Stopped without calling Mistral: could not write to frontend/${csvPath} (${code ?? name}).`);
    process.exitCode = 1;
    return;
  }
  const limit = checkCallLimit(previousCalls, photos.length * CALLS_PER_PHOTO);
  if (!limit.allowed) {
    console.error(`Stopped without calling Mistral: ${photos.length} photos (${CALLS_PER_PHOTO} calls each) would pass the call limit. ${limit.remaining} calls left.`);
    process.exitCode = 1;
    return;
  }

  const tempDir = await mkdtemp(join(tmpdir(), "try-labels-"));
  let totalCalls = 0;
  let totalCost = 0;
  let unknownCalls = 0;
  let writeError: string | undefined;
  try {
    for (const [index, name] of photos.entries()) {
      console.log(`\n=== ${name} (model ${model}) ===`);
      const calls: Call[] = [];
      // One row per request, also without a usage report, so that the call limit counts it.
      // Written synchronously as soon as the call ends, so that stopping the command does not lose it.
      const record = (call: Call) => {
        const prompt = call.usage?.promptTokens ?? "unknown";
        const completion = call.usage?.completionTokens ?? "unknown";
        try {
          appendFileSync(csvPath, `${formatUsageRow(new Date(), name, call.model, prompt, completion, callCost(call))}\n`);
        } catch (error) {
          const { code, name } = error as NodeJS.ErrnoException;
          writeError = code ?? name;
          // Ends the reading here, so the second call for this photo is not made.
          throw error;
        }
      };
      let lastError: unknown;
      let answered: { reading: unknown; triggers: string[] } | undefined;
      const mistral = createMistralLabelReader({
        apiKey,
        model,
        onCall: (callModel) => calls.push({ model: callModel }),
        onUsage: (usage) => {
          const call = calls[calls.length - 1];
          call.usage = usage;
          record(call);
        },
      });
      const reader: LabelReader = async (request, signal) => {
        try {
          const reading = await mistral(request, signal);
          answered = { reading, triggers: request.triggers };
          return reading;
        } catch (error) {
          lastError = error;
          throw error;
        } finally {
          calls.filter((call) => !call.usage).forEach(record);
        }
      };

      let image: string;
      try {
        image = await toJpeg(join(PHOTO_DIR, name), tempDir, index);
      } catch {
        console.log("Error: could not convert the photo with sips");
        continue;
      }

      const response = await createCheckLabelHandler(reader)(
        new Request("http://localhost/api/check-label", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ image, triggers }),
        }),
      );
      const body = (await response.json()) as LabelBody;
      if (writeError) {
        console.error(`Stopped: could not write to frontend/${csvPath} (${writeError}). The last call is not recorded there. No more calls were made.`);
        process.exitCode = 1;
        return;
      }

      if (response.ok) {
        if (body.status === "ok") {
          for (const result of body.results) {
            console.log(`${result.trigger}: ${result.verdict}`);
            for (const match of result.matches) console.log(`  - ${match.original} (${match.english}): ${match.reason}`);
          }
          console.log(`Traces: ${body.traces.length > 0 ? body.traces.join(", ") : "none"}`);
          console.log(`Label text: ${body.ingredientsText}`);
        } else {
          console.log(`Unreadable: ${body.reason}`);
        }
      } else {
        const rejection = response.status === 502 && answered ? rejectionReason(answered.reading, answered.triggers) : undefined;
        const detail = lastError instanceof Error ? describeError(lastError) : (rejection ?? body.error?.message ?? "unknown");
        console.log(`Error (HTTP ${response.status}, ${body.error?.code}): ${detail}`);
      }

      let photoCost = 0;
      let photoUnknown = 0;
      for (const call of calls) {
        const { usage } = call;
        const prompt = usage ? usage.promptTokens : "unknown";
        const completion = usage ? usage.completionTokens : "unknown";
        const cost = callCost(call);
        console.log(`${call.model}: ${prompt} tokens in, ${completion} out, ${usage ? usage.pages : "unknown"} pages. Estimated cost: ${formatCost(cost)}`);
        totalCalls += 1;
        if (cost === "unknown") photoUnknown += 1;
        else photoCost += cost;
      }
      console.log(`Photo: ${calls.length} calls, estimated cost ${formatTotal(photoCost, photoUnknown)}`);
      totalCost += photoCost;
      unknownCalls += photoUnknown;
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }

  console.log(`\nTotal: ${totalCalls} calls, estimated cost ${formatTotal(totalCost, unknownCalls)}`);
}
