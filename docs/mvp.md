# MVP: bu üründe benim trigger'ım var mı?

**Kimin için:** reflüsü veya gastriti olan ve eliminasyon diyeti yapan kişiler.
**Tasarım:** `docs/features/label-check/design.md`

## Hedef

Kullanıcı markette telefonuyla etiketin fotoğrafını çeker ve her trigger'ının üründe olup olmadığını görür.

## İş nasıl bölünüyor

- **Feature:** uygulamanın kullanıcıya sunduğu bir şey.
- **Story:** kullanıcının görüp kontrol edebildiği tek bir sonuç. Her story bir GitHub issue'sudur.
  Önce en basit çalışan yol, sonra açıklamalar ve hatalar gelir.
- **Adım:** story'nin içindeki iş; BE, FE ve Deploy diye ayrılır. Teknik işler (kurulum, eski kodu silmek, yayın)
  onlara ilk ihtiyaç duyan story'nin adımıdır, ayrı story olmaz.

## Story'ler

| Story | Taraf | Issue | Durum |
|---|---|---|---|
| **F1 · Etiketi kontrol et** | | | |
| 1.1 Kullanıcı etiket fotoğrafı seçer ve hangi trigger'larının üründe olduğunu görür | BE+FE | #1 | tamamlandı (#8, #9, #10) |
| 1.2 Kullanıcı cevabın etiketteki hangi kelimeden geldiğini görür | FE | #2 | tamamlandı (#12) |
| 1.3 Etiket okunamıyorsa kullanıcıdan yeniden çekmesi istenir | FE | #3 | tamamlandı (#13) |
| 1.4 Kontrol başarısız olursa kullanıcı hata görür ve tekrar dener | FE | #4 | tamamlandı (#14) |
| 1.5 Trigger'ı olmayan kullanıcıdan önce eklemesi istenir | FE | #5 | tamamlandı (#16) |
| 1.6 Kullanıcı etiketin fotoğrafını telefonunun kamerasıyla çeker | FE | #17 | tamamlandı (#18) |
| **F2 · Markette kullan** | | | |
| 2.1 Ziyaretçi ana sayfadan doğrudan etiket kontrolüne geçer | FE | #6 | |
| 2.3 Kullanıcı bütün sayfalarda uygulamaya özgü, tutarlı bir görünüm görür | FE | #20 | |
| 2.2 Kullanıcı markette telefonuyla fotoğraf çeker ve sonucu görür | Deploy | #7 | |

Story'ler bu sırayla yapılır. 2.3 sonradan eklendiği için numarası 2.2'den büyüktür, ama yayından önce yapılır.

---

## 1.1 Kullanıcı etiket fotoğrafı seçer ve hangi trigger'larının üründe olduğunu görür

**Neden**
Birçok ürünün içindekiler bilgisi Open Food Facts'te yok, barkod tarama da güvenilir çalışmıyor. Oysa içindekiler
ürünün üzerinde yazıyor.

**Kapsam**
BE:
- Adım a: sahte yapay zekâ cevabıyla `POST /api/check-label`. Node.js kurulumu ve Open Food Facts yönlendirmesinin
  `/off-api`'ye taşınması bu adımda. Endpoint, 1.2-1.4'te gösterilecek kuralları da şimdiden kapsar.
- Adım b: gerçek fotoğrafı Mistral ile okumak, yaklaşık 10 gerçek etiketi elle denemek.

FE:
- Adım c: Scan sayfasında fotoğraf seçilir, her trigger için `Found`, `Possible` veya `Not found` görünür.
  Barkod tarayıcı ve `html5-qrcode` burada kaldırılır.
  Fotoğraf gönderilmeden önce tarayıcıda dik çevrilir: yan giden fotoğrafta model metni okuyamıyor veya uyduruyor.
  Fotoğraf seçilirken "listenin tamamı görünsün, etikete yaklaş" ipucu görünür: net ama kesik bir listeyi kod her zaman yakalayamaz.
  `possible` sonucu eşleşmesiz gelebilir (`matches: []`), ekran bunu da göstermeli.

  Görünüş Yuka'nın sonuç ekranını örnek alır. Dar ekranda soldaki menünün yerini alt menü alır.

- Başka her cevapta tek ve basit bir mesaj görünür. 1.3 ve 1.4 bu mesajı yararlı hale getirir.

**Kabul kriterleri**
- [x] Trigger'ım "tomato" iken "Tomatenmark" yazan bir etiket seçtiğimde `Found` görürüm.
- [x] Trigger'ım "süt" iken etikette "Molkenpulver" yazıyorsa `Found` görürüm.
- [x] Trigger'ım "hot pepper" iken etikette yalnızca "Gewürze" yazıyorsa `Possible` görürüm.
- [x] Trigger'ım etikette birebir yazıyorsa, yapay zekâ ne derse desin `Found` görürüm.
- [x] Etiket okunamadığında veya kontrol başarısız olduğunda hiçbir zaman `Not found` görmem.
- [x] Yaklaşık 10 gerçek etiketi denediğimde, etikette olan hiçbir trigger `Not found` çıkmaz.
- [x] API anahtarı yalnızca sunucudadır. Fotoğraf, trigger'lar ve etiket metni loglarda yoktur.
- [x] Testler, build ve lint geçer.

