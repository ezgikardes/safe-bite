# Etiket kontrolü, 1. adım: sahte cevapla çalışan backend

> **For agentic workers:** Bu plan `docs/workflow.md` ile uygulanır (Story 1.1, adım a, `docs/mvp.md`). Main agent görevleri `implementer`, `test-writer` ve `verifier` agent'larına verir, superpowers:executing-plans veya superpowers:subagent-driven-development kullanılmaz. Task 1'i `implementer`, Task 2'yi `test-writer`, Task 3-5'i döngüde `implementer` yapar. `git` komutlarını main agent çalıştırır. Steps use checkbox (`- [ ]`) syntax for tracking. Task 3-5 ayrıca `docs/loop-spec.md` kurallarına uyar. Çelişki olursa `docs/loop-spec.md` geçerlidir.

**Goal:** `POST /api/check-label` fotoğrafı ve trigger'ları alır, sahte yapay zekâ cevabını denetler ve her trigger için `found`, `possible` veya `not_found` döner.

**Architecture:** `api/check-label.ts` Vercel'in çağırdığı ince katmandır. Asıl mantık `server/` içindedir ve yapay zekâyı parametre olarak alır (`LabelReader`), bu yüzden testler sahte cevap verebilir. Yerelde küçük bir Vite eklentisi aynı fonksiyonu `npm run dev` içinde çalıştırır, Vercel hesabı gerekmez.

**Tech Stack:** Node.js 22+, TypeScript, Vite 8, Vitest 5, Zod 4

**Spec:** `docs/features/label-check/spec.md` (Story 1.1, adım a). Test adlarındaki B numaraları oradaki Kontroller tablosundan gelir.

**Tasarım:** `docs/superpowers/specs/2026-12-20-label-photo-check-design.md`

## Global Constraints

- Gerçek yapay zekâ çağrısı, Mistral paketi veya API anahtarı bu adımda yok.
- 1-30 trigger, her biri en fazla 50 karakter.
- Okunamayan etiket veya hata durumunda asla `not_found` dönmez.
- Fotoğraf, trigger'lar ve etiket metni loglara yazılmaz.
- `server/`, `api/` ve `tests/` içindeki göreli import'lar `.js` ile biter (`"../server/handler.js"`), çünkü kod Vercel'de Node.js ESM olarak çalışır.
- `npm test` bir kez çalışıp biter. `npm run build` `api/`, `server/` ve `tests/` tiplerini de kontrol eder.
- Commit'ler `docs/workflow.md` yetkilerine göre sorulmadan atılır. Commit mesajlarında Claude imzası olmaz.
- Komutlar `frontend/` içinde çalışır. Git komutları depo kökünde çalışır.

## Review Focus

1. Kısa trigger başka bir kelimenin içinde: "ei", "Weizenmehl" içinde bulunmuş sayılmamalı (Task 2, `text.test.ts`).
2. Türkçe ve Almanca harfler: "İNCİR", "ISPANAK", "WEISS" büyük/küçük harften bağımsız eşleşmeli (Task 2, `text.test.ts`).
3. Aynı trigger iki kez yazılmış: "Tomato " ve "tomato" tek sonuç vermeli (Task 2, `handler.test.ts`).
4. Madde sadece eser miktar uyarısında geçiyor: sonuç `not_found` kalmalı, not görünmeli (Task 2, `checkLabel.test.ts`).
5. Yapay zekâ hiç cevap vermiyor: istek sonsuza kadar beklememeli, `504` dönmeli (Task 2, `handler.test.ts`).

## Dosyalar

