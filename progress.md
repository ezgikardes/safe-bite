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

## Kararlar

- **Port:** 5174 başka bir süreçte dolu olduğu için ekran testleri aynı ayarlarla 5187'de çalışır (geçici, git'e girmeyen
  ayar dosyası).
- **F24:** genel mesaj bugün de göründüğü için bu testler kod yazılmadan da geçer.
