# Nasıl çalışıyoruz

Tek sohbet var. Kullanıcı sadece **main agent** ile konuşur. Main agent işi sub-agent'lara dağıtır.

## Roller

| Kim | Ne yapar | Ne yapmaz |
|---|---|---|
| **Kullanıcı** | Spec'i onaylar, elle dener, merge'e karar verir | |
| **Main agent** | Issue, spec, branch, commit ve sub-agent'lara görev verme | Uygulama kodu yazmaz |
| **`test-writer`** | Spec'teki Kontroller tablosundan testleri yazar | Uygulama kodu yazmaz |
| **`implementer`** | Tek bir görevi veya test grubunu tamamlar | Testlere dokunmaz |
| **`verifier`** | Önce testleri, sonra kodu bağımsız kontrol eder, PASS veya FAIL der | Hiçbir şeyi düzeltmez |
| **`reviewer`** | Pull request'ten önce kodu okur, testlerin yakalayamadığı sorunları bulur | Hiçbir şeyi düzeltmez |

Sub-agent'lar önceki sohbeti görmez. Main agent her görevde şunları yazar: hedef, okunacak dosyalar,
değiştirilebilecek dosyalar, beklenen sonuç. Aynı anda sadece bir agent dosya değiştirir.

## Story nedir

Story, kullanıcının görebildiği tek bir sonuçtur. Kurulum, eski kodu silmek ve yayın gibi teknik işler ayrı
story olmaz, ilk ihtiyaç duyan story'nin içinde bir adım olur. Liste `docs/mvp.md` içinde.

## Belgeler nerede

Bir feature'ın bütün belgeleri `docs/features/<feature>/` içinde durur:

| Dosya | Hangi soruya cevap verir | Kim okur | Ne zaman değişir |
|---|---|---|---|
| `design.md` | Neden bu yol seçildi, genel kararlar ne? | Kullanıcı ve agent'lar | Genel bir karar değişince |
| `spec.md` | Ne yapılacak, nasıl davranacak? | **Kullanıcı onaylar**, testler buna göre yazılır | Her story bir bölüm ekler |

Her bilgi tek yerde yazar, diğeri oraya link verir. Superpowers skill'leri de belgeleri buraya yazar,
`docs/superpowers/` kullanılmaz.

**Ayrı plan yazılmaz.** **Neden:** ayrıntılı plan kodu önceden içerdiği için aynı iş iki kez yapılıyordu. Spec'e de
uygulama kodu yazılmaz.

## Bir story'nin adımları

Kullanıcı iki yerde devreye girer: başta spec'i onaylar, sonda dener ve merge eder. Arası sorulmadan ilerler.

**Kullanıcıyla birlikte**

1. **Issue:** `docs/mvp.md` içindeki story, `.github/ISSUE_TEMPLATE/story.md` biçiminde GitHub issue'su olur.
   Türkçe yazılır.
2. **Branch:** `backend-v2` üzerinden `feature/<issue no>-<kısa ad>` açılır.
3. **Spec:** `docs/features/<feature>/spec.md` dosyasına bu story'nin bölümü eklenir, şablonu
   `docs/features/_template.md`. En önemli bölüm **Kontroller** tablosudur: bir satır bir test, numara (B1, F1, L1) testin
   adına girer. Tasarım belgesindeki kararlar tekrar edilmez. Main agent'ın bütün soruları burada sorulur:
   belirsiz kurallar, eklenecek paketler, ücretli çağrılar. → **Kullanıcı onaylar**

**Sorulmadan**

4. **Görevler:** Main agent işi spec'ten görevlere böler: kurulum, testler, sonra test grupları. Ayrı belge yazılmaz.
   Test gruplarının listesi döngüden önce `progress.md`'ye yazılır.
   Testlerin çağıracağı dosya ve fonksiyon adlarını `test-writer`'a verdiği görevde yazar.
5. **Kurulum ve testler:** Kurulumu `implementer`, testleri `test-writer` yapar.
6. **Test kontrolü:** `verifier` testleri spec ile karşılaştırır. FAIL gelirse `test-writer` düzeltir, en fazla 3 kez.
   PASS gelince commit edilir ve `loop-start-<issue no>` etiketi konur. Adımlı story'de sonuna adım harfi gelir:
   `loop-start-1a`. Bundan sonra testler ve spec değişmez.
