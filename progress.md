# İlerleme: Story 2.1

Başlangıç etiketi: `loop-start-6` (testler `verifier`'dan geçip commit edilince konur). Kurallar: `docs/loop-spec.md`.
Spec: `docs/features/in-store-use/spec.md`, "Story 2.1". Önceki story'lerin kaydı git geçmişindedir.

## Test grupları

İlk dördü `frontend/tests/e2e/home.spec.ts`, sonuncusu `frontend/tests/e2e/scan.spec.ts` içinde.

| Sıra | Grup | Kontroller |
|---|---|---|
| 1 | `home page` | F52, F53, F57 |
| 2 | `menu` | F54, F56 |
| 3 | `readability` | F55 |
| 4 | `removed addresses` | F58 |
| 5 | menü testleri | F9, F10 (menü üç sayfa) |

**Tur sınırı:** 5 grup + 3 = **8 tur**.

## Turlar

| Tur | Test grubu | Değişiklik | Sonuç |
|---|---|---|---|
| 1 | `removed addresses` (F58) | Kaldırılan sayfalar ve Open Food Facts yönlendirmeleri silindi, menü üç sayfa, tanınmayan adres ana sayfaya, README ve CLAUDE.md güncellendi | `npm test` 134/134, build ve lint geçti, ekran 93/106: F9, F10 geçti, F1-F51 bozulmadı. 13 ana sayfa testi yeni metni bekliyor. Başlık geçici değiştirilince F54, F56, F58 geçti (sonra geri alındı) |
| 2 | `home page` (F52, F53, F57), `readability` (F55) | Ana sayfa spec'teki metin ve düzenle yeniden yazıldı (tek düğme, düz numaralı liste, daireler kaldırıldı), yasal not 14 piksel ve daha koyu | `npm test` 134/134, build ve lint geçti, ekran 106/106 (`menu` ve `removed addresses` dahil) |

## Kararlar

- **Port:** 5174'te 28 Aralık'tan kalma bir `vite` süreci var, durdurulmadı. Ekran testleri aynı ayarlarla 5199 portunda
  çalışır (geçici, git'e girmeyen ayar dosyası).
- **Yönlendirme:** eski adresin yerine geçer (`replace`), yoksa geri tuşu kullanıcıyı yeniden ana sayfaya atar.
- **14 piksel kuralı:** F55'teki gibi ana içerik ve yasal not için geçerlidir. Menünün yazı boyutu değişmez, menü 2.3'te
  yeniden tasarlanır.
- **Review:** "Düzeltilmeli" bulgu yok. İki doküman önerisi (tasarımda 2.3, README'de Zod) düzeltildi, kalanlar pull request
  metnine yazıldı.
