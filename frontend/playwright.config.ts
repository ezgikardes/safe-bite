import { defineConfig } from "@playwright/test";

const PORT = 5174;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  // Own port and never reuse: an open `npm run dev` would call the real, paid Mistral API.
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    env: { LABEL_READER: "fake", MISTRAL_API_KEY: "" },
  },
});
