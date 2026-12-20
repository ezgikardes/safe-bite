import { Readable } from "node:stream";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import type { Plugin } from "vite";

type ApiModule = { default: { fetch: (request: Request) => Promise<Response> } };

// Vercel runs api/check-label.ts in production. This does the same for `npm run dev`.
export function devApi(): Plugin {
  return {
    name: "dev-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/check-label", async (req, res, next) => {
        try {
          const api = (await server.ssrLoadModule("/api/check-label.ts")) as ApiModule;
          const hasBody = req.method !== "GET" && req.method !== "HEAD";
          const response = await api.default.fetch(
            new Request("http://localhost/api/check-label", {
              method: req.method,
              headers: { "content-type": req.headers["content-type"] ?? "" },
              body: hasBody ? (Readable.toWeb(req) as NodeReadableStream<Uint8Array>) : undefined,
              duplex: "half",
            }),
          );
          res.statusCode = response.status;
          response.headers.forEach((value, name) => res.setHeader(name, value));
          res.end(await response.text());
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
