# İlerleme: Story 1.2

Başlangıç etiketi: `loop-start-2-v2` (testler `verifier`'dan geçip commit edilince konur). Kurallar: `docs/loop-spec.md`.
Spec: `docs/features/label-check/spec.md`, "Story 1.2". Story 1.1'in kaydı git geçmişindedir.

## Test grupları

Hepsi `frontend/tests/e2e/label-details.spec.ts` içinde:

| Sıra | Grup | Kontroller |
|---|---|---|
| 1 | `matches` | F11, F12, F13, F14, F15 |
| 2 | `traces note` | F16, F17 |
| 3 | `label text` | F18 |
| 4 | `malformed details` | F19 |
| 5 | `new photo` | F20 |
| 6 | `layout` | F21, F22 |

**Tur sınırı:** 6 grup + 3 = **9 tur**.

## Turlar

| Tur | Test grubu | Değişiklik | Sonuç |
|---|---|---|---|

## Kararlar

- **Branch:** `backend-v2` üzerinden yeni `feature/2-match-details`. Eski `feature/2-label-matches`'ten yalnızca spec
  commit'i alındı. Testler kullanıcının isteğiyle alınmadı, `test-writer` sıfırdan yazar.
- **Etiket:** `loop-start-2` eski branch'i gösterdiği için `loop-start-2-v2` kullanılır.
- **F19 sayısı:** spec "6 örnek" diyor, son maddede iki durum var (`original` boş, `english` yok). İkisi ayrı test, toplam 7.
- **Yer:** eser miktar notu ve okunan metin sonuç kartının içindedir (F22 "kart içinde kalır").
- **Boşluklar:** `original` ve `english` ekrana baştaki ve sondaki boşluklar atılarak yazılır. Yalnızca boşluktan oluşan
  `original` boş sayılır, cevap reddedilir.
- **Satır sonu:** `ingredientsText` olduğu gibi tek paragrafa konur, içindeki satır sonları ekranda boşluk gibi görünür.

## Son kontrolde kod okunarak bakılacaklar

Testleri yok, spec'te veya "Kararlar"da yazıyor:

- `not_found` sonucunda `matches` dolu gelse bile eşleşme satırı görünmez.
- `original` ve `english` boşluklar atılarak karşılaştırılır. Yalnızca boşluktan oluşan `original` reddedilir.
- Konsola yazılmaz.