**Kapsam dışı**
Eşleşen kelimeler (1.2), yararlı mesajlar (1.3, 1.4), telefon kamerası (1.6) ve yayın (2.2).

**Bağımlılıklar**
Yok.

## 1.2 Kullanıcı cevabın etiketteki hangi kelimeden geldiğini görür

**Neden**
Tek başına "Found" sözüne güvenmek zor. Kullanıcı cevabı etiketle karşılaştırmak ister.

**Kapsam**
BE: yok, cevapta bu alanlar zaten var.
FE: eşleşen kelime ve İngilizce anlamı, okunan metin, küçük bir not olarak eser miktar uyarısı.

**Kabul kriterleri**
- [x] `tomato` bulunduğunda yanında "Tomatenmark" ve "tomato paste" görürüm.
- [x] Bir trigger `Possible` ise buna neden olan genel kelimeyi görürüm.
- [x] Etiketten okunan içindekiler metnini görürüm.
- [x] Etikette "Kann Spuren von Haselnüssen enthalten" yazıyorsa bunu not olarak görürüm, fındık bu yüzden
      `Found` olmaz.
- [x] Testler, build ve lint geçer.

**Kapsam dışı**
Okunan metni elle düzeltmek.

**Bağımlılıklar**
1.1

## 1.3 Etiket okunamıyorsa kullanıcıdan yeniden çekmesi istenir

**Neden**
"Okunamadı" demek yetmez, kullanıcı neyi farklı yapacağını bilmeli.

**Kapsam**
BE: yok.
FE: her neden için ayrı mesaj (bulanık, yarım kalmış, içindekiler görünmüyor) ve başka fotoğraf seçme düğmesi.

**Kabul kriterleri**
- [x] Fotoğraf bulanıksa bunu görürüm ve hemen başka bir fotoğraf seçebilirim.
- [ ] İçindekiler yarım kalmışsa veya görünmüyorsa, mesaj neyin fotoğrafını çekeceğimi söyler.
      **Bilinen eksik (kullanıcı kabul etti, 2026-12-28):** yarım liste yalnızca metin virgül, tire veya açık parantezle
      bitiyorsa anlaşılır. Başka yerden kesilen liste sonuç verebilir.
- [x] Hiçbir trigger için sonuç görmem.
- [x] Testler, build ve lint geçer.

**Kapsam dışı**
Fotoğrafı göndermeden önce bulanıklığını ölçmek.

**Bağımlılıklar**
1.1

## 1.4 Kontrol başarısız olursa kullanıcı hata görür ve tekrar dener

**Neden**
Markette internet zayıf olabilir. Kullanıcı bir hatayı "üründe yok" sanmamalı.

**Kapsam**
BE: yok.
FE: bekleme durumu, hata mesajı ve aynı fotoğrafla tekrar deneme düğmesi.

**Kabul kriterleri**
- [x] Kontrol sürerken sürdüğünü görürüm.
- [x] Servis cevap vermezse "Couldn't check right now, please try again" görürüm.
- [x] Tekrar denediğimde fotoğrafı yeniden seçmem gerekmez.
- [x] Testler, build ve lint geçer.

**Kapsam dışı**
İnternetsiz kullanım.

**Bağımlılıklar**
1.1

## 1.5 Trigger'ı olmayan kullanıcıdan önce eklemesi istenir

**Neden**
Trigger yoksa karşılaştırılacak bir şey de yok.

**Kapsam**
BE: yok.
FE:
- Scan sayfası önce trigger listesine bakar.
- My Triggers, kontrolde kullanılamayacak trigger'ları kabul etmez: 50 karakterden uzun, 30'dan fazla veya yalnızca
  noktalama. Bugün ilk ikisi her kontrolü hata mesajıyla bitirir, noktalamanın sonucu ise anlamsızdır.
- My Triggers dar telefonda (320 piksel) yana kaymaz.

**Kabul kriterleri**
- [x] Hiç trigger'ım yokken Scan sayfasını açtığımda önce trigger eklemem gerektiğini ve My Triggers linkini görürüm.
- [x] Trigger ekleyip geri döndüğümde fotoğraf seçebilirim.
- [x] Kontrolde kullanılamayacak bir trigger eklemeye çalıştığımda eklenmez ve nedenini görürüm.
- [x] My Triggers sayfası 320 piksel genişlikte yana kaymaz.
- [x] Testler, build ve lint geçer.

**Kapsam dışı**
Trigger önermek.

**Bağımlılıklar**
1.1

## 1.6 Kullanıcı etiketin fotoğrafını telefonunun kamerasıyla çeker

**Neden**
Kullanıcı markette ürünü elinde tutuyor. Önce fotoğraf çekip sonra galeride aramak fazladan iş.

