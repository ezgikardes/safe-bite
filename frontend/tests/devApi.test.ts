import { expect, it } from "vitest";
import { createServer } from "vite";

it("B20 answers /api/check-label in npm run dev", async () => {
  const server = await createServer({ configFile: "vite.config.ts", server: { port: 0 }, logLevel: "silent" });
  try {
    await server.listen();
    const url = new URL("/api/check-label", server.resolvedUrls!.local[0]);
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ image: "/9j/4A==", triggers: ["tomato", "hot pepper", "caffeine", "Zucker"] }),
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { results: { verdict: string }[] };
    expect(body.results.map((r) => r.verdict)).toEqual([
      "found",
      "possible",
      "not_found",
      "found",
    ]);
  } finally {
    await server.close();
  }
});
