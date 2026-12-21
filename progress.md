# İlerleme: Story 1.1, adım b

Başlangıç etiketi: `loop-start-1b`. Kurallar: `docs/loop-spec.md`. Spec: `docs/features/label-check/spec.md`, "Adım b".
Adım a'nın kaydı git geçmişinde (`loop-start-1a`).

## Test grupları

| Sıra | Dosya | Grup | Kontroller |
|---|---|---|---|
| 1 | `tryLabels.test.ts` | `cost` | B29 |
| 2 | `tryLabels.test.ts` | `call limit` | B30 |
| 3 | `mistralLabelReader.test.ts` | `request` | B21-B22 |
| 4 | `mistralLabelReader.test.ts` | `valid answer` | B23 |
| 5 | `mistralLabelReader.test.ts` | `failures` | B24-B25 |
| 6 | `handler.test.ts` | `Mistral reader` | B26-B27 |
| 7 | `testGuard.test.ts` | (dosya) | B28, kurulumdan beri geçiyor |
| 8 | testi yok | `api/check-label.ts` okuyucu seçimi ve `scripts/tryLabels.ts` komutu | L3-L7 ile elle |

**Tur sınırı:** 8 grup + 3 = **11 tur**.

## Turlar

| Tur | Test grubu | Değişiklik | Sonuç |
|---|---|---|---|

## Kararlar

- **Kurulum:** `label-photos/` satırı kökteki `.gitignore`'a yazıldı (`frontend/label-photos/`). Spec
  `frontend/.gitignore` diyor ama o dosya yok, `.env*` de zaten kökte.
- **Kurulum:** Build'in `scripts/` klasörünü de kontrol etmesi için `tsconfig.server.json`'a `scripts` eklendi.
- **Kurulum:** `try-labels`, TypeScript dosyasını paket eklemeden Vite'ın `runnerImport`'u ile çalıştırır
  (`scripts/run.mjs`).
- **Testler:** B21 trigger olarak `tomato` yerine `zz-test-trigger` ve `süt` gönderir. **Neden:** `tomato` talimat
  metninde örnek olarak geçebilir, o zaman trigger gönderilmese de test geçerdi. Beklenen davranış aynı.
- **Testler:** B24 iki örnekle yazıldı: boş anahtar ve hiç anahtar yok.
- **Grup 8:** Okuyucu seçimi ve deneme komutunun ana akışı için otomatik test yok (spec öyle). Son turda yazılır,
  `verifier` ve elle deneme kontrol eder.
