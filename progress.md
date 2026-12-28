# İlerleme: Story 1.3

Başlangıç etiketi: `loop-start-3` (testler `verifier`'dan geçip commit edilince konur). Kurallar: `docs/loop-spec.md`.
Spec: `docs/features/label-check/spec.md`, "Story 1.3". Önceki story'lerin kaydı git geçmişindedir.

## Test grupları

Hepsi `frontend/tests/e2e/unreadable.spec.ts` içinde:

| Sıra | Grup | Kontroller |
|---|---|---|
| 1 | `reasons` | F23, F24 |
| 2 | `new photo` | F25 |
| 3 | `layout` | F26 |

**Tur sınırı:** 3 grup + 3 = **6 tur**.

## Turlar

| Tur | Test grubu | Değişiklik | Sonuç |
|---|---|---|---|
| 1 | `reasons` | `utils/unreadableMessages.ts` eklendi; `checkLabel` bilinen nedeni döndürür; Scan başlık, öneri ve dolu düğme gösterir | Geçti. `npm test` 134/134, build ve lint temiz, ekran testleri 45/45 (`new photo` ve `layout` da geçti) |
| 2 | görünüm düzeltmesi | Okunamayan etikette düğmede simge yok, `px-4`, üstünde `mt-1`: 390 pikselde tek satır | Geçti. `npm test` 134/134, build ve lint temiz, ekran testleri 45/45 |
| L16-1 | elle deneme düzeltmesi (kullanıcı onayladı, tur sınırına sayılmaz) | `blurry` başlığı ve önerisi spec tablosuna eşitlendi. Neden: net ama kenarı kesik IMG_9596 "bulanık" mesajı aldı, çünkü backend `blurry`'yi OCR güven puanına (<0,8) göre verir | Geçti. `npm test` 134/134, build ve lint temiz, ekran testleri 45/45 |

## Kararlar

- **Port:** 5174 başka bir süreçte dolu olduğu için ekran testleri aynı ayarlarla 5187'de çalışır (geçici, git'e girmeyen
  ayar dosyası).
- **F24:** genel mesaj bugün de göründüğü için bu testler kod yazılmadan da geçer.
- **Dolu düğme:** okunamayan etikette ilk ekrandaki düğmenin dolgusu ve rengi kullanılır, ama kamera simgesi yalnızca ilk
  ekrandadır ve yatay iç boşluk daha küçüktür (`px-4`), böylece 390 pikselde yazı tek satırda durur.
- **Yarım liste (L17):** `14 %, 1` ile biten kesik bir liste tam sayıldı. Kuralı genişletmek ve sonuç ekranına not koymak
  önerildi, kullanıcı gerek görmedi (2026-12-28). Spec'teki "Bilinen eksik" geçerli.
