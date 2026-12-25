# Etiketi kontrol et

Bu feature'ın story'leri bu spec'i paylaşır, her biri bir bölüm ekler. Kullanıcı etiketin fotoğrafını verir ve her
trigger'ının üründe olup olmadığını görür.

# Story 1.1: Kullanıcı etiket fotoğrafı seçer ve hangi trigger'larının üründe olduğunu görür

Issue: #1 · Tasarım: `docs/features/label-check/design.md`

**Bu bölüm adım a'yı kapsar:** sahte yapay zekâ cevabıyla çalışan backend. Ekranda yeni bir şey görünmez.
Adım b, dosyanın sonundaki "Adım b" bölümündedir.
Endpoint bir fotoğraf ve trigger listesi alır, yapay zekâ cevabını denetler ve her trigger için bir sonuç döner.
Gerçek okuma (adım b) ve ekran (adım c) başlamadan önce buraya eklenir, kontrol numaraları kaldığı yerden devam eder.

## Arayüz

### Backend

`POST /api/check-label`. İstek ve cevabın biçimi tasarım belgesinde, "İstek" ve "Cevap" başlıkları altındadır.

Tasarımda yazmayan istek kuralları:

- İsteğin gövdesi en fazla 4.000.000 bayttır. **Neden bu sayı:** Vercel'in 4,5 MB sınırına gelmeden kendi hatamızı
  dönebilmek için.
- Fotoğraf JPEG olmalıdır.
- Trigger'ların başındaki ve sonundaki boşluk silinir. Büyük/küçük harf farkıyla iki kez yazılmış trigger bir kez
  sayılır, ilk yazılışı ve sırası korunur. 30 sınırı, tekrarlar silinmeden önce uygulanır.

Hatalar `{ "error": { "code", "message" } }` biçimindedir:

| Durum | `code` | `message` |
|---|---|---|
| 400 | `invalid_request` | `Send a JPEG photo and 1 to 30 triggers` |
| 405 | `method_not_allowed` | `Use POST` |
| 413 | `too_large` | `The photo is too large` |
| 502 | `label_check_failed` | `Couldn't check right now, please try again` |
| 504 | `timeout` | `Couldn't check right now, please try again` |

**Sahte okuyucu:** fotoğrafa bakmaz, her zaman `Weizenmehl, Tomatenmark, Gewürze, Zucker` yazan bir etiket okumuş gibi
davranır. Adım b'de Mistral ile değişir.

**Eklenecek paketler:**

| Paket | Nerede | Neden |
|---|---|---|
| `zod` (4.x) | `dependencies` | Yapay zekâ cevabının biçimini denetlemek |
| `vitest` (5.x) | `devDependencies` | Testleri çalıştırmak (`npm test`) |

Başka paket, API anahtarı veya ücretli çağrı yoktur.

### Frontend

Yeni sayfa veya metin yoktur. `/api` adresi yeni endpoint'e geçtiği için Open Food Facts yönlendirmesi `/off-api`
olur. Search ve ürün detayı sayfaları yeni adresi kullanır, görünüşleri ve davranışları değişmez.

## Akış

```mermaid
flowchart TD
    A["A · <b>İstemci</b><br/>fotoğraf ve trigger'ları gönderir"]
    B["B · <b>Backend</b><br/>isteği kontrol eder"]
    C["C · <b>Sahte okuyucu</b><br/>okunmuş bir etiket döner"]
    D["D · <b>Backend</b><br/>cevabı denetler, birebir geçen kelimeleri arar"]
    E["E · <b>İstemci</b><br/>sonuçları veya okunamama nedenini alır"]
    F["F · <b>İstemci</b><br/>hata alır, hiçbir trigger için sonuç almaz"]
    A --> B
    B -->|geçerli| C
    B -->|"geçersiz: 400, 405, 413"| F
    C -->|cevap geldi| D
    C -->|"hata: 502, 30 saniye doldu: 504"| F
    D -->|tutarlı| E
    D -->|"tutarsız: 502"| F
```

## Ön koşullar ve son koşullar

**Önce:** istek `POST`'tur, bir JPEG ve 1-30 trigger içerir.

**Başarılı olursa:** `200` döner. Etiket okunduysa her trigger için istekteki sırayla tam olarak bir sonuç vardır.
Etiket okunamadıysa yalnızca nedeni vardır, sonuç yoktur.

**Başarısız olursa:** yukarıdaki hatalardan biri döner, hiçbir trigger için sonuç yoktur.

## Değişmezler