7. **Döngü:** `docs/loop-spec.md` kurallarıyla. Her turda main agent, `implementer`'a bir test grubu verir.
8. **Son kontrol:** `verifier` çalışır, ekran değiştiyse ekran testlerini de çalıştırır ("Ekran testleri"). FAIL gelirse sorunlar bir sonraki turun girdisidir. PASS gelince commit edilir.
9. **Review:** `reviewer` feature branch'in `backend-v2`'ye göre farkını okur. "Düzeltilmeli" bulguları
   `implementer` bir turda düzeltir, sonra `verifier` son kontrolü yeniden yapar. Bu tur, döngünün tur sınırına
   sayılmaz. "Öneri" bulguları pull request metnine yazılır.
10. **Pull request:** Feature branch push edilir ve `backend-v2`'ye pull request açılır. Metninde ne yapıldığı,
    `verifier` sonucu, `reviewer` önerileri, tur sayısı, **kendi başına verilen kararlar** ve denenecek L satırları yazar.
    Adımlı story'de her adımın (a, b, c) sonunda ayrı bir pull request açılır.
11. **CI:** Pull request'te GitHub Actions kontrolleri çalışır. Main agent sonucu bekler, kullanıcıya ancak yeşil
    olunca "denemeye hazır" der. Kırmızıysa "CI" bölümündeki kurallar geçerlidir.

**Kullanıcıyla birlikte**

12. **Elle deneme ve merge:** Kullanıcı L satırlarını dener. → **Kullanıcı merge'e karar verir**
    Bir L satırı beklenen sonucu vermezse:
    - Main agent önce nedenini bulur ve kullanıcıya anlatır. Neden bulunmadan düzeltme yapılmaz.
    - Spec'e uyan düzeltme sorulmadan yapılır. Örnek: yapay zekâ talimatının ince ayarı.
    - Yeni davranış gerektiren düzeltme için önce spec'e satır eklenir ve kullanıcı onaylar. Sonra her zamanki sıra
      işler: test, `verifier`, kod.
    - Düzeltme aynı pull request'e girer. `verifier` son kontrolü yeniden yapar, başarısız olan L satırı tekrar denenir.

    Sonra karşılanan kriterler işaretlenir ve `docs/mvp.md` tablosu güncellenir. Issue, story'nin son adımı merge
    edilince kapatılır.

Onaylı spec'ten önce test, `verifier`'dan geçmiş testlerden önce uygulama kodu yazılmaz.

## Ekran testleri

Story kullanıcının ekranda gördüğü bir şeyi değiştiriyorsa Playwright testi de yazılır. **Neden:** `npm test` ve build,
ekran bozukken de geçebilir.

- **Sıra aynıdır:** ekran davranışları spec'te F satırı olur, testleri döngüden önce yazılır ve kilitlenir.
- **Yer ve komut:** testler `frontend/tests/e2e/*.spec.ts` içindedir, `frontend/` içinde `npm run test:e2e` ile çalışır.
  Ekran gerektirmeyen frontend mantığı `npm test` içinde kalır.
- **Kurulum:** `@playwright/test`, tarayıcısı ve komut, ilk ihtiyaç duyan story'nin (1.1, adım c) spec'ine yazılır.
- **Sahte cevap:** testler `/api/check-label` cevabını tarayıcıda sahte verir (`page.route`). Test sunucusu da
  `LABEL_READER=fake` ile açılır, böylece gözden kaçan bir istek ücretli çağrıya dönüşmez.
- **Az test:** ana akış ve kullanıcıyı yanıltabilecek hatalar. Renk, boşluk ve piksel karşılaştırması test edilmez.
- **Ekran görüntüsü:** testler telefon boyutunda çalışır ve ana durumların görüntüsünü git'e girmeyen
  `frontend/test-results/` klasörüne kaydeder. Main agent bunları pull request'i haber verirken kullanıcıya gösterir.
  Görünüşe kullanıcı karar verir.
- **Elle deneme kalır:** gerçek kamera ve gerçek etiket L satırlarında denenir.

## CI

