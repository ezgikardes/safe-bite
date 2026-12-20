# İlerleme: Story 1.1, adım a

Başlangıç etiketi: `loop-start-1a`. Kurallar: `docs/loop-spec.md`.

## Turlar

| Tur | Test grubu | Değişiklik | Sonuç |
|---|---|---|---|
| 1 | `text.test.ts`, `containsWord` (B1-B3) | `server/text.ts`: `normalizeText` ve `containsWord` yazıldı | Grup geçti (11/11). Toplam 11/46, build geçti |
| 2 | `text.test.ts`, `containsText` (B4-B5) | `server/text.ts`: `containsText` yazıldı | Grup geçti (2/2). Toplam 13/46, build geçti |
| 3 | `checkLabel.test.ts`, `valid readings` (B6-B8) | `server/checkLabel.ts`: Zod ile biçim kontrolü ve trigger eşleştirme yazıldı, sonucu olmayan trigger reddediliyor | Grup geçti (5/5), B12 örneklerinin 4'ü de geçti. Toplam 22/46, build geçti |
| 4 | `checkLabel.test.ts`, `invalid readings` (B12) | `server/checkLabel.ts`: sonuç sayısı, sonuç ile eşleşme uyumu ve eşleşmenin etikette geçmesi kontrol ediliyor | Grup geçti (10/10). Toplam 28/46, build geçti |
| 5 | `checkLabel.test.ts`, `trigger written on the label` (B9-B11) | `server/checkLabel.ts`: etikette tam kelime olarak geçen trigger, tutarlılık kontrollerinden sonra `found` yapılıyor | Grup geçti (3/3). Toplam 31/46, build geçti |
| 6 | `handler.test.ts`, `requests` (B13-B17) | `server/handler.ts`: istek kontrolü, 400/405/413 hataları ve geçerli istekte `readLabel` + `checkLabel` yazıldı | Grup geçti (11/11). Toplam 42/46, build geçti |
| 7 | `handler.test.ts`, `AI failures` (B18-B19) | `server/handler.ts`: 502, 504, 30 saniyelik zaman aşımı, sinyalin iptali ve log yazıldı. `server/checkLabel.ts`: birebir kelime kuralı yalnızca okunan metinde geçen içindekiler öğesini kullanıyor | Grup geçti (3/3). Toplam 45/46, build geçti |
| 8 | `devApi.test.ts` (B20) | `server/fakeLabelReader.ts`: sahte okuyucu yazıldı. `server/checkLabel.ts`: `InvalidReadingError` hatasına logda görünecek adı verildi | Grup geçti (1/1). Toplam 46/46, build ve lint geçti |

## Kararlar

- **Tur 6:** 50 karakter sınırı, trigger'ın baştaki ve sondaki boşlukları silindikten sonra uygulanır. Plan ve spec bunu
  açıkça söylemiyor.
- **Tur 7:** Yapay zekâ çağrısı `Error` olmayan bir şey fırlatırsa loga hata adı yerine `UnknownError` yazılır.
