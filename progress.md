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
| 1 | `choosing a photo` | Scan sayfası, sonuç kartı (`components/LabelResults.tsx`), fotoğraf hazırlama ve cevap denetimi (`utils/`) | Grup geçti (6/6). `no result`, `second photo`, `photo preparation` ve F10 da geçiyor, yalnızca F9 (menü) kalıyor. e2e 18/19, `npm test` 132/132, build ve lint temiz |
| 2 | `menu` | 768 pikselden darda alt menü (`components/Sidebar.tsx`, sayfa listesi ortak), sayfa sonunda menü kadar boşluk (`components/Layout.tsx`) | Grup geçti (F9, F10). e2e 19/19, `npm test` 132/132, build ve lint temiz. 767/768 sınırı geçici testle doğrulandı. 320 pikselde Search (331) ve My Triggers (344) sayfa içeriği yüzünden yana kayıyor, menü yazıları sığıyor |
| R | Review düzeltmesi (tur sınırına sayılmaz) | Küçültmede yüksek kaliteli yumuşatma ve boş canvas'ta (`data:,`) hata (`utils/preparePhoto.ts`), alerji notu daha okunur (`pages/Scan.tsx`) | e2e 19/19, `npm test` 132/132, build ve lint temiz. Boş görsel geçici testle doğrulandı: mesaj görünür, istek gitmez, resim yok. Denetim olmadan istek gidiyordu |
| L8-1 | Elle deneme düzeltmesi (kullanıcı onayladı) | Scan sayfasında geniş ekranda içerik My Triggers gibi sola hizalı (`pages/Scan.tsx`, `mx-auto` kaldırıldı) | e2e 19/19, `npm test` 132/132, build ve lint temiz. 1280 pikselde `/scan` ve `/my-triggers` başlıkları aynı x'te (248), 390 pikselde yerleşim değişmedi (geçici testle). 5174 dolu olduğu için e2e geçici bir config ile 5175 portunda çalıştı |
| L10-1 | Elle deneme düzeltmesi (kullanıcı onayladı) | Beklerken dönen simge ve ikinci satır metin, `Choose another photo` ve alerji uyarısı gizli; yeni uyarı metni amber kutuda; klavyeyle seçimde odak kontrol bitince dosya alanına döner (`pages/Scan.tsx`) | e2e 19/19, `npm test` 132/132, build ve lint temiz. 390 pikselde kart beklerken ve sonuç yokken aynı yükseklikte (geçici testle). 5174 dolu olduğu için e2e geçici config ile 5175'te çalıştı |
| L10-2 | Elle deneme düzeltmesi (kullanıcı kararı) | Alerji uyarısı kutusu Scan sayfasından kaldırıldı (`pages/Scan.tsx`) | e2e 19/19, `npm test` 132/132, build ve lint temiz. 5174 dolu olduğu için e2e geçici config ile 5175’te çalıştı |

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

## Review

"Düzeltilmeli" yok. Üç öneri yine de yapıldı (küçültme kalitesi, boş görüntüyü göndermemek, alerji notunun rengi), çünkü
küçükler ve spec'e uyuyorlar. Kalan öneriler pull request metninde.
