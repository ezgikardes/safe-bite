// Runs a TypeScript script through Vite's module runner, so relative imports ending in .js resolve to .ts files.
import { resolve } from "node:path";
import { runnerImport } from "vite";

const [file, ...args] = process.argv.slice(2);
if (!file) {
  console.error("Usage: node scripts/run.mjs <file.ts> [args]");
  process.exit(1);
}
process.argv = [process.argv[0], resolve(file), ...args];

const { module } = await runnerImport(resolve(file));
if (typeof module.main === "function") await module.main();