`.github/workflows/ci.yml`, `backend-v2` ve `main`'e açılan her pull request'te ve `backend-v2`'ye her merge'den sonra
çalışır. **Neden:** kontrolleri temiz bir makinede tekrarlar, yalnızca yerelde çalışan kodu yakalar.

- **Kontroller:** lint, build ve `npm test` bir işte, ekran testleri paralel ikinci işte.
- **Anahtar yok:** testler sahte yapay zekâ cevabı kullanır, GitHub'a API anahtarı konmaz.
- **Sonucu izlemek:** `gh pr checks <pr no> --watch`. Hata logu: `gh run view <run id> --log-failed`. Ekran testi
  kalırsa görüntüler çalışmanın sayfasında `screen-test-results` adıyla durur.

CI kırmızıysa:

1. Main agent logdan nedeni bulur. Neden bulunmadan düzeltme yapılmaz.
2. `implementer` düzeltir, `verifier` son kontrolü yeniden yapar, sonra commit ve push edilir. Kullanıcıya neyin neden
   kırıldığı bir iki cümleyle yazılır.
3. En fazla **3 deneme** yapılır, sonra durulur. Bu denemeler döngünün tur sınırına sayılmaz.

CI yeşil olsun diye test veya kontrol atlanmaz, silinmez, gevşetilmez. Kod değişmeden yeniden çalıştırmak yalnızca
sorun GitHub'dan veya ağdan kaynaklanıyorsa yapılır.

## Sorulmadan ilerlerken

**Küçük belirsizlik:** Spec'e uyan en basit yol seçilir, `progress.md`'de "Kararlar" başlığı altına bir satır yazılır,
devam edilir. Örnek: bir fonksiyonun adı, dosyaların bölünmesi.

**Durma nedenleri:** Aşağıdakilerden biri olursa iş durur. Kullanıcıya ne olduğu, nerede kalındığı ve önerilen çözüm
tek mesajda yazılır.

- Spec kendisiyle çelişiyor veya kullanıcının gördüğü bir davranışı söylemiyor.
- Bir test yanlış görünüyor ya da spec'in değişmesi gerekiyor.
- `docs/loop-spec.md` içindeki tur sınırına ulaşıldı.
- CI 3 düzeltme denemesinden sonra hâlâ kırmızı.
- Spec'te onaylanmamış bir paket, ücretli çağrı veya izinli klasörlerin dışında değişiklik gerekiyor.
- Bir komut izin verilmediği için çalışmıyor. Başka bir yoldan dolaşılmaz.

"Devam edeyim mi?" diye sorulmaz. Bu listede yoksa devam edilir.

## Commit'ler

Commit'ler işin aşamalarını izler: spec, testler, kod, doküman ayrı ayrı. Kod, `verifier` PASS verince commit edilir.
Commit mesajları İngilizce, pull request metni Türkçe yazılır. İkisinde de Claude imzası olmaz.

## Branch'ler

- `main`: bugünkü uygulama. Story 2.2'ye kadar değişmez, çünkü yeni Scan sayfası Netlify'da çalışmaz.
- `backend-v2`: MVP'nin toplandığı branch. Story 2.2'de `main`'e merge edilir.
- `feature/...`: her issue için bir tane.

## Yetkiler

| Sorulmadan yapılır (spec onayından sonra) | Her zaman sorulur |
|---|---|
| Feature branch'te commit ve etiket | `backend-v2` veya `main`'e merge ve push |
| Feature branch'i push etmek, pull request açmak | Yayın ve hesap ayarları |
| Spec'te yazan paketleri kurmak | Spec'te yazmayan paket |
| `progress.md`'ye karar yazmak | Spec'i veya onaylanmış testleri değiştirmek |
| | Spec'te onaylanmamış ücretli çağrı |
| | Issue açmak veya kapatmak |

API anahtarlarını her zaman kullanıcı kendisi girer. `--force` ile push yapılmaz, commit geçmişi değiştirilmez.

## Kullanıcıyla konuşma

Türkçe, kısa ve sade. Teknik terimler İngilizce kalır. Bir seferde tek bir sonraki adım verilir.
Main agent, bir sub-agent çalıştırmadan önce hangisini neden çalıştırdığını, bittiğinde ne bulduğunu bir iki cümleyle yazar.
Bunlar bilgi içindir, cevap beklenmez. Kullanıcı bu yöntemi öğreniyor.
