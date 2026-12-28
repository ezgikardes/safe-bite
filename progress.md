# İlerleme: Story 1.4

Başlangıç etiketi: `loop-start-4` (testler `verifier`'dan geçip commit edilince konur). Kurallar: `docs/loop-spec.md`.
Spec: `docs/features/label-check/spec.md`, "Story 1.4". Önceki story'lerin kaydı git geçmişindedir.

## Test grupları

Hepsi `frontend/tests/e2e/retry.spec.ts` içinde. Mesajı değişen F4, F5, F19 ve F20 birinci grupla geçer.

| Sıra | Grup | Kontroller |
|---|---|---|
| 1 | `messages` | F27, F28 |
| 2 | `try again` | F29, F30, F33, F34 |
| 3 | `slow answer` | F31, F32 |
| 4 | `layout` | F35 |

**Tur sınırı:** 4 grup + 3 = **7 tur**.

## Turlar

| Tur | Test grubu | Değişiklik | Sonuç |
|---|---|---|---|

## Kararlar

- **Port:** 5174 başka bir süreçte dolu, ekran testleri aynı ayarlarla başka portta çalışır (geçici, git'e girmeyen ayar
  dosyası).
- **F28:** genel mesaj bugün de göründüğü için bu testler kod yazılmadan da geçer.
- **10 saniye:** 45 saniye gibi, isteğin gönderilmesiyle başlar.
- **Tekrar denemede sayaçlar:** spec bekleme ekranının aynı olmasını ister ama bunu ölçen satır yok. Son kontrolde kod
  okunarak bakılır.
