import { execFile } from "node:child_process";
import { appendFile, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { checkLabel } from "../server/checkLabel.js";
import { createCheckLabelHandler } from "../server/handler.js";
import { createMistralLabelReader, DEFAULT_MODEL, type MistralUsage } from "../server/mistralLabelReader.js";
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

const MAX_SIDE = 1540;
const CALLS_PER_PHOTO = 2;

// The handler hides why it rejected an answer, so the same answer is checked again to get the reason.
function rejectionReason(reading: unknown, triggers: string[]): string | undefined {
  try {
    checkLabel(reading, triggers);
  } catch (error) {
    if (error instanceof Error) return `${error.name}: ${error.message}`;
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
  const previousCalls = await readFile(csvPath, "utf8").then(countCalls, () => 0);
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
  try {
    for (const [index, name] of photos.entries()) {
      console.log(`\n=== ${name} (model ${model}) ===`);
      const calls: { model: string; usage?: MistralUsage }[] = [];
      let lastError: unknown;
      let answered: { reading: unknown; triggers: string[] } | undefined;
      const mistral = createMistralLabelReader({
        apiKey,
        model,
        onCall: (callModel) => calls.push({ model: callModel }),
        onUsage: (usage) => (calls[calls.length - 1].usage = usage),
      });
      const reader: LabelReader = async (request, signal) => {
        try {
          const reading = await mistral(request, signal);
          answered = { reading, triggers: request.triggers };
          return reading;
        } catch (error) {
          lastError = error;
          throw error;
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
        const detail = lastError instanceof Error ? `${lastError.name}: ${lastError.message}` : (rejection ?? body.error?.message ?? "unknown");
        console.log(`Error (HTTP ${response.status}, ${body.error?.code}): ${detail}`);
      }

      let photoCost = 0;
      let photoUnknown = 0;
      // One row per request, also without a usage report, so that the call limit counts it.
      for (const call of calls) {
        const { usage } = call;
        const prompt = usage ? usage.promptTokens : "unknown";
        const completion = usage ? usage.completionTokens : "unknown";
        const cost = usage ? estimateCostCents(call.model, usage.promptTokens, usage.completionTokens, usage.pages) : "unknown";
        console.log(`${call.model}: ${prompt} tokens in, ${completion} out, ${usage ? usage.pages : "unknown"} pages. Estimated cost: ${formatCost(cost)}`);
        totalCalls += 1;
        if (cost === "unknown") photoUnknown += 1;
        else photoCost += cost;
        try {
          await readFile(csvPath, "utf8");
        } catch {
          await writeFile(csvPath, `${CSV_HEADER}\n`);
        }
        await appendFile(csvPath, `${formatUsageRow(new Date(), name, call.model, prompt, completion, cost)}\n`);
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