**Kapsam**
BE: yok.
FE: Scan sayfasında ana düğme "Take photo" olur ve telefonun arka kamerasını açar. "Choose photo" ikinci seçenek olarak
kalır. Sonuçtan, okunamayan etiketten ve hatadan sonra da iki yol birden sunulur. Bilgisayarda yalnızca "Choose photo"
görünür.

**Kabul kriterleri**
- [x] Telefonumda "Take photo"ya bastığımda arka kamera açılır.
- [x] Çektiğim fotoğraf ayrıca seçmeme gerek kalmadan kontrol edilir ve sonucu görürüm.
- [x] Galeriden de fotoğraf seçebilirim.
- [x] Etiket okunamazsa hemen yeniden çekebilirim.
- [x] Kamerayı fotoğraf çekmeden kapatırsam ekran olduğu gibi kalır.
- [x] Bilgisayarda "Take photo" görmem, bugünkü gibi fotoğraf seçerim.
- [x] Testler, build ve lint geçer.

**Kapsam dışı**
Uygulama içinde canlı kamera görüntüsü, bilgisayar kamerası, birden fazla fotoğraf, yayın (2.2).

**Bağımlılıklar**
1.3, 1.4, 1.5

## 2.1 Ziyaretçi ana sayfadan doğrudan etiket kontrolüne geçer

**Neden**
Ana sayfa ve menü hâlâ ürün arayan ve favori kaydeden bir uygulamayı anlatıyor.

**Kapsam**
BE: yok.
FE: yeni ana sayfa metni ve tek bir ana düğme. Arama, favoriler, ürün detayı, Open Food Facts ve bunlara giden linkler
burada kaldırılır. README ve CLAUDE.md güncellenir.

**Kabul kriterleri**
- [ ] Ana sayfayı açtığımda uygulamanın ne yaptığını tek cümlede görürüm.
- [ ] Ana düğmeye bastığımda etiket kontrolü sayfasına gelirim.
- [ ] Menüde yalnızca var olan sayfaları görürüm.
- [ ] Telefonda ana sayfadaki yazılar rahat okunur ve hiçbir şey alt menünün üstüne binmez.
- [ ] Düğme gibi görünen her şey basınca çalışır.
- [ ] Testler, build ve lint geçer.

**Kapsam dışı**
Yeni logo. Yeni tasarım (2.3).

**Bağımlılıklar**
1.1

## 2.3 Kullanıcı bütün sayfalarda uygulamaya özgü, tutarlı bir görünüm görür

**Neden**
Bugünkü görünüm hazır şablonlara benziyor. Uygulama yayınlanmadan önce kendine özgü ve bütün sayfalarda tutarlı görünmeli.

**Kapsam**
BE: yok.
FE: Home, Scan, My Triggers ve menü için ortak renkler, yazı tipi ve düzen. Hallmark ile koddan önce görsel taslaklar
hazırlanır, kullanıcı birini seçer.

**Kabul kriterleri**
- [ ] Home, Scan ve My Triggers sayfalarında seçtiğim taslağın görünümünü görürüm.
- [ ] Telefonda bütün yazılar rahat okunur ve hiçbir sayfa yana kaymaz.
- [ ] `Found`, `Possible` ve `Not found` sonuçlarını renge bakmadan da ayırt ederim.
- [ ] Etiket kontrolü ve trigger ekleme bugünkü gibi çalışır.
- [ ] Testler, build ve lint geçer.

**Kapsam dışı**
Yeni logo, yeni özellik, karanlık mod.

**Bağımlılıklar**
2.1

## 2.2 Kullanıcı markette telefonuyla fotoğraf çeker ve sonucu görür

**Neden**
Uygulama ancak alışveriş yapılan yerde işe yarar. Bunun için yayında olmalı ve telefon kamerasıyla çalışmalı.

**Kapsam**
BE: yok.
FE: yok, kamera düğmesi 1.6'da, alt menü 1.1'de yapılır.
Deploy: Vercel, ortam değişkeni olarak API anahtarı, IP başına istek sınırı, Mistral'de aylık harcama sınırı. Netlify
ayarları kaldırılır, `backend-v2` `main`'e merge edilir. Hesapları, anahtarı ve sınırları kullanıcı kendisi girer.

**Kabul kriterleri**
- [ ] Yayındaki adresi telefonumda açtığımda fotoğraf çekip sonucu görebilirim.
- [ ] Galeriden de fotoğraf seçebilirim.
- [ ] Biri çok fazla istek gönderirse istekleri reddedilir ve parasını ben ödemem.
- [ ] Testler, build ve lint geçer.

**Kapsam dışı**
Telefona yüklenen uygulama, kişi başı günlük kota.

**Bağımlılıklar**
1.3, 1.4, 1.6, 2.1, 2.3

---

## MVP'de olmayanlar

Üyelik, veritabanı, kişi başı günlük kota, tıbbi tavsiye, trigger önermek.
