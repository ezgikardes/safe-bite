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
| 1 | `matches` | `LabelResults.tsx`: `found` ve `possible` sonuçlarının altında eşleşme satırları | Grup geçti (6/6). `test:e2e` 26/39, kalan 13 sonraki grupların. `npm test` 132/132, build ve lint geçti |
| 2 | `traces note` | `checkLabel.ts` `traces`'i denetleyip `results` ile döndürüyor; `Scan.tsx` durumu genişledi; `LabelResults.tsx` eser miktar notunu gösteriyor | Grup geçti (3/3). `test:e2e` 30/39, kalan 9 sonraki grupların. `npm test` 132/132, build ve lint geçti |
| 3 | `label text` | `checkLabel.ts` boş olmayan `ingredientsText`'i döndürüyor; `LabelResults.tsx` not altında başlık ve metni gösteriyor; `Scan.tsx` metni iletiyor | Grup geçti (1/1). `test:e2e` 36/39, kalan 3'ü `malformed details` (eşleşme içi denetimi yok). `npm test` 132/132, build ve lint geçti |
| 4 | `malformed details` | `checkLabel.ts` her eşleşmeyi denetliyor: nesne, `original` boş olmayan metin, `english` metin; `reason` şart değil | Grup geçti (7/7). `test:e2e` 39/39, `npm test` 132/132, build ve lint geçti |
| L15-1 | Elle deneme düzeltmesi (kullanıcı onayladı) | `LabelResults.tsx`: eşleşme satırı, eser miktar notu ve okunan metne `hyphens-auto` eklendi; `wrap-break-word` yedek olarak kaldı. İngilizce kurallar yetmedi: Chrome büyük harfle başlayan kelimeleri (Almanca isimler) bölmedi | `test:e2e` 39/39 (5174 dolu olduğu için geçici ayarla 5187'de), `npm test` 132/132, build ve lint geçti. Ekran görüntüsünde tire eşleşme satırında görünüyor; tarayıcının heceleyemediği kelimeler tiresiz kırılıyor |
| L15-2 | Elle deneme düzeltmesi 2 (kullanıcı onayladı, tur sınırına sayılmaz) | `LabelResults.tsx`: okunan metin ve eşleşmedeki asıl kelime `lang="de"`; üç paragrafta `hyphens-auto`, `wrap-break-word` ve en az 12 harf sınırı | `test:e2e` 39/39 (5174 dolu olduğu için geçici ayarla 5187'de), `npm test` 132/132, build ve lint geçti. Ekran görüntüsünde okunan metinde ve eşleşmedeki Almanca kelimede tire çıkıyor; eser miktar notundaki uzun Almanca kelime İngilizce kurallarla tiresiz kırılıyor (spec'e uygun) |
| L12-1 | Elle deneme düzeltmesi 3 (kullanıcı onayladı, tur sınırına sayılmaz) | `mistralLabelReader.ts`: `readPage` tablo ayraç satırını siliyor, diğer tablo satırlarındaki `\|` işaretlerini boşluğa çevirip satır sonunu kırpıyor | `tables` grubu (B52, B53) geçti. `npm test` 134/134, `test:e2e` 39/39 (5174 dolu olduğu için geçici ayarla 5187'de), build ve lint geçti. Hizalamalı ayraç, tablo olmayan `\|` ve sondaki boş hücre geçici denemeyle doğrulandı |

## Kararlar

- **Branch:** `backend-v2` üzerinden yeni `feature/2-match-details`. Eski `feature/2-label-matches`'ten yalnızca spec
  commit'i alındı. Testler kullanıcının isteğiyle alınmadı, `test-writer` sıfırdan yazar.
- **Etiket:** `loop-start-2` eski branch'i gösterdiği için `loop-start-2-v2` kullanılır.
- **F19 sayısı:** spec "6 örnek" diyor, son maddede iki durum var (`original` boş, `english` yok). İkisi ayrı test, toplam 7.
- **Yer:** eser miktar notu ve okunan metin sonuç kartının içindedir (F22 "kart içinde kalır").
- **Boşluklar:** `original` ve `english` ekrana baştaki ve sondaki boşluklar atılarak yazılır. Yalnızca boşluktan oluşan
  `original` boş sayılır, cevap reddedilir.
- **Satır sonu:** `ingredientsText` olduğu gibi tek paragrafa konur, içindeki satır sonları ekranda boşluk gibi görünür.
- **Tablo satırı (B52, B53):** `|` ile başlayan satırdır. Hizalamalı ayraçlar (`|:---|`) da silinir. Tablo olmayan
  satırdaki `|` etiketin yazısı sayılır ve kalır. Temizlik, okunamadı kurallarından önce yapılır, sondaki boş hücre
  virgülü gizlemez.
- **Sütunlu tablo:** diller yan yana sütunlardaysa hücreler satır satır okunur, listeler karışabilir. Bu düzeltmenin dışında.

## Son kontrolde kod okunarak bakılacaklar

Testleri yok, spec'te veya "Kararlar"da yazıyor:

- `not_found` sonucunda `matches` dolu gelse bile eşleşme satırı görünmez.
- `original` ve `english` boşluklar atılarak karşılaştırılır. Yalnızca boşluktan oluşan `original` reddedilir.
- Konsola yazılmaz.
- Hizalamalı tablo ayracı (`|:---|`) silinir. Tablo olmayan satırdaki `|` kalır. Sondaki boş hücre virgülü gizlemez.
