# İlerleme: Story 1.1, adım c

Başlangıç etiketi: `loop-start-1c`. Kurallar: `docs/loop-spec.md`. Spec: `docs/features/label-check/spec.md`, "Adım c".
Adım a ve b'nin kaydı git geçmişinde (`loop-start-1a`, `loop-start-1b` ve sonrası).

## Test grupları

Hepsi `frontend/tests/e2e/scan.spec.ts` içinde:

| Sıra | Grup | Kontroller |
|---|---|---|
| 1 | `choosing a photo` | F1, F2, F3, F8 |
| 2 | `no result` | F4, F7 |
| 3 | `second photo` | F5 |
| 4 | `photo preparation` | F6 |
| 5 | `menu` | F9, F10 |

**Tur sınırı:** 5 grup + 3 = **8 tur**.

## Turlar

| Tur | Test grubu | Değişiklik | Sonuç |
|---|---|---|---|

## Kararlar

- **Kurulum:** Playwright test sunucusu 5174 portunda, rapor yalnızca terminale yazılır.
- **Dokümanlar:** README ve CLAUDE.md'deki barkod satırlarını main agent, koddan sonra ayrı bir commit'te günceller.
- **Testlerin beklediği işaretleme:** tek `input[type=file]` (beklerken sayfada ve `disabled`), fotoğrafın alt metni
  `Selected label photo`, her sonuç `main` içinde bir `li`, trigger adı ve sonuç yazısı ayrı elementlerde.

## Son kontrolde kod okunarak bakılacaklar

Testleri yok, spec'te yazıyor:

- Sonuç, sıra numarasıyla değil cevaptaki `trigger` ile eşlenir. Aynı sonuçtakiler cevaptaki sırayla kalır.
- Aynı fotoğraf yeniden seçilebilir.
- Açılamayan dosya önceki bir sonuçtan sonra seçilirse eski sonuç ve fotoğraf kalmaz.
- Menü sınırı 768 piksel.
- Konsola yazılmaz, fotoğraf saklanmaz.