- Okunamayan etiket veya hata hiçbir zaman `not_found` olarak dönmez.
- İçindekiler metninde tam kelime olarak geçen trigger her zaman `found` olur.
- Gösterilen her eşleşme okunan metinde gerçekten geçer.
- Eser miktar uyarısı hiçbir sonucu değiştirmez. **İstisna (adım b'de görüldü):** model uyarı cümlesini içindekiler
  metnine karıştırırsa, orada geçen trigger fazladan `found` çıkabilir. Hiçbir zaman fazladan `not_found` çıkmaz.
- Fotoğraf, trigger'lar ve etiket metni loglara yazılmaz. `502` ve `504` için yalnızca hata kodu ve hatanın türü yazılır.

## Hata durumları

- **İstek bozuk veya eksik:** `400`. Yapay zekâ çağrılmaz.
- **Fotoğraf çok büyük:** `413`. Yapay zekâ çağrılmaz.
- **Yapay zekâ çağrısı hata verir:** `502`.
- **Yapay zekâ cevabı bozuk veya kendiyle çelişiyor:** cevabın hiçbir parçası kullanılmaz, `502`.
- **Yapay zekâ cevap vermez:** 30 saniye sonra çağrı iptal edilir, `504`.
- **Eksik ayar:** bu adımda ayar yok. API anahtarının eksik olması adım b'nin konusudur.

Kullanıcının bu durumlarda ne gördüğü adım c'de eklenir.

## Kontroller

Bir satır bir test. Aynı testin birkaç örnekle çalıştığı satırlarda (`it.each`) örnek sayısı yazar. Toplam 20 satır,
46 örnek.

**Backend, `frontend/tests/text.test.ts`** (gerçek metin karşılaştırma, sahte bir şey yok):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B1 | Kelime metinde var, yazılışı farklı (7 örnek) | `SÜT` içinde `süt`, `İNCİR` içinde `incir`, `ISPANAK` içinde `ıspanak`, `WEISSWEIN` içinde `weißwein`, iki parçalı `ü`, satır sonuyla bölünmüş `hot pepper`, noktayla biten `E330` aranır | Hepsi bulunur |
| B2 | Kelime başka bir kelimenin içinde veya hiç yok (3 örnek) | `Weizenmehl` içinde `ei`, `Tomatenmark` içinde `tomaten`, `Zucker` içinde `süt` aranır | Hiçbiri bulunmaz |
| B3 | Trigger'da özel karakter var | `Zucker, Salz` içinde `z.*` aranır | Bulunmaz, karakterler düz yazı sayılır |
| B4 | Aranan parça satır sonuyla bölünmüş ve büyük harfli | `TOMATEN⏎MARK` içinde `Tomaten Mark` parçası aranır | Bulunur |
| B5 | Aranan parça yok veya boş | `Weizenmehl` içinde `Tomatenmark` ve yalnızca boşluk aranır | İkisi de bulunmaz |

**Backend, `frontend/tests/checkLabel.test.ts`** (gerçek denetim, yapay zekâ cevabı elle yazılmış):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B6 | Yapay zekâ üç sonucu karışık sırada döner | `tomato`, `hot pepper`, `caffeine` sorulur | Sırayla `found`, `possible`, `not_found`. Eşleşmeler ve etiket metni aynen kalır |
| B7 | Madde yalnızca eser miktar uyarısında geçer | `hazelnut` sorulur | Sonuç `not_found`, `traces` içinde `hazelnut` |
| B8 | Etiket okunamadı (3 örnek) | `blurry`, `cut_off`, `no_ingredients` cevapları verilir | `unreadable` ve aynı neden döner, sonuç yok |
| B9 | Trigger etikette yazıyor, yapay zekâ `not_found` der | `zucker` sorulur | `found`, eşleşme `Zucker` / `sugar` / `Written on the label` |
| B10 | Trigger etikette yazıyor, yapay zekâ `possible` der | `zucker` sorulur | `found`. Önce `Zucker` eşleşmesi, ardından yapay zekânın eşleşmesi gelir |
| B11 | Trigger metinde var, içindekiler listesinde yok | `zucker` sorulur | `found`, eşleşmede trigger'ın kendisi yazar |
| B12 | Yapay zekâ cevabı geçersiz (10 örnek) | Düz yazı, boş içindekiler listesi, boş metin, eksik trigger, iki kez cevaplanmış trigger, sorulmamış trigger, eşleşmesiz `found`, eşleşmesiz `possible`, eşleşmeli `not_found`, etikette olmayan eşleşme verilir | Hepsi `InvalidReadingError` ile reddedilir |

**Backend, `frontend/tests/handler.test.ts`** (gerçek istek işleme ve denetim, sahte yapay zekâ):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B13 | Geçerli istek | Bir JPEG ve `tomato` gönderilir | `200`, `status: ok`, `tomato` için `not_found` |
| B14 | Boşluklu ve tekrarlı trigger | `"Tomato "`, `tomato`, `milk` gönderilir | İki sonuç: `Tomato`, `milk` |
| B15 | Yanlış metot | `GET` gönderilir | `405` ve `Allow: POST` başlığı |
| B16 | Geçersiz istek (7 örnek) | Bozuk JSON, fotoğraf yok, JPEG olmayan dosya, trigger yok, boş trigger, 51 karakterlik trigger, 31 trigger gönderilir | Hepsi `400`, `invalid_request` |
| B17 | Çok büyük istek | 4.000.001 baytlık gövde gönderilir | `413`, `too_large` |
| B18 | Yapay zekâ hata verir veya geçersiz cevap döner (2 örnek) | Geçerli istek gönderilir | `502`, `label_check_failed` ve mesajı. Bir kez log yazılır, içinde trigger ve hata metni yok |
| B19 | Yapay zekâ hiç cevap vermez | Süre sınırı 20 ms yapılıp istek gönderilir | `504`, `timeout` ve mesajı. Yapay zekâ çağrısı iptal edilir. Bir kez log yazılır, içinde trigger yok |

**Backend, `frontend/tests/devApi.test.ts`** (gerçek Vite sunucusu ve HTTP isteği, sahte okuyucu):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B20 | Endpoint `npm run dev` içinde çalışır | `tomato`, `hot pepper`, `caffeine`, `Zucker` gönderilir | `200`, sırayla `found`, `possible`, `not_found`, `found` |

**Elle** (`frontend/` içinde `npm run dev` açıkken):

| # | Yap | Gör |
|---|---|---|
| L1 | Endpoint'e `curl` ile dört trigger gönder (`domates`, `acı biber`, `kafein`, `Zucker`) | Sırayla `found`, `possible`, `not_found`, `found` |
| L2 | Search sayfasında bir ürün ara, sonra bir sonuca tıkla | Sonuçlar ve ürün detayı eskisi gibi gelir |

## Hâlâ çalışmalı

- Search ve ürün detayı, Open Food Facts'ten `/off-api` üzerinden veri alır: L2. `netlify.toml` içindeki yönlendirme de
  aynı adrese taşınır, bu adımda yayınlanmadığı için yalnızca dosyadan kontrol edilir.
- Barkod tarama, favoriler ve My Triggers sayfalarının kodu değişmez.
- `npm run build` ve `npm run lint` hatasız biter. Lint'in bugünkü tek hatası (`Search.tsx:34`) bu adımda düzeltilir.

## Kapsam dışı

- Mistral ve gerçek etiketler: adım b.
- Scan sayfası, sonuç ekranı ve "Not suitable for severe allergies" notu: adım c.
- Eşleşen kelimelerin gösterilmesi: 1.2. Okunamama ve hata mesajları: 1.3 ve 1.4.
- İstek sınırı ve yayın: 2.2.

---

# Story 1.1, adım b: backend gerçek etiket fotoğrafını Mistral ile okur

Issue: #1 · Tasarım: `docs/features/label-check/design.md`

Sahte okuyucunun yerini Mistral alır: `npm run dev` içinde ve ileride Vercel'de endpoint, fotoğrafı gerçekten okur.
Ekranda yine yeni bir şey görünmez. Otomatik testler sahte cevapla kalır, gerçek Mistral çağrısı yalnızca elle
denemede yapılır. Gerçek etiketler küçük bir komutla (`npm run try-labels`) denenir.

## Tasarım belgesinin doğrulanması (2026-12-20)

| Tasarımda yazan | Mistral'in belgesi | Sonuç |
|---|---|---|
| Model `ministral-3b-2512`, fotoğraf okur | Model kartında `ministral-3b-2512` (`ministral-3b-latest`), "GA", girdi olarak "image" | Doğru |
| 3B, 8B, 14B: 1 milyon token için 0,10 / 0,15 / 0,20 dolar, giriş ve çıkış aynı | Fiyat tablosu aynı | Doğru |
| En fazla 1540×1540 piksel | Ministral 3 için "1540x1540", token = genişlik × yükseklik / 784, en fazla 3025 | Doğru. Daha büyük fotoğrafı Mistral kendisi küçültür |
| Fotoğraf base64 olarak gönderilir | `image_url` parçası, `data:image/jpeg;base64,...` | Doğru |
| Yapılandırılmış JSON cevap | `response_format: { type: "json_schema", json_schema: { name, schema, strict: true } }`, "bütün modeller" için | Var. **Fotoğrafla birlikte** kullanıldığı bir örnek belgede yok. İlk gerçek çağrıda (L3) doğrulanır |
| Fotoğraf başına yaklaşık 0,05 sent | Fotoğraf en fazla 3025 token. Talimat ve trigger'larla giriş ~4.000, cevap ~500 token | 3B ile ~0,045 sent. Doğru |

Fotoğrafın normal giriş token'ı gibi ücretlendirildiği belgede açıkça yazmıyor, örneklerdeki token sayıları bunu
gösteriyor. Deneme komutu gerçek token sayısını gösterdiği için ilk çağrıda görülür.

Kaynaklar: [model kartı](https://docs.mistral.ai/models/model-cards/ministral-3-3b-25-12),
[fiyatlar](https://docs.mistral.ai/inference/pricing), [fotoğraf](https://docs.mistral.ai/inference/conversations/vision),
[yapılandırılmış cevap](https://docs.mistral.ai/inference/conversations/structured-output/custom).

## Arayüz

### Backend

Endpoint'in isteği, cevabı ve hataları adım a'daki gibidir. Yalnızca okuyucu değişir.

**Mistral okuyucusu** (`frontend/server/`): Mistral'in chat completions adresine tek bir `fetch` isteği gönderir.

- İstekte: model, etiket okuma talimatı, trigger'lar, fotoğraf (`data:image/jpeg;base64,...`) ve tasarım belgesindeki
  cevap biçiminin JSON şeması (`strict: true`). Cevap en fazla 1.500 token olabilir (`max_tokens`). **Neden:** bir
  çağrının en yüksek ücretini sınırlamak. Talimat metni uygulayana bırakılır (tasarım belgesi).
- Endpoint'in iptal sinyali `fetch`'e verilir, 30 saniye dolunca Mistral isteği de kesilir.
- Mistral'in cevabındaki `reading`, aşağıdaki yarım fotoğraf kuralından sonra olduğu gibi `checkLabel`'a gider. Denetim adım a'daki gibidir, aşağıdaki iki kural dışında.
- Token sayıları (`usage`) isteyen olursa bir callback ile verilir. Bunu yalnızca deneme komutu kullanır.
- Okuyucu şu durumlarda hata fırlatır, endpoint `502` döner: anahtar yok (Mistral çağrılmaz), Mistral 2xx dışında bir
  durum döner, `finish_reason` `stop` değil (cevap yarıda kesildi), cevap JSON değil veya beklenen yerde değil.
- Hata mesajı ve adı anahtarı, trigger'ları, etiket metnini ve Mistral'in hata gövdesini içermez. HTTP durum kodu
  mesajda olabilir, loga yine yalnızca hata adı yazılır.

**Yarım fotoğraf** (L4'te bulundu, Mistral okuyucusu): model etiketi okumadan önce bir evet/hayır sorusunu cevaplar.

- Mistral'den istenen cevap `{ "linesLeavePhoto": boolean, "reading": <tasarım belgesindeki cevap> }` biçimindedir. İki alan
  da zorunludur, `linesLeavePhoto` önce gelir. Malzeme listesinin herhangi bir satırı fotoğrafın dışına taşıyorsa `true` olur.
- `true` ise ve `reading` `ok` ise okuyucu sonucu atar, yerine `{ status: "unreadable", reason: "cut_off" }` döner.
  `reading` zaten `unreadable` ise kendi nedeni kalır.
- `false` ise `reading` olduğu gibi döner. `linesLeavePhoto` yoksa veya boolean değilse okuyucu hata fırlatır (`502`).
- `reading` yoksa okuyucu ek denetim yapmaz, `checkLabel` cevabı reddeder (`502`). `true` iken `ok` olan ama gerisi bozuk
  bir `reading` de `cut_off` olur, çünkü zaten atılır.
- Endpoint'in cevabı ve `checkLabel` değişmez.
- **Neden:** Model yarım listeyi okurken eksik kelimeleri uydurdu ve görmediği kısım için `not_found` dedi. Talimata
  yazılan kural 2 denemenin 1'inde işe yaradı. Ayrı soru yarım fotoğrafta 3/3, tam görünen üç etikette 3/3 doğruydu.
- **Bedeli:** yarım fotoğrafta görünen bir trigger da gösterilmez, kullanıcı yeniden çeker.

**Atlanan madde** (L4'te bulundu, yalnızca talimat): talimat, listenin ilk maddeden sonuncuya kadar kelime kelime, atlamadan
ve kısaltmadan yazılmasını ister. Liste birkaç dildeyse hepsi yazılır. Otomatik testi yok, gerçek etiketle denenir.

- **Neden:** Model "basilico 21%" maddesini metne yazmadı ve `basil` için 6 denemenin 5'inde `not_found` dedi. 14B de 3'te 3
  kaçırdı. Bu cümleyle 8B 3'te 3 buldu.
- **Denenip bırakılan:** okuma ve trigger aramayı iki çağrıya bölmek. "Liste kesik mi?" sorusu güvenilmez oldu, bir
  denemede model yalnızca başlığı okudu ve süt için `not_found` çıktı.
- **Sonuç: yetmedi.** Uzaktan çekilmiş aynı etikette `basil` 2'de 2 yine `not_found` çıktı, tam görünen yulaf içeceği de 2'de 2
  `cut_off` oldu.
- Atlanan trigger yine görülürse talimat uzatılmaz, yazı okumaya özel bir model (Mistral OCR) denenmesi kullanıcıya sorulur.

**Satır sonunda bölünen kelimeler** (L3'te bulundu, `checkLabel` ve metin karşılaştırması): etikette satır sonunda
tireyle bölünen kelime ("getrockne- te"), birleşik haliyle ("getrocknete") aynı sayılır.

- **Eşleşme denetimi:** Metin ve eşleşme hem yazıldığı gibi hem de bölünmeler birleştirilerek karşılaştırılır. Tireden
  sonra boşluk olmasa da ("Panier-mehl") geçerlidir.
- **Birebir kelime kuralı:** Trigger hem yazıldığı gibi hem birleştirilmiş metinde aranır. Yalnızca tireden sonra boşluk
  varsa birleştirilir.
- Kullanıcıya dönen etiket metni değişmez.
- **Neden:** Almanca etiketlerde kelimeler sık bölünür. L3'te doğru okunan bir etiket bu yüzden reddedildi.

**Etikette olmayan alıntı** (L3'te bulundu, `checkLabel`): yapay zekânın bir eşleşmesi etiket metninde geçmiyorsa yalnızca
o eşleşme atılır, cevabın geri kalanı kullanılır.

- `found` veya `possible` sonucun geçerli eşleşmesi kalmazsa bütün cevap yine reddedilir.
- `not_found` sonucunda eşleşme varsa, eşleşme etikette olmasa bile cevap yine reddedilir. Atma işlemi bu çelişkiyi
  gizlemez.
- **Neden:** Model doğru bir eşleşmenin yanına kısaltılmış bir alıntı ekledi ("Gewürzmischung*: (Chili*, ...)"). Doğru
  bulunan trigger'lar da bu yüzden kayboldu.

**Ayarlar** (ortam değişkeni):

| Ad | Zorunlu | Ne işe yarar |
|---|---|---|
| `MISTRAL_API_KEY` | Evet | Mistral anahtarı. `VITE_` ile başlamaz, tarayıcıya gitmez |
| `MISTRAL_MODEL` | Hayır | Varsayılan `ministral-8b-2512`. 14B denemesi için. **Neden 8B:** L3'te 3B etiketteki domatesi hiç okumadı ve `not_found` dedi |
| `LABEL_READER` | Hayır | `fake` ise sahte okuyucu kullanılır. Yalnızca testler kullanır |

**Anahtarı nereye yazacaksın:** `frontend/.env.local` dosyasına, tek satır:

```
MISTRAL_API_KEY=<anahtarın>
```

`frontend/.gitignore` içindeki `.env*` satırı bu dosyayı git'in dışında tutar. Dosyayı sen oluşturursun. Claude onu
okumaz, içeriğini yazdırmaz, anahtarı sohbette istemez. `npm run dev` ve deneme komutu anahtarı bu dosyadan alır.
Vercel'de aynı ad ortam değişkeni olarak girilir (2.2).

**Hangi okuyucu ne zaman:**

- `api/check-label.ts` (canlı ve `npm run dev`): Mistral. `LABEL_READER=fake` ise sahte okuyucu.
- `npm run dev`, `frontend/.env.local` içindeki `MISTRAL_` ile başlayan değişkenleri sunucu tarafına yükler.
- `npm test`: Vitest ayarı `LABEL_READER=fake` verir. Ayrıca testlerde `api.mistral.ai` adresine giden her `fetch`
  hata fırlatır. **Neden:** `.env.local` içinde gerçek anahtar dururken B20'nin dev sunucusu Mistral'i çağırmasın.

**Eklenecek paket:** yok. Mistral'in SDK'sı yerine `fetch` kullanılır, Zod zaten kurulu.

### Deneme komutu: `npm run try-labels`

`frontend/` içinde çalışır, gerçek etiketleri Mistral ile denemek içindir. Uygulamanın parçası değildir.

```
frontend/label-photos/        ← git'e girmez (.gitignore'a eklenir)
  triggers.txt                ← her satırda bir trigger, bütün fotoğraflara sorulur
  pesto.jpg                   ← .jpg, .jpeg, .png, .heic
  kekse.heic
  usage.csv                   ← komut yazar: kaç çağrı yapıldı
```

- Her fotoğraf macOS'taki `sips` ile JPEG'e çevrilir ve uzun kenarı 1540 piksel olacak şekilde küçültülür. Adım c'de
  tarayıcı da aynısını yapar. Asıl fotoğraflar değişmez.
- **Fotoğraf dik gönderilir.** Telefon dikey fotoğrafı yan kaydeder ve EXIF'e yön notu yazar. Komut JPEG'deki nota göre
  pikselleri çevirir, sonra EXIF'i siler (`frontend/scripts/orientation.ts`). Böylece fotoğraf ikinci kez çevrilmez ve
  konum bilgisi gönderilmez. Not yoksa veya okunamıyorsa fotoğraf çevrilmez. **Neden:** L4'te yan giden fotoğraflarda 8B
  "bulanık" dedi veya metin uydurdu, aynı fotoğraf dik gidince okudu.
- Fotoğraf, adım a'daki endpoint mantığından ve Mistral okuyucusundan geçer. Yani denetimler de çalışır.
- Model `MISTRAL_MODEL` ile seçilir: `MISTRAL_MODEL=ministral-14b-2512 npm run try-labels`.
- Her fotoğraf için ekrana yazılır: dosya adı, model, her trigger'ın sonucu ve eşleşmeleri, eser miktar notu, okunan
  metin veya okunamama nedeni ya da hata, token sayıları ve **tahmini ücret** (sent). Sonda toplam çağrı ve ücret.
- Ücret: token × modelin fiyatı (yukarıdaki tablo). Bilinmeyen bir model için ücret "unknown" yazar.
- Her çağrı `usage.csv`'ye bir satır ekler: tarih, dosya adı, model, token sayıları, ücret. Etiket metni ve
  trigger'lar yazılmaz.
- **Çağrı sınırı:** `usage.csv`'deki çağrılar ile klasördeki fotoğraf sayısının toplamı 150'yi geçecekse komut hiç
  çağrı yapmadan durur ve kaç çağrı kaldığını söyler.
- Anahtar yoksa komut çağrı yapmadan durur ve `frontend/.env.local` dosyasını söyler. Anahtar hiçbir yere yazdırılmaz.
- Fotoğraflar sırayla, tek tek gönderilir.

## Akış

Adım a'daki akış geçerlidir. C kutusu "Sahte okuyucu" yerine "Mistral okuyucusu" olur: anahtar yoksa, Mistral hata
verirse veya cevap yarıda kalırsa `502`.

## Ön koşullar ve son koşullar

**Önce:** `frontend/.env.local` içinde `MISTRAL_API_KEY` vardır. Mistral hesabında verilerin eğitimde kullanılması
kapatılmıştır (ilk gerçek çağrıdan önce, kullanıcı yapar).

**Başarılı olursa:** endpoint'in cevabı gerçek etiketten gelir. Cevap adım a'daki denetimlerden geçmiştir.

**Başarısız olursa:** adım a'daki gibi `502` veya `504`, hiçbir trigger için sonuç yoktur.

## Değişmezler

Adım a'dakilerin hepsi geçerlidir. Ek olarak:

- Otomatik testler Mistral'e hiç istek göndermez.
- Anahtar loglarda, hata mesajlarında, komutun çıktısında ve git'te yoktur.
- Bu adımda en fazla 152 gerçek çağrı yapılır: komutla 150, `curl` ile 2.

## Hata durumları

- **Anahtar yok:** endpoint `502`, logda yalnızca hata adı. Komut çağrı yapmadan durur.
- **Anahtar yanlış (401) veya Mistral'in sınırı doldu (429):** `502`. Komutun çıktısında HTTP durum kodu görünür.
- **Mistral cevabı yarıda kesildi veya JSON değil:** `502`.
- **Mistral 30 saniyede cevap vermedi:** `504`, Mistral isteği iptal edilir.
- **Şemalı cevap fotoğrafla çalışmıyor (L3'te görülürse):** okuyucu `json_object` biçimine geçer, şema talimatta
  yazar, denetim Zod ile zaten yapılıyor. Bu, elle denemede bulunan bir sorun olarak düzeltilir.

## Kontroller

Adım a'nın B1-B20 testleri değişmeden geçmeye devam eder. B20, `LABEL_READER=fake` sayesinde sahte okuyucuyla çalışır.

**Backend, `frontend/tests/mistralLabelReader.test.ts`** (gerçek okuyucu, sahte `fetch` ve elle yazılmış Mistral cevabı):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B21 | Mistral'e giden istek | `tomato`, `süt` ve bir JPEG ile okunur | Adres Mistral'in chat completions adresi, `Authorization: Bearer <anahtar>`, model `ministral-8b-2512`, fotoğraf `data:image/jpeg;base64,` ile başlar, iki trigger da istekte, `response_format.type` `json_schema` ve `strict: true`, `max_tokens` 1500, endpoint'in sinyali `fetch`'e verilmiş. Şemada `linesLeavePhoto` (boolean) ve `reading` zorunlu, `linesLeavePhoto` ilk alan |
| B22 | Model ayarı | `ministral-14b-2512` modeliyle okunur | İstekteki model `ministral-14b-2512` |
| B23 | Geçerli cevap | Mistral `linesLeavePhoto: false` ve geçerli bir `reading` döner | Okuyucu `reading`'i olduğu gibi döner. Callback'e giriş ve çıkış token sayıları gelir |
| B24 | Anahtar yok | Boş anahtarla okunur | Hata fırlatılır, `fetch` hiç çağrılmaz |
| B25 | Mistral'in cevabı kullanılamaz (7 örnek) | `401`, `429`, `500` durumu, `finish_reason: "length"`, JSON olmayan içerik, `linesLeavePhoto` yok, `linesLeavePhoto` `"true"` (metin) | Hepsinde hata fırlatılır. Hatanın adında ve mesajında anahtar ve trigger yok |
| B39 | Yarım fotoğraf | `linesLeavePhoto: true`, `reading` `ok` ve bir trigger `not_found` | Okuyucu `{ status: "unreadable", reason: "cut_off" }` döner. Callback'e token sayıları yine gelir |
| B40 | Yarım ve bulanık fotoğraf | `linesLeavePhoto: true`, `reading` `unreadable` / `blurry` | Okuyucu `blurry` nedenini değiştirmez |

**Backend, `frontend/tests/handler.test.ts`** (gerçek istek işleme, denetim ve Mistral okuyucusu, sahte `fetch`):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B26 | Mistral okuyucusuyla geçerli istek | Mistral `tomato` için `possible` der, etiket metninde `Tomato` yazar | `200`, `tomato` için `found` (adım a'nın birebir kelime kuralı gerçek okuyucuyla da çalışır) |
| B27 | Mistral okuyucusu hata verir | Mistral `500` döner | `502`, `label_check_failed`. Bir kez log yazılır, içinde anahtar ve trigger yok |

**Backend, `frontend/tests/testGuard.test.ts`** (gerçek Vitest ayarı):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B28 | Testler Mistral'e ulaşamaz | Testin içinden `https://api.mistral.ai/v1/models` adresine `fetch` yapılır | Hata fırlatılır, istek gitmez. `process.env.LABEL_READER` `fake` |

**Backend, `frontend/tests/tryLabels.test.ts`** (komutun hesap kısmı, gerçek kod, dosya ve ağ yok):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B29 | Ücret hesabı (4 örnek) | 4.000 giriş ve 500 çıkış token'ı, 3B, 8B, 14B ve bilinmeyen model | Sırayla 0,045, 0,0675, 0,09 sent ve "unknown" |
| B30 | Çağrı sınırı (3 örnek) | Önceki çağrı ve fotoğraf sayısı: 140+10, 140+11, 0+0 | Sırayla izin verilir, reddedilir (kalan 10), izin verilir |

**Backend, `frontend/tests/text.test.ts`** (gerçek karşılaştırma kodu, `describe("split words")`):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B31 | Eşleşme bölünmüş metinde aranır (4 örnek) | "getrockne- te Tomaten" içinde "getrocknete Tomaten"; "Panier- mehl" içinde "Panier-mehl"; "Obst- und Gemüsepulver" içinde kendisi; "getrockne- te Tomaten" içinde "getrocknete Paprika" | Sırayla var, var, var, yok |
| B32 | Kelime bölünmüş metinde aranır (3 örnek) | "Paprika- pulver" içinde "Paprikapulver" ve "Paprika"; "Kokos- nussöl" içinde "Kokosnuss" | Sırayla var, var, yok (yalnızca kelimenin parçası) |

**Backend, `frontend/tests/checkLabel.test.ts`** (gerçek denetim, elle yazılmış yapay zekâ cevabı,
`describe("split words on the label")`):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B33 | L3'teki cevap | Metinde "getrockne- te Tomaten*", `tomato` eşleşmesinde "getrocknete Tomaten*" | Reddedilmez, `tomato` `found`, dönen etiket metni aynı |
| B34 | Yapay zekâ bölünmüş kelimeyi kaçırır | Trigger "Paprikapulver", metinde "Paprika- pulver scharf", yapay zekâ `not_found` der | `found`, neden "Written on the label" |

**Backend, `frontend/tests/checkLabel.test.ts`** (`describe("quotes that are not on the label")`):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B35 | Geçerli eşleşmenin yanında etikette olmayan alıntı | `hot pepper` `possible`: "Gewürze" ve "Gewürze (Chili, ...)"; `tomato` `found`: "Tomatenmark" | Reddedilmez. `hot pepper` `possible` ve yalnızca "Gewürze" eşleşmesi, `tomato` değişmez |
| B36 | `not_found` yanında etikette olmayan alıntı | `tomato` `not_found`, eşleşme "Ketchup" | Cevap reddedilir |

**Deneme komutu, `frontend/tests/orientation.test.ts`** (gerçek kod, elle kurulmuş JPEG baytları, `describe("photo orientation")`).
`uprightRotation(jpeg: Uint8Array): 0 | 90 | 180 | 270` saat yönünde kaç derece çevrileceğini, `removeExif(jpeg: Uint8Array): Uint8Array`
EXIF'siz JPEG'i döner:

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B37 | Yön notu (6 örnek) | EXIF yönü 1, 3, 6, 8; EXIF yok; EXIF bozuk (yarıda kesilmiş). Hem `MM` hem `II` bayt sırası denenir | Sırayla 0, 180, 90, 270, 0, 0. Hata fırlatılmaz |
| B38 | EXIF silinir | EXIF'li bir JPEG ve EXIF'siz bir JPEG | EXIF'lide yalnızca EXIF bölümü gider, kalan baytlar aynı. EXIF'siz olan değişmez |

**Elle** (`frontend/` içinde, `.env.local` hazırken):

| # | Yap | Gör |
|---|---|---|
| L3 | `label-photos/` içine bir net etiket koy, `npm run try-labels` | Sonuç, token sayıları ve ücret görünür. `usage.csv`'de bir satır. Şemalı cevap fotoğrafla çalışır |
| L4 | Yaklaşık 10 etiketi varsayılan model (8B) ile dene. Aralarında: "Tomatenmark", "Molkenpulver", yalnızca "Gewürze" veya "Aroma", "Kann Spuren von ... enthalten", bir bulanık ve bir yarım fotoğraf. `triggers.txt`: `tomato`, `süt`, `hot pepper`, `hazelnut` ve kendi trigger'ların | `tomato` → `found`, `süt` → `found`, `hot pepper` → `possible`, fındık yalnızca not olarak. Bulanık ve yarım fotoğraf okunamadı der. Etikette olan hiçbir trigger `not_found` olmaz |
| L5 | L4'te bir trigger yanlışlıkla `not_found` çıktıysa aynı fotoğrafları `MISTRAL_MODEL=ministral-14b-2512` ile dene | Hangi modelin yettiği PR'a ve `docs/mvp.md`'ye yazılır. Varsayılan model o olur |
| L6 | `npm run dev` açıkken bir etiket fotoğrafını `curl` ile `/api/check-label`'a gönder (komut aşağıda) | Gerçek sonuç gelir. Terminaldeki logda anahtar, trigger ve etiket metni yok |
| L7 | `git status` | `label-photos/` ve `.env.local` görünmez |

L6'nın komutu (`pesto.jpg` yerine kendi dosyanın adını yaz, her çalıştırma gerçek bir çağrıdır):

```bash
sips -s format jpeg -Z 1540 label-photos/pesto.jpg --out /tmp/label.jpg
printf '{"image":"%s","triggers":["tomato","süt"]}' "$(base64 -i /tmp/label.jpg | tr -d '\n')" |
  curl -s -X POST http://localhost:5173/api/check-label -H "content-type: application/json" --data-binary @-
```

L1 bu adımda geçerliliğini yitirir: dev sunucusu artık gerçek Mistral'i çağırır, 1×1 sahte fotoğraf okunamaz.

## Gerçek çağrılar ve ücret

| Ne | Çağrı | Tahmini ücret |
|---|---|---|
| L3: ilk denemeler ve düzeltmelerin kontrolü | 14 | 0,7 sent |
| L4: 10 etiket, 8B | 10 | 0,6 sent |
| L5: gerekirse 14B | 10 | 0,8 sent |
| Yeniden çekilen fotoğraflar ve L4'te neden arama | 116'ya kadar | 7 sent'e kadar |
| L6: `curl` | 2 | 0,1 sent |
| **En fazla** | **152** (komutla 150, `curl` ile 2) | **yaklaşık 9 sent.** En kötü durumda (152 çağrı da 14B, cevap 1.500 token) **17 sent** |

Hesap: fotoğraf en fazla 3.025 token, talimat ve trigger'larla giriş ~4.000, cevap ~500 token. 3B ile çağrı başına
~0,045, 8B ile ~0,068 sent. L3'te 8B ile ölçülen ~0,055 sent. `curl` çağrıları komutun sayacına girmez, komutun sınırı 150'dir.
**Neden 150:** İlk sınır 38'di. L4'te okunamayan fotoğrafların ve atlanan maddelerin nedenini aramak beklenenden çok çağrı
istedi. Kullanıcı sınırı önce 100'e, sonra 150'ye çıkardı.
Mistral'de harcama sınırı bu adımda konmaz (2.2).

## Kurulum (döngüden önce, `implementer`)

- `frontend/vitest.config.ts`: `LABEL_READER=fake` ve `api.mistral.ai` isteğini engelleyen setup dosyası.
- `frontend/viteDevApi.ts`: `.env.local` içindeki `MISTRAL_` değişkenlerini sunucu tarafına yüklemek.
- `frontend/package.json`: `try-labels` script'i. Paket eklenmez.
- `frontend/.gitignore`: `label-photos/`.

## Döngüde değişebilecek dosyalar

`frontend/api/`, `frontend/server/`, `frontend/scripts/`, `progress.md`.

## Hâlâ çalışmalı

- B1-B20 değişmeden geçer.
- `npm run build` ve `npm run lint` hatasız biter. Build, `scripts/` klasörünün tiplerini de kontrol eder.
- Search ve ürün detayı (L2) bu adımda değişmez.

## Kapsam dışı

- Scan sayfası ve sonuç ekranı: adım c.
- Mistral harcama sınırı, Vercel'e anahtar girmek, istek sınırı: 2.2.
- Talimat metninin ince ayarı: L4-L5 sonucuna göre bu adımda yapılır, ayrı bir kontrol satırı yok.
