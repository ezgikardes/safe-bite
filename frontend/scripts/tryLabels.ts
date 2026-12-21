import { execFile } from "node:child_process";
import { appendFile, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { createCheckLabelHandler } from "../server/handler.js";
import { createMistralLabelReader, DEFAULT_MODEL, type MistralUsage } from "../server/mistralLabelReader.js";
import type { LabelReader } from "../server/types.js";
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

async function toJpeg(photo: string, tempDir: string, index: number): Promise<string> {
  const output = join(tempDir, `photo-${index}.jpg`);
  await run("sips", ["-s", "format", "jpeg", "-Z", "1540", photo, "--out", output]);
  return (await readFile(output)).toString("base64");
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
  const photos = entries.filter((name) => PHOTO_EXTENSIONS.includes(extname(name).toLowerCase())).sort();
  if (triggers.length === 0 || photos.length === 0) {
    console.error(`frontend/${PHOTO_DIR}/ needs at least one trigger in triggers.txt and one photo.`);
    process.exitCode = 1;
    return;
  }

  const csvPath = join(PHOTO_DIR, "usage.csv");
  const previousCalls = await readFile(csvPath, "utf8").then(countCalls, () => 0);
  const limit = checkCallLimit(previousCalls, photos.length);
  if (!limit.allowed) {
    console.error(`Stopped without calling Mistral: ${photos.length} photos would pass the call limit. ${limit.remaining} calls left.`);
    process.exitCode = 1;
    return;
  }

  const tempDir = await mkdtemp(join(tmpdir(), "try-labels-"));
  let totalCalls = 0;
  let totalCost = 0;
  let costKnown = true;
  try {
    for (const [index, name] of photos.entries()) {
      console.log(`\n=== ${name} (model ${model}) ===`);
      let usage: MistralUsage | undefined;
      let lastError: unknown;
      let called = false;
      const mistral = createMistralLabelReader({ apiKey, model, onUsage: (value) => (usage = value) });
      const reader: LabelReader = async (request, signal) => {
        called = true;
        try {
          return await mistral(request, signal);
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
        const detail = lastError instanceof Error ? `${lastError.name}: ${lastError.message}` : (body.error?.message ?? "unknown");
        console.log(`Error (HTTP ${response.status}, ${body.error?.code}): ${detail}`);
      }

      if (called) {
        const prompt = usage?.promptTokens ?? 0;
        const completion = usage?.completionTokens ?? 0;
        const cost = estimateCostCents(model, prompt, completion);
        console.log(`Tokens: ${prompt} in, ${completion} out. Estimated cost: ${formatCost(cost)}`);
        totalCalls += 1;
        if (cost === "unknown") costKnown = false;
        else totalCost += cost;
        try {
          await readFile(csvPath, "utf8");
        } catch {
          await writeFile(csvPath, `${CSV_HEADER}\n`);
        }
        await appendFile(csvPath, `${formatUsageRow(new Date(), name, model, prompt, completion, cost)}\n`);
      }
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }

  console.log(`\nTotal: ${totalCalls} calls, estimated cost ${costKnown ? formatCost(totalCost) : "unknown"}`);
}
