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
| 1 | `tryLabels.test.ts`, `cost` (B29) | `scripts/usage.ts`: `estimateCostCents` yazıldı, 1 milyon token fiyat tablosu, bilinmeyen modelde "unknown" | Grup geçti (4/4). Toplam 51/66, build geçti |
| 2 | `tryLabels.test.ts`, `call limit` (B30) | `scripts/usage.ts`: `checkCallLimit` yazıldı, önceki çağrı + fotoğraf sayısı 38'i geçerse reddeder ve kalan hakkı (en az 0) döner | Grup geçti (3/3). Toplam 54/66, build geçti |
| 3 | `mistralLabelReader.test.ts`, `request` (B21-B22) | `server/mistralLabelReader.ts`: Mistral'e tek `fetch` POST'u (başlıklar, model, mesajlar, `json_schema` şeması, `max_tokens`, `signal`); cevap okuma sonraki gruplarda | Grup geçti (2/2). Toplam 57/66, build geçti |
| 4 | `mistralLabelReader.test.ts`, `valid answer` (B23) | `server/mistralLabelReader.ts`: `choices[0].message.content` JSON olarak parse edilip olduğu gibi döner; `usage` değerleri `onUsage`'e `{ promptTokens, completionTokens }` olarak gider; hata durumları sonraki grupta | Grup geçti (1/1). Toplam 63/66 (kalan 3 test `failures` grubunda), build geçti |
| 5 | `mistralLabelReader.test.ts`, `failures` (B24-B25) | `server/mistralLabelReader.ts`: `MistralReaderError` eklendi. Anahtar yoksa `fetch` çağrılmadan hata, 2xx dışı durumda yalnızca durum koduyla hata, `finish_reason` `stop` değilse veya içerik JSON değilse kendi mesajıyla hata, iptal sarılmadan geçer | Grup geçti (7/7). Toplam 66/66, build ve lint geçti. Gruplar 6 (B26-B27) ve 7 (B28) de geçtiği için ayrı tur almadı |
| 6 | testi yok: okuyucu seçimi ve deneme komutu | `api/check-label.ts`: `LABEL_READER=fake` ise sahte, değilse Mistral okuyucusu (ortam değişkenleri istek anında okunur). `scripts/tryLabels.ts`: `main()` yazıldı (anahtar ve çağrı sınırı denetimi, `sips` ile JPEG, handler üzerinden okuma, `usage.csv`). `scripts/usage.ts`: CSV yardımcıları eklendi | Otomatik test yok, L3-L7 ile elle denenecek. Toplam 66/66, build ve lint geçti |
| R | review düzeltmesi (sınıra sayılmaz), testler kilitli | `mistralLabelReader.ts`: talimata eser miktar cümlesi yalnızca `traces`'e girer kuralı eklendi; cevap bir kez parse edilir, `usage` `finish_reason` kontrolünden önce `onUsage`'e verilir. `tryLabels.ts`: usage gelmediyse token ve ücret "unknown" (ekran, CSV, toplamda "at least X, N unknown"); `sips` yalnızca uzun kenar 1540'tan büyükse küçültür; adı nokta ile başlayan dosyalar atlanır. `usage.ts`: CSV satırı token için "unknown" kabul eder | Toplam 66/66, build ve lint geçti |
| L3-1 | L3'te bulundu, spec'e uyan düzeltme (testi yok) | `mistralLabelReader.ts`: talimat bölünen kelimeler, eser miktar cümlesi ve `found`/`possible` ayrımı için netleştirildi. `scripts/tryLabels.ts`: cevap reddedilince nedeni yazılıyor | 66/66, build ve lint geçti. Etkisi ancak gerçek çağrıda görülür |
| L3-2 | L3'te bulundu: `split words` (B31-B32), `split words on the label` (B33-B34) | `server/text.ts`: karşılaştırma, satır sonunda bölünen kelimeyi birleşik haliyle aynı sayıyor. Başlangıç etiketi `loop-start-1b2` | 75/75, build ve lint geçti |
| L3-3 | L3'te bulundu: varsayılan model (B21-B22), `quotes that are not on the label` (B35-B36) | `mistralLabelReader.ts`: varsayılan model 8B, talimatta "içeren madde de `found`". `server/checkLabel.ts`: etikette olmayan eşleşme atılıyor, geçerli eşleşme kalmazsa cevap reddediliyor. Başlangıç etiketi `loop-start-1b3` | 77/77, build ve lint geçti. L3 8B ile 3 denemede 3 kez doğru |
| L4-1 | L4 sırasında kullanıcı onayıyla (B30) | `scripts/usage.ts`: çağrı sınırı 38'den 100'e çıktı. Başlangıç etiketi `loop-start-1b4` | 77/77, build ve lint geçti |
| L4-2 | L4'te bulundu: yan giden fotoğraf ve fazla kolay "bulanık" (B37-B38) | `scripts/orientation.ts`: EXIF yönü okunuyor ve EXIF siliniyor. `scripts/tryLabels.ts`: fotoğraf dik çevrilip EXIF'siz gönderiliyor. `mistralLabelReader.ts`: talimat, `unreadable` demeden önce okumayı denemesini istiyor (etkisi ancak gerçek çağrıda görülür). Başlangıç etiketi `loop-start-1b5` | 91/91, build ve lint geçti |
| L4-3 | L4'te bulundu: yarım fotoğrafta model eksik kelimeleri uydurup `not_found` dedi (B39-B40) | `mistralLabelReader.ts`: cevap `{ linesLeavePhoto, reading }` biçiminde isteniyor; satırlar fotoğraftan taşıyorsa ve okuma `ok` ise `cut_off` dönüyor; talimata bu soru eklendi. Başlangıç etiketi `loop-start-1b6` | 95/95, build ve lint geçti |
| L4-4 | L4'te bulundu: "basilico 21%" metne yazılmadı, `basil` `not_found` çıktı (B30) | `mistralLabelReader.ts`: talimat içindekiler listesini kelime kelime, atlamadan yazdırıyor (etkisi ancak gerçek çağrıda görülür). `scripts/usage.ts`: çağrı sınırı 100'den 150'ye çıktı. Başlangıç etiketi `loop-start-1b7` | 95/95, build ve lint geçti |
| L4-5 | L4'te bulundu: tek çağrıda model maddeleri atlıyordu (B21-B27, B29, B30, B39-B43) | `mistralLabelReader.ts`: önce OCR 3 okuyor, sonra 8B metinde arıyor; okunamayan fotoğraf aramadan önce eleniyor. `scripts/usage.ts`: OCR sayfa ücreti, çağrı sınırı 200. `scripts/tryLabels.ts`: her çağrı `usage.csv`'ye ayrı satır, fotoğraf başına 2 planlı çağrı. Başlangıç etiketi `loop-start-1b8`. `mistralLabelReader.ts`: OCR isteği artık `confidence_scores_granularity: "word"` (spec adım b), çünkü `page` ortalaması uydurulmuş metne yüksek puan veriyor; okunan alan aynı. Başlangıç etiketi `loop-start-1b9` | 110/110, build ve lint geçti. Etkisi ancak gerçek çağrıda görülür |
| L4-6 | review bulgusu (B44-B46), testler kilitli | `mistralLabelReader.ts`, `text.ts`: `ingredientsText` artık OCR metninden kesiliyor, tek sayfa ve 0-1 puan denetleniyor, `cut_off` her tireyi tanıyor. `scripts/tryLabels.ts`: `usage.csv` satırı çağrı biter bitmez yazılıyor, okunamayan `usage.csv`'de komut duruyor, diğer hatalarda yalnızca ad yazılıyor. Başlangıç etiketi `loop-start-1b10` | 121/121, build ve lint geçti |
| L4-7 | verifier FAIL (B30 ve B44-B46 düzeltmesinin devamı) | `scripts/tryLabels.ts`: `usage.csv`'ye yazılabildiği ilk ücretli çağrıdan önce denetleniyor; yazma hatasında başka çağrı yapılmadan komut hata mesajı ve exit 1 ile duruyor. `text.ts`: `findWords` metinde hiç olmayan maddeyi dilimleri denemeden eliyor (3.000 karakterlik maddede ~3,6 sn yerine 1 ms altı) | 121/121, build ve lint geçti. Sahte `fetch` ile denendi: salt okunur `usage.csv`'de 0 istek |
| L4-8 | L4'te bulundu: model eser miktar cümlesini alıntılayınca bütün cevap reddediliyordu (B12, B35-B36, B47-B48) | `server/checkLabel.ts`: geçerli eşleşmesi kalmayan `found`/`possible` reddedilmiyor, eşleşmesiz `possible` dönüyor; trigger metinde birebir geçiyorsa `found`. `mistralLabelReader.ts`: talimat, yalnızca eser miktar cümlesinde geçen trigger için `not_found` diyor (gerçek çağrıda denendi). Başlangıç etiketi `loop-start-1b11` | 124/124, build ve lint geçti |
| L4-9 | review bulgusu (B44-B46, B49-B51), testler kilitli | `text.ts`: `findWords` yalnızca harf ve rakamları karşılaştırıyor, maddenin OCR'da da duran işaretlerini dilime alıyor. `mistralLabelReader.ts`: ilk madde bulunamazsa metin baştan, son madde bulunamazsa sona kadar alınıyor; harf/rakamsız maddeler yok sayılıyor. Başlangıç etiketi `loop-start-1b12` | 132/132, build ve lint geçti |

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
- **Varsayılan model 8B (kullanıcı onayladı):** 3B, L3 etiketindeki "getrocknete Tomaten"i hiç okumadı ve `not_found` dedi.
- **Okuma OCR 3, arama 8B (kullanıcı onayladı):** tek çağrıda model etiketteki maddeleri atlayabiliyordu. Ayrıntı spec'te,
  "Neden iki çağrı".
- **Eser miktar cümlesi kodla atlanmıyor (kullanıcı onayladı):** her dil için ayrı kalıp gerekir. Bedeli en fazla
  fazladan `found`.
