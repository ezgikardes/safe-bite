# İlerleme: Story 1.5

Başlangıç etiketi: `loop-start-5` (testler `verifier`'dan geçip commit edilince konur). Kurallar: `docs/loop-spec.md`.
Spec: `docs/features/label-check/spec.md`, "Story 1.5". Önceki story'lerin kaydı git geçmişindedir.

## Test grupları

Hepsi `frontend/tests/e2e/triggers.spec.ts` içinde.

| Sıra | Grup | Kontroller |
|---|---|---|
| 1 | `scan without triggers` | F36, F37, F38 |
| 2 | `adding a trigger` | F39, F40, F41 |
| 3 | `layout` | F42 |

**Tur sınırı:** 3 grup + 3 = **6 tur**.

## Turlar

| Tur | Test grubu | Değişiklik | Sonuç |
|---|---|---|---|

## Kararlar

- **Port:** 5174 başka bir süreçte dolu, ekran testleri aynı ayarlarla başka portta çalışır (geçici, git'e girmeyen ayar
  dosyası).
- **F39 (boş metin) ve F41 (50 harf):** bugünkü davranışı korur, bu yüzden kod yazılmadan da geçer.
- **Tekrar kuralı:** spec "`normalizeText` ile aynı sonucu verir" dediği için `Süßmolke` ile `Süssmolke` de tekrar sayılır.
- **Testi olmayan üç nokta** son kontrolde koda bakılarak doğrulanır: tekrar kuralının `normalizeText` ile aynı olması,
  kuralların sırası, harf kuralının bütün alfabeleri kabul etmesi (`çğş`).
