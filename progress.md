# İlerleme: Story 1.6

Başlangıç etiketi: `loop-start-17` (testler `verifier`'dan geçip commit edilince konur). Kurallar: `docs/loop-spec.md`.
Spec: `docs/features/label-check/spec.md`, "Story 1.6". Önceki story'lerin kaydı git geçmişindedir.

## Test grupları

Hepsi `frontend/tests/e2e/camera.spec.ts` içinde.

| Sıra | Grup | Kontroller |
|---|---|---|
| 1 | `taking a photo` | F43, F44, F46, F47, F51 |
| 2 | `taking another photo` | F45, F49 |
| 3 | `layout` | F48, F50 |

**Tur sınırı:** 3 grup + 3 = **6 tur**.

## Turlar

| Tur | Test grubu | Değişiklik | Sonuç |
|---|---|---|---|
| 1 | `taking a photo` | `Scan.tsx`: tek dosya alanını kullanan kamera düğmesi (yalnızca `pointer: coarse`), dokunmatikte `Choose…` link görünümünde, kamerayla başlayan kontrolden sonra odak | `taking a photo` geçti, diğer iki grup da geçti. `test:e2e` 93/93 (port 5199, geçici ayar), `npm test` 134/134, build ve lint geçti |

## Kararlar

- **Etiket adı:** önceki etiketler gibi issue numarasını taşır (`loop-start-17`).
- **`Try again` sonrası odak:** tekrar deneme yeni bir başlangıç sayılır. Kontrol önce kamerayla başlamış olsa bile
  odak 1.4'teki kurala uyar (F34).
- **Port:** 5174'te 28 Aralık'tan kalma bir `vite` süreci var, durdurulmadı. Ekran testleri aynı ayarlarla başka portta
  çalışır (geçici, git'e girmeyen ayar dosyası).
- **`capture` ne zaman silinir:** `click()`'ten hemen sonra değil (telefon değeri seçici açılırken, sonradan okuyabilir).
  Kullanıcı dosya alanının kendisini kullanmaya başladığında, seçici açılmadan önce silinir (`label` üzerinde
  `pointerdown`, `keydown`, `click`). Kamera düğmesinin kendi `click()` çağrısı bundan hariç tutulur. Kameradan sonra
  öznitelik o ana kadar alanda durur.
- **Review:** "Düzeltilmeli" bulgu yok. İki doküman önerisi (2.2'nin tarafı, tasarımdaki story listesi) düzeltildi, üç kod
  önerisi pull request metnine yazıldı.