| Dosya | Görevi | Ne zaman |
|---|---|---|
| `frontend/viteDevApi.ts` | Yerelde `/api/check-label` isteğini fonksiyona iletir | Döngüden önce |
| `frontend/tsconfig.server.json`, `frontend/vitest.config.ts` | Tip kontrolü ve test ayarı | Döngüden önce |
| `frontend/tests/*.test.ts` | Testler | Döngüden önce |
| `frontend/server/types.ts` | Ortak tipler | Döngüden önce |
| `frontend/server/text.ts` | Metin karşılaştırma | Döngü |
| `frontend/server/checkLabel.ts` | Yapay zekâ cevabının denetimi | Döngü |
| `frontend/server/fakeLabelReader.ts` | Sahte yapay zekâ | Döngü |
| `frontend/server/handler.ts` | HTTP isteği ve hatalar | Döngü |
| `frontend/api/check-label.ts` | Vercel giriş noktası | Döngüden önce |

---

# Bölüm A: Döngüden önce

### Task 1: Kurulum ve `/api` çakışması

**Files:**
- Create: `frontend/viteDevApi.ts`, `frontend/tsconfig.server.json`, `frontend/vitest.config.ts`, `frontend/api/check-label.ts`
- Modify: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/tsconfig.node.json`, `frontend/vite.config.ts`, `frontend/src/pages/Search.tsx:17,34`, `frontend/src/pages/ProductDetail.tsx:44`, `netlify.toml`, `.gitignore`, `CLAUDE.md`, `README.md:85`

**Interfaces:**
- Produces: `api/check-label.ts` şu biçimde export eder: `export default { fetch: (request: Request) => Promise<Response> }`. `npm test` ve `npm run build` komutları.

- [ ] **Step 1: Paketleri kur**

```bash
npm install zod
npm install -D vitest
```

`package.json` `scripts` içine ekle: `"test": "vitest run"`

- [ ] **Step 2: Tip kontrolü ve test ayarı**

`tsconfig.server.json`:

```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.server.tsbuildinfo",
    "target": "es2023",
    "lib": ["ES2023"],
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "types": ["node"],
    "strict": true,
    "skipLibCheck": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["api", "server", "tests"]
}
```

`tsconfig.json` `references` listesine `{ "path": "./tsconfig.server.json" }` ekle.
`tsconfig.node.json` `include` değeri: `["vite.config.ts", "vitest.config.ts", "viteDevApi.ts"]`.

`vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
```

- [ ] **Step 3: Open Food Facts'i `/off-api` adresine taşı**

Eski sayfalar Story 2.1'e kadar çalışmaya devam eder.

- `vite.config.ts`: `"/api"` anahtarı `"/off-api"` olur, `rewrite` de `/^\/off-api/` siler.
- `netlify.toml`: `from = "/api/*"` satırı `from = "/off-api/*"` olur.
- `Search.tsx:17`: adres `/off-api/cgi/search.pl?...` olur.
- `ProductDetail.tsx:44`: adres `` `/off-api/api/v2/product/${id}` `` olur.
- `Search.tsx:34`: `catch (err)` yerine `catch` (mevcut lint hatası).

- [ ] **Step 4: Geçici giriş noktası ve yerel çalıştırma**

`api/check-label.ts`, Task 2'ye kadar:

```ts
export default {
  fetch: async (): Promise<Response> =>
    Response.json({ error: { code: "not_implemented", message: "Not implemented yet" } }, { status: 501 }),
};
```

`viteDevApi.ts` (geçici bir kopyada 3 MB'lık istekle denendi):

```ts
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
```

`vite.config.ts`: `import { devApi } from "./viteDevApi.ts";` ekle, `plugins: [react(), tailwindcss(), devApi()]` yap.

- [ ] **Step 5: `.gitignore` ve belgeler**

- `.gitignore`: `.env*` ve `.vercel` ekle.
- `CLAUDE.md` (Türkçe): `frontend/api/` (Vercel fonksiyonu), `frontend/server/` (mantık), `frontend/tests/` ve `npm test` ekle. Yönlendirme satırını `/off-api/*` yap, `/api/check-label`'ın yeni endpoint olduğunu yaz.
- `README.md:85`: `/api/*` yerine `/off-api/*`.

- [ ] **Step 6: Kontrol et**

`npm run build` ve `npm run lint` hatasız biter. Sonra `npm run dev` açıkken:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:5173/api/check-label   # 501
curl -s "http://localhost:5173/off-api/api/v2/product/3017620422003?fields=code"          # JSON
```

Tarayıcıda Search sayfasında bir arama yap, sonuçlar eskisi gibi gelmeli.

- [ ] **Step 7: Commit et**

Commit, `backend/` klasörünün silinmesini, `docs/` değişikliklerini ve `.claude/agents/` klasörünü de içerir (bunlar önceden `backend-v2`'ye commit edilmediyse). `.vscode/` eklenmez.

```bash
git add -A backend docs frontend netlify.toml .gitignore CLAUDE.md README.md .claude/agents
git commit -m "chore: replace Java backend with Node.js API setup"
```

### Task 2: Tipler, boş fonksiyonlar ve testler

**Files:**
- Create: `frontend/server/{types,text,checkLabel,fakeLabelReader,handler}.ts`, `frontend/tests/{text,checkLabel,handler,devApi}.test.ts`
- Modify: `frontend/api/check-label.ts`

**Interfaces:**
- Consumes: Task 1'deki `npm test` ve `devApi()`.
- Produces: Aşağıdaki imzalar. Task 3-5 bunları değiştirmez.

- [ ] **Step 1: Tipleri yaz (`server/types.ts`)**

```ts
export type Verdict = "found" | "possible" | "not_found";

export type Match = { original: string; english: string; reason: string };

export type TriggerResult = { trigger: string; verdict: Verdict; matches: Match[] };

export type LabelResult =
  | {
      status: "ok";
      ingredientsText: string;
      ingredients: { original: string; english: string }[];
      results: TriggerResult[];
      traces: string[];
    }
  | { status: "unreadable"; reason: "blurry" | "cut_off" | "no_ingredients" };

export type LabelRequest = { image: string; triggers: string[] };

// The AI answer is untrusted, so it is `unknown` until checkLabel has checked it.
export type LabelReader = (request: LabelRequest, signal: AbortSignal) => Promise<unknown>;
```

- [ ] **Step 2: Boş fonksiyonları yaz**

Her gövde `throw new Error("Not implemented")` olur. Kullanılmayan parametreler `_` ile başlar.

```ts
// server/text.ts
export function normalizeText(text: string): string
export function containsText(text: string, part: string): boolean   // parça metnin herhangi bir yerinde
export function containsWord(text: string, word: string): boolean   // tam kelime

// server/checkLabel.ts
export class InvalidReadingError extends Error {}
export function checkLabel(reading: unknown, triggers: string[]): LabelResult

// server/fakeLabelReader.ts
export const readFakeLabel: LabelReader

// server/handler.ts
export function createCheckLabelHandler(
  readLabel: LabelReader,
  options?: { timeoutMs?: number },                                  // varsayılan 30_000
): (request: Request) => Promise<Response>
```

`api/check-label.ts` son hali:

```ts
import { readFakeLabel } from "../server/fakeLabelReader.js";
import { createCheckLabelHandler } from "../server/handler.js";

export default { fetch: createCheckLabelHandler(readFakeLabel) };
```

- [ ] **Step 3: `tests/text.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { containsText, containsWord } from "../server/text.js";

describe("containsWord", () => {
  it.each([
    ["Zucker, SÜT tozu", "süt"],
    ["İNCİR, un", "incir"],
    ["ISPANAK", "ıspanak"],
    ["WEISSWEIN", "weißwein"],
    ["su\u0308t tozu", "süt"],
    ["Paprika (hot\n pepper), salt", "Hot Pepper"],
    ["Säuerungsmittel: E330.", "e330"],
  ])("B1 finds the whole word in %j", (text, word) => {
    expect(containsWord(text, word)).toBe(true);
  });

  it.each([
    ["Weizenmehl", "ei"],
    ["Tomatenmark", "tomaten"],
    ["Zucker", "süt"],
  ])("B2 does not find part of a word in %j", (text, word) => {
    expect(containsWord(text, word)).toBe(false);
  });

  it("B3 treats special characters in a trigger as plain text", () => {
    expect(containsWord("Zucker, Salz", "z.*")).toBe(false);
  });
});

describe("containsText", () => {
  it("B4 finds a part of the text, ignoring case and line breaks", () => {
    expect(containsText("Weizenmehl, TOMATEN\nMARK 20%", "Tomaten Mark")).toBe(true);
  });

  it("B5 does not accept missing or empty text", () => {
    expect(containsText("Weizenmehl", "Tomatenmark")).toBe(false);
    expect(containsText("Weizenmehl", "  ")).toBe(false);
  });
});
```

- [ ] **Step 4: `tests/checkLabel.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { checkLabel, InvalidReadingError } from "../server/checkLabel.js";

const tomatoMatch = { original: "Tomatenmark", english: "tomato paste", reason: "Made from tomatoes" };
const spiceMatch = { original: "Gewürze", english: "spices", reason: "Spices are not specified" };

function reading(results: unknown[], changes: object = {}) {
  return {
    status: "ok",
    ingredientsText: "Weizenmehl, Tomatenmark, Gewürze, Zucker",
    ingredients: [
      { original: "Weizenmehl", english: "wheat flour" },
      { original: "Tomatenmark", english: "tomato paste" },
      { original: "Gewürze", english: "spices" },
      { original: "Zucker", english: "sugar" },
    ],
    results,
    traces: [],
    ...changes,
  };
}

const notFound = (trigger: string) => ({ trigger, verdict: "not_found", matches: [] });

describe("valid readings", () => {
  it("B6 returns found, possible and not_found in the order of the request", () => {
    const answer = reading([
      notFound("caffeine"),
      { trigger: "hot pepper", verdict: "possible", matches: [spiceMatch] },
      { trigger: "tomato", verdict: "found", matches: [tomatoMatch] },
    ]);
    expect(checkLabel(answer, ["tomato", "hot pepper", "caffeine"])).toEqual(
      reading([
        { trigger: "tomato", verdict: "found", matches: [tomatoMatch] },
        { trigger: "hot pepper", verdict: "possible", matches: [spiceMatch] },
        notFound("caffeine"),
      ]),
    );
  });

  it("B7 keeps not_found when the ingredient is only a trace", () => {
    const answer = reading([notFound("hazelnut")], { traces: ["hazelnut"] });
    expect(checkLabel(answer, ["hazelnut"])).toMatchObject({
      results: [notFound("hazelnut")],
      traces: ["hazelnut"],
    });
  });

  it.each(["blurry", "cut_off", "no_ingredients"])("B8 passes on unreadable: %s", (reason) => {
    expect(checkLabel({ status: "unreadable", reason }, ["tomato"])).toEqual({ status: "unreadable", reason });
  });
});

describe("trigger written on the label", () => {
  const sugar = { original: "Zucker", english: "sugar", reason: "Written on the label" };

  it("B9 turns not_found into found", () => {
    expect(checkLabel(reading([notFound("zucker")]), ["zucker"])).toMatchObject({
      results: [{ trigger: "zucker", verdict: "found", matches: [sugar] }],
    });
  });

  it("B10 turns possible into found and keeps the AI match", () => {
    const answer = reading([{ trigger: "zucker", verdict: "possible", matches: [spiceMatch] }]);
    expect(checkLabel(answer, ["zucker"])).toMatchObject({
      results: [{ trigger: "zucker", verdict: "found", matches: [sugar, spiceMatch] }],
    });
  });

  it("B11 works when the ingredient list misses the word", () => {
    const answer = reading([notFound("zucker")], { ingredients: [{ original: "Gewürze", english: "spices" }] });
    expect(checkLabel(answer, ["zucker"])).toMatchObject({
      results: [
        { verdict: "found", matches: [{ original: "zucker", english: "zucker", reason: "Written on the label" }] },
      ],
    });
  });
});

describe("invalid readings", () => {
  it.each([
    ["not an object", "sorry, I cannot read this"],
    ["empty ingredients", reading([notFound("tomato")], { ingredients: [] })],
    ["empty text", reading([notFound("tomato")], { ingredientsText: " " })],
    ["a missing trigger", reading([])],
    ["a trigger answered twice", reading([notFound("tomato"), notFound("tomato")])],
    ["an unknown trigger", reading([notFound("tomato"), notFound("milk")])],
    ["found without a match", reading([{ trigger: "tomato", verdict: "found", matches: [] }])],
    ["possible without a match", reading([{ trigger: "tomato", verdict: "possible", matches: [] }])],
    ["not_found with a match", reading([{ trigger: "tomato", verdict: "not_found", matches: [tomatoMatch] }])],
    [
      "a match that is not on the label",
      reading([{ trigger: "tomato", verdict: "found", matches: [{ ...tomatoMatch, original: "Ketchup" }] }]),
    ],
  ])("B12 rejects %s", (_name, answer) => {
    expect(() => checkLabel(answer, ["tomato"])).toThrow(InvalidReadingError);
  });
});
```

- [ ] **Step 5: `tests/handler.test.ts`**

```ts
import { inspect } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCheckLabelHandler } from "../server/handler.js";
import type { LabelReader } from "../server/types.js";

const image = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64");

const reader: LabelReader = async ({ triggers }) => ({
  status: "ok",
  ingredientsText: "Weizenmehl",
  ingredients: [{ original: "Weizenmehl", english: "wheat flour" }],
  results: triggers.map((trigger) => ({ trigger, verdict: "not_found", matches: [] })),
  traces: [],
});

function post(body: unknown, readLabel = reader, options?: { timeoutMs?: number }) {
  const request = new Request("http://localhost/api/check-label", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return createCheckLabelHandler(readLabel, options)(request);
}

describe("requests", () => {
  it("B13 returns the checked label", async () => {
    const response = await post({ image, triggers: ["tomato"] });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      results: [{ trigger: "tomato", verdict: "not_found" }],
    });
  });

  it("B14 trims triggers and removes duplicates", async () => {
    const response = await post({ image, triggers: ["Tomato ", "tomato", "milk"] });
    const body = (await response.json()) as { results: { trigger: string }[] };
    expect(body.results.map((r) => r.trigger)).toEqual(["Tomato", "milk"]);
  });

  it("B15 accepts only POST", async () => {
    const response = await createCheckLabelHandler(reader)(new Request("http://localhost/api/check-label"));
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
  });

  it.each([
    ["broken JSON", "{"],
    ["no image", { triggers: ["tomato"] }],
    ["an image that is not JPEG", { image: Buffer.from("hello").toString("base64"), triggers: ["tomato"] }],
    ["no triggers", { image, triggers: [] }],
    ["an empty trigger", { image, triggers: [" "] }],
    ["a trigger over 50 characters", { image, triggers: ["a".repeat(51)] }],
    ["more than 30 triggers", { image, triggers: Array.from({ length: 31 }, (_, i) => `t${i}`) }],
  ])("B16 rejects %s with 400", async (_name, body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "invalid_request" } });
  });

  it("B17 rejects a body over 4 MB with 413", async () => {
    const response = await post("a".repeat(4_000_001));
    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ error: { code: "too_large" } });
  });
});

describe("AI failures", () => {
  const log = vi.spyOn(console, "error");
  beforeEach(() => void log.mockReset().mockImplementation(() => {}));
  afterEach(() => void log.mockReset());

  const message = "Couldn't check right now, please try again";
  // JSON.stringify turns an Error into {}, so a logged error message would go unnoticed.
  const logged = () => inspect(log.mock.calls, { depth: null });

  it.each<[string, LabelReader]>([
    ["the AI call fails", async () => { throw new Error("secret label text"); }],
    ["the AI answer is invalid", async () => ({ status: "ok" })],
  ])("B18 returns 502 when %s", async (_name, readLabel) => {
    const response = await post({ image, triggers: ["tomato"] }, readLabel);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: { code: "label_check_failed", message } });
    expect(log).toHaveBeenCalledOnce();
    expect(logged()).not.toMatch(/secret label text|tomato/);
  });

  it("B19 returns 504 and cancels the call when the AI does not answer", async () => {
    let signal: AbortSignal | undefined;
    const silent: LabelReader = (_request, s) => {
      signal = s;
      return new Promise(() => {});
    };
    const response = await post({ image, triggers: ["tomato"] }, silent, { timeoutMs: 20 });
    expect(response.status).toBe(504);
    expect(await response.json()).toEqual({ error: { code: "timeout", message } });
    expect(signal?.aborted).toBe(true);
    expect(log).toHaveBeenCalledOnce();
    expect(logged()).not.toMatch(/tomato/);
  });
});
```

- [ ] **Step 6: `tests/devApi.test.ts`**

```ts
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
```

- [ ] **Step 7: Testlerin doğru sebeple kaldığını gör**

`npm test`: 46 testin hepsi "Not implemented" yüzünden kalır, komut kendiliğinden biter. `npm run build`: geçer.

- [ ] **Step 8: `verifier` test kontrolünü yapar**

FAIL gelirse `test-writer` düzeltir, en fazla 3 kez. PASS gelince:

```bash
git add frontend docs
git commit -m "test: add label check tests with a fake AI answer"
git tag loop-start-1a
```

---

# Bölüm B: Döngü

Sadece `frontend/api/`, `frontend/server/` ve depo kökündeki `progress.md` değişir. Her turdan sonra `progress.md` dosyasına bir satır yazılır. Commit yok.

### Task 3: Metin karşılaştırma

**Files:** Modify `frontend/server/text.ts`. Test: `frontend/tests/text.test.ts`

**Interfaces:** Produces: `normalizeText`, `containsText`, `containsWord`

- [ ] **Step 1: `normalizeText`**

Bu sırayla: `normalize("NFKC")`, yumuşak tireyi (`\u00AD`) sil, `toLowerCase()`, birleşen noktayı (`\u0307`) sil, `ı` → `i`, `ß` → `ss`, art arda boşlukları tek boşluk yap, `trim()`.

- [ ] **Step 2: `containsText` ve `containsWord`**

İkisi de iki tarafı `normalizeText` ile hazırlar, aranan boşsa `false` döner. `containsWord` için kelimenin önünde ve arkasında harf veya rakam olmamalı: `(?<![\p{L}\p{N}])…(?![\p{L}\p{N}])`, `u` bayrağıyla. Trigger'daki özel karakterler kaçışlanır.

- [ ] **Step 3:** `npx vitest run tests/text.test.ts` → hepsi geçer.

### Task 4: Yapay zekâ cevabının denetimi

**Files:** Modify `frontend/server/checkLabel.ts`. Test: `frontend/tests/checkLabel.test.ts`

**Interfaces:** Consumes: Task 3 fonksiyonları, `LabelResult`. Produces: `checkLabel`, `InvalidReadingError`

- [ ] **Step 1: Biçim kontrolü**

Zod ile `LabelResult` şeması, `status` alanına göre iki biçim. `ingredientsText` boşluk dışında en az 1 karakter, `ingredients` en az 1 öğe. Uymayan cevap `InvalidReadingError` olur. Hata mesajına etiket metni yazılmaz.

- [ ] **Step 2: Tutarlılık kontrolü**

Trigger'lar `normalizeText` ile eşleştirilir, sonuç istekteki yazım ve sırayla döner. Eksik, fazla veya tekrarlı trigger, eşleşmesiz `found`/`possible`, eşleşmeli `not_found` ve `containsText(ingredientsText, match.original)` sağlamayan eşleşme `InvalidReadingError` olur.

- [ ] **Step 3: Birebir kelime kontrolü**

Tutarlılık kontrolünden sonra çalışır. Sonuç `found` değilse ve `containsWord(ingredientsText, trigger)` doğruysa sonuç `found` olur. Başa `{ original, english, reason: "Written on the label" }` eklenir, yapay zekânın eşleşmeleri arkasında kalır. `original` ve `english`, kelimeyi içeren ilk `ingredients` öğesinden gelir. Öyle bir öğe yoksa ikisi de trigger'ın kendisidir.

- [ ] **Step 4:** `npx vitest run tests/checkLabel.test.ts` → hepsi geçer.

### Task 5: İstek, hatalar ve sahte okuyucu

**Files:** Modify `frontend/server/handler.ts`, `frontend/server/fakeLabelReader.ts`. Test: `frontend/tests/handler.test.ts`, `frontend/tests/devApi.test.ts`

**Interfaces:** Consumes: `checkLabel(reading, triggers)`, `normalizeText`, `LabelReader`. Produces: çalışan `POST /api/check-label`

- [ ] **Step 1: İstek kontrolü**

Sıra: metot, boyut (gövde 4.000.000 bayttan büyükse `413`), JSON, alanlar. `image` geçerli base64 olmalı ve JPEG başlangıcıyla (`FF D8 FF`) başlamalı. Trigger'lar kırpılır, `normalizeText` sonucuna göre tekrarlar silinir, ilk yazım kalır. 30 sınırı tekrarlar silinmeden uygulanır. Hata gövdesi her zaman `{ "error": { "code", "message" } }`:

| Durum | `code` | `message` |
|---|---|---|
| 405 | `method_not_allowed` | `Use POST` |
| 400 | `invalid_request` | `Send a JPEG photo and 1 to 30 triggers` |
| 413 | `too_large` | `The photo is too large` |
| 502 | `label_check_failed` | `Couldn't check right now, please try again` |
| 504 | `timeout` | `Couldn't check right now, please try again` |

- [ ] **Step 2: Yapay zekâ çağrısı ve hatalar**

`readLabel`, bir `AbortSignal` ile çağrılır. Süre dolunca sinyal iptal edilir ve okuyucu sinyali dinlemese bile `504` döner. Zamanlayıcı her durumda temizlenir. `502` ve `504` için `console.error` bir kez çağrılır ve sadece `code` ile hatanın `name` değerini yazar, `message` değerini yazmaz.

- [ ] **Step 3: `readFakeLabel`**

Fotoğrafa bakmaz. Hep `"Weizenmehl, Tomatenmark, Gewürze, Zucker"` etiketini okumuş gibi davranır. Dört içindekiler öğesi ve `traces: ["hazelnut"]` döner. Trigger `normalizeText` sonrasında:
- `tomato`, `tomate`, `domates` → `found`, eşleşme `Tomatenmark` / `tomato paste` / `Made from tomatoes`
- `hot pepper`, `chili`, `acı biber` → `possible`, eşleşme `Gewürze` / `spices` / `Spices are not specified`
- diğerleri → `not_found`. "Zucker" da böyledir, onu birebir kelime kontrolü yakalar.

Dosyanın başına bunun sahte olduğu ve 2. adımda Mistral ile değişeceği yazılır.

- [ ] **Step 4:** `npm test` → 46 test geçer. `npm run build` ve `npm run lint` → hatasız.

- [ ] **Step 5: `verifier` ajanını çalıştır**

`RESULT: PASS` beklenir. FAIL gelirse sorunlar bir sonraki turun girdisidir.

- [ ] **Step 6: Elle dene**

`npm run dev` açıkken:

```bash
curl -s -X POST http://localhost:5173/api/check-label \
  -H "content-type: application/json" \
  -d '{"image":"/9j/4A==","triggers":["domates","acı biber","kafein","Zucker"]}'
```

Beklenen sonuçlar sırayla: `found`, `possible`, `not_found`, `found`.

- [ ] **Step 7: Commit et**

```bash
git add frontend/api frontend/server progress.md
git commit -m "feat: add label check endpoint with a fake AI answer"
```
