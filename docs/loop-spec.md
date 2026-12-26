# Loop spec: etiket fotoğrafında trigger kontrolü

**Story:** 1.1, adım a (`docs/mvp.md`). Sonraki işlerde "Hedef" ve "Değişebilecek dosyalar" bölümlerinin yerine
spec'teki story metni ve "Döngüde değişebilecek dosyalar" bölümü geçer, diğer kurallar aynı kalır.
**Tasarım:** `docs/features/label-check/design.md`
**Teknoloji:** Node.js + TypeScript, `frontend/` içinde

## Hedef

Backend bir etiket fotoğrafı ve trigger listesi alır, her trigger için `found`, `possible` veya `not_found` döner.

Etiket okunamazsa veya yapay zekâ çağrısı başarısız olursa bunu açıkça söyler, bu durumlarda asla `not_found`
dönmez. Bu döngüde yapay zekâ cevabı sahtedir.

## Döngü başlamadan önce

- Kullanıcı spec'i onaylamıştır.
- Testler yazılmış, `verifier` tarafından spec ile karşılaştırılmış (PASS) ve commit edilmiştir.
- Testler sahte yapay zekâ cevabı kullanır. Böylece ücretsizdir ve her seferinde aynı sonucu verir.
- `npm test` bütün testleri bir kez çalıştırıp biter. Spec'te ekran testi varsa `npm run test:e2e` de öyle.
- Her şey commit edilmiştir (`.vscode/` hariç) ve başlangıç, başlangıç etiketiyle işaretlenmiştir.
  Örnek: `git tag loop-start-1a`.

## Bir tur

1. `progress.md` okunur.
2. Testler çalıştırılır ve kalan bir test grubu seçilir: bir `describe` bloğu veya `describe` içermeyen bir test dosyası.
3. `implementer` grubu geçiren en küçük değişikliği yapar.
4. Bütün testler yeniden çalıştırılır. Spec'te ekran testi varsa `npm run test:e2e` de buna dahildir.
5. Sonuç `progress.md`'ye yazılır.

`implementer`'ın bir kez çağrılması bir turdur. Turları main agent sayar.

## Ne zaman biter

1. `frontend/` içinde `npm test` geçer,
2. `frontend/` içinde `npm run build` geçer (tipleri de kontrol eder),
3. spec'te ekran testi varsa `frontend/` içinde `npm run test:e2e` geçer,
4. `verifier` `RESULT: PASS` döner.

`verifier` FAIL dönerse bulduğu sorunlar bir sonraki turun girdisidir.

## Tur sınırı

- En fazla **test grubu sayısı + 3** tur. Örneğin 8 grup varsa 11 tur. Sınır, döngü başlamadan `progress.md`'ye
  yazılır. FAIL gelince sayaç sıfırlanmaz.
- Aynı test grubu aynı nedenle **3 tur üst üste** kalırsa daha erken durulur.
- Durulunca neyin çalıştığı, neyin kaldığı ve nelerin denendiği yazılır.

## Değişebilecek dosyalar

- `frontend/api/`
- `frontend/server/`
- `progress.md`

Başka hiçbir dosya değişmez, en başta da `frontend/tests/` içindeki testler. Bir test yanlış görünüyorsa döngü durur ve
kullanıcıya yazılır. Test atlanmaz, silinmez, gevşetilmez.

## Sorulmadan ilerlemek

Turlar arasında kullanıcıya soru sorulmaz. Döngü yalnızca tur sınırında veya `docs/workflow.md` içindeki durma
nedenlerinden birinde durur. Döngü içinde bunlar hiç yapılmaz:

- paket eklemek veya `package.json`'ı değiştirmek
- gerçek yapay zekâyı çağırmak
- commit, merge, push ve yayın. Commit'i PASS'ten sonra main agent atar.

## Kayıt

`progress.md`'ye her tur için bir satır: tur numarası, test grubu, değişiklik, sonuç.
Kendi başına verilen kararlar aynı dosyada "Kararlar" başlığı altında durur.

## Bu döngünün göstermediği

Testlerin geçmesi, gerçek etiketlerin doğru okunduğunu göstermez. Onu kullanıcı gerçek fotoğraflarla elle dener.
