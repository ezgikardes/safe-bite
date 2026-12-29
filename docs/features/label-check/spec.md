# Etiketi kontrol et

Bu feature'ın story'leri bu spec'i paylaşır, her biri bir bölüm ekler. Kullanıcı etiketin fotoğrafını verir ve her
trigger'ının üründe olup olmadığını görür.

# Story 1.1: Kullanıcı etiket fotoğrafı seçer ve hangi trigger'larının üründe olduğunu görür

Issue: #1 · Tasarım: `docs/features/label-check/design.md`

**Bu bölüm adım a'yı kapsar:** sahte yapay zekâ cevabıyla çalışan backend. Ekranda yeni bir şey görünmez.
Adım b ve adım c, aşağıda kendi bölümlerindedir.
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
  metnine karıştırırsa, orada geçen trigger fazladan `found` çıkabilir. Model yalnızca uyarıda geçen trigger'a `found` veya
  `possible` derse sonuç `possible` olur. Hiçbir zaman fazladan `not_found` çıkmaz.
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
45 örnek.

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
| B12 | Yapay zekâ cevabı geçersiz (9 örnek) | Düz yazı, boş içindekiler listesi, boş metin, eksik trigger, iki kez cevaplanmış trigger, sorulmamış trigger, eşleşmesiz `found`, eşleşmesiz `possible`, eşleşmeli `not_found` verilir | Hepsi `InvalidReadingError` ile reddedilir |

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
- Scan sayfası ve sonuç ekranı: adım c.
- Eşleşen kelimelerin gösterilmesi: 1.2. Okunamama ve hata mesajları: 1.3 ve 1.4.
- İstek sınırı ve yayın: 2.2.

---

# Story 1.1, adım b: backend gerçek etiket fotoğrafını Mistral ile okur

Issue: #1 · Tasarım: `docs/features/label-check/design.md`

Sahte okuyucunun yerini Mistral alır: `npm run dev` içinde ve ileride Vercel'de endpoint, fotoğrafı gerçekten okur.
Ekranda yine yeni bir şey görünmez. Otomatik testler sahte cevapla kalır, gerçek Mistral çağrısı yalnızca elle
denemede yapılır. Gerçek etiketler küçük bir komutla (`npm run try-labels`) denenir.

**Değişiklik (2026-12-25, L4 sonucu):** okuma artık iki çağrıdır. Önce Mistral OCR 3 etiketteki yazıyı okur, sonra
`ministral-8b-2512` bu metinde trigger'ları arar. Nedeni ve denenenler "Neden iki çağrı" bölümünde.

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

**Mistral okuyucusu** (`frontend/server/`): Mistral'e arka arkaya iki `fetch` isteği gönderir.

**1. Okuma:** `POST https://api.mistral.ai/v1/ocr`

- İstekte: model `mistral-ocr-2512`, fotoğraf (`document: { type: "image_url", image_url: "data:image/jpeg;base64,..." }`) ve
  `confidence_scores_granularity: "word"`. Trigger'lar gönderilmez. **Neden `word`:** `page` ile gelen ortalama başka
  hesaplanıyor ve işe yaramıyor. Uydurulmuş bir metin `page` ile 0,89, `word` ile 0,76 aldı, 0,8 sınırı `word` ile seçildi.
- Cevaptan ilk sayfanın metni (`pages[0].markdown`) ve ortalama güven puanı
  (`pages[0].confidence_scores.average_page_confidence_score`, 0-1) alınır.
- Metinden resim satırları (`![...](...)`), başlık (`#`) ve kalın yazı (`**`) işaretleri temizlenir, baştaki
  ve sondaki boşluklar silinir.
- Aşağıdaki kurallar bu sırayla uygulanır. Biri tutarsa **ikinci çağrı yapılmaz**:
  1. Temizlenen metin boşsa: `unreadable` / `no_ingredients`.
  2. Güven puanı 0,8'den küçükse: `unreadable` / `blurry`. Tam 0,8 geçerlidir.
  3. Metin virgül, herhangi bir tire (Unicode `Pd`: `-`, `–`, `‐` gibi) veya açık parantezle bitiyorsa: `unreadable` / `cut_off`.

**2. Arama:** Mistral'in chat completions adresi, fotoğrafsız

- İstekte: model, talimat, OCR metni, trigger'lar ve cevabın JSON şeması (`strict: true`). Cevap en fazla 3.000 token
  olabilir (`max_tokens`). **Neden:** ücreti sınırlamak. Üç dilli bir etikette cevap 964 token tuttu.
- İstenen cevap: `ingredientItems` (listelerdeki her madde, etiketteki yazımıyla, bütün dillerde, ayrı ayrı), `results`,
  `traces` ve `ingredients` (ilk listenin maddeleri, İngilizce çevirileriyle).
- Ürün adı, "Frei von Milch" gibi iddialar, eser miktar cümlesi ve saklama bilgisi maddelere girmez.
- Okuyucu bunu adım a'daki cevap biçimine çevirip `checkLabel`'a verir. `ingredientItems` boşsa sonuç `unreadable` /
  `no_ingredients` olur.
- **`ingredientsText` OCR metninden kesilir**, modelin yazdığından kurulmaz. `ingredientItems` yalnızca listenin nerede
  başlayıp bittiğini gösterir:
  1. Maddeler sırayla temizlenmiş OCR metninde aranır. Her arama bir önceki bulunan maddenin bittiği yerden başlar.
     Yalnızca harfler ve rakamlar karşılaştırılır: boşluk, noktalama ve işaret farkı önemsizdir ("35%" ile "35 %",
     "Emulgator:" ile "Emulgator"). Harf büyüklüğü, `ß`/`ss` ve `ı`/`i` farkı da önemsizdir. Madde bir kelimenin ortasında
     başlayamaz veya bitemez ("Hafer", "Haferdrink" veya "Hafer-⏎drink" içinde bulunmuş sayılmaz). Bulunamayan madde atlanır.
  2. Metin, bulunan ilk maddenin başından bulunan son maddenin sonuna kadar OCR'da yazdığı gibi kesilir. Madde bir işaretle
     başlıyor veya bitiyorsa ("(Soja)", "35 %") ve OCR'da da o işaret varsa, işaret metne dahildir.
  3. **Modelin verdiği ilk madde bulunamazsa metin OCR metninin en başından, son madde bulunamazsa en sonuna kadar alınır.**
     Bedeli fazladan `found` olabilir (ürün adı, eser miktar cümlesi). Böylece uçtaki madde sessizce kaybolmaz.
  4. Hiçbir madde bulunamazsa okuyucu hata fırlatır (`502`).
- **Neden:** `checkLabel`'ın birebir kelime ve alıntı kuralları modeli denetler, bu yüzden modelin kopyasına değil okunan metne
  bakmalıdır. Model ortadaki bir maddeyi atlasa da kelime metinde kalır.
  1. kuraldaki esneklik ve 3. kural review'da bulundu: model uçtaki "Tomatenmark 35 %" maddesini "Tomatenmark 35%" yazınca madde metinden
  düşüyor, model de `not_found` derse etikette yazan trigger kayboluyordu.
- Aynı trigger için aynı `verdict` tekrar gelirse ilki kullanılır. Farklı `verdict` gelirse dokunulmaz, `checkLabel`
  reddeder. **Neden:** denemede model bir trigger'ı iki kez yazdı, doğru cevap bu yüzden atılırdı.

**İkisi için ortak:**

- Endpoint'in iptal sinyali iki `fetch`'e de verilir. 30 saniyelik süre ikisinin toplamıdır.
- Endpoint'in cevabı ve `checkLabel` denetimi adım a'daki gibidir, aşağıdaki iki kural dışında.
- Her çağrının kullanımı bir callback ile verilir: model, giriş ve çıkış token'ı, okunan sayfa sayısı. OCR'da token 0 ve sayfa
  1, aramada sayfa 0'dır. 2xx dönen ve kullanımı okunabilen her çağrı, cevabı kullanılamasa da (örneğin yarıda kesilse) bildirilir, çünkü
  ücreti ödenmiştir. Kullanımı gelmeyen çağrı deneme komutunda yine sayılır, ücreti "unknown" yazılır. Bunu yalnızca deneme komutu kullanır.
- Okuyucu şu durumlarda hata fırlatır, endpoint `502` döner: anahtar yok (Mistral çağrılmaz), Mistral 2xx dışında bir
  durum döner, OCR cevabında tam bir sayfa yok, metin yok veya güven puanı 0-1 arasında bir sayı değil, aramada `finish_reason` `stop` değil, cevap JSON değil veya
  beklenen biçimde değil.
- Hata mesajı ve adı anahtarı, trigger'ları, etiket metnini ve Mistral'in hata gövdesini içermez. HTTP durum kodu
  mesajda olabilir, loga yine yalnızca hata adı yazılır.

**Neden iki çağrı** (L4'te denendi):

| Yol | Ne oldu |
|---|---|
| Tek çağrı, 8B fotoğrafı okur ve arar | Net bir etikette "basilico 21%" maddesini atladı, `basil` için 3 denemenin 2'sinde `not_found` dedi |
| Aynısı 14B ile | Aynı maddeyi 3'te 3 kaçırdı |
| Talimata "kelime kelime yaz" ve "satırlar taşıyor mu?" sorusu | Yakın çekimi düzeltti, uzak çekimde yine kaçırdı ve net bir etiketi 2'de 2 `cut_off` saydı |
| Önce 8B okur, sonra 8B arar | Bir denemede yalnızca başlığı okudu, süt için `not_found` dedi |
| **Önce OCR 3 okur, sonra 8B arar** | 8 etiket fotoğrafı. Puanı 0,8'in üstündeki 5'inde etikette olan hiçbir trigger kaçmadı, kötü okunan 3'ünü puan eledi |

**Bilinen sınırlar:**

- OCR okuyamadığı fotoğrafta uydurur. Buna karşı tek koruma güven puanıdır. 0,8 yalnızca 8 fotoğrafa bakılarak seçildi:
  iyi okunanlar 0,87-0,98, kötü okunanlar 0,43-0,76 aldı.
- Net çekilmiş ama altı veya üstü kesik bir listede puan yüksek çıkar. 3. kural yalnızca virgül, tire veya parantezle bitenleri
  yakalar. Kalanı için adım c'de ekranda "listenin tamamı görünsün" yazar.
- Puanı geçen bir fotoğrafta da tek tek kelimeler yanlış okunabilir.
- Model listenin ilk veya son maddesini atlarsa kesilen metin onu içermez.
- İlk madde ürün adında da geçiyorsa metin oradan başlar. Çok dilli etikette iki listenin arasındaki eser miktar cümlesi de
  metne girer. İki durumda da o kısımda birebir geçen trigger fazladan `found` çıkabilir.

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

- `found` veya `possible` sonucun geçerli eşleşmesi kalmazsa o trigger eşleşmesiz `possible` olarak döner (`matches: []`),
  diğer sonuçlar değişmez. Trigger metinde birebir geçiyorsa birebir kelime kuralı yine `found` yapar.
  **Neden:** L4'te "Kann Spuren von Haselnüssen ... enthalten" yazan bir çikolatada model `hazelnut` için `possible` deyip bu
  cümleyi alıntıladı. Cümle listede olmadığı için 5 denemenin 5'inde bütün cevap reddedildi. `not_found` yapılmaz, çünkü
  model doğru bir maddeyi yanlış yazmış da olabilir.
- Modelin hiç eşleşme vermediği `found` veya `possible` yine reddedilir (B12).
- `not_found` sonucunda eşleşme varsa, eşleşme etikette olmasa bile cevap yine reddedilir. Atma işlemi bu çelişkiyi
  gizlemez.
- **Neden:** Model doğru bir eşleşmenin yanına kısaltılmış bir alıntı ekledi ("Gewürzmischung*: (Chili*, ...)"). Doğru
  bulunan trigger'lar da bu yüzden kayboldu.

**Ayarlar** (ortam değişkeni):

| Ad | Zorunlu | Ne işe yarar |
|---|---|---|
| `MISTRAL_API_KEY` | Evet | Mistral anahtarı. `VITE_` ile başlamaz, tarayıcıya gitmez |
| `MISTRAL_MODEL` | Hayır | Aramayı yapan model, varsayılan `ministral-8b-2512`. OCR modeli ayar değildir, hep `mistral-ocr-2512` |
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
- Her fotoğraf için ekrana yazılır: dosya adı, her trigger'ın sonucu ve eşleşmeleri, eser miktar notu, okunan maddeler
  veya okunamama nedeni ya da hata, her çağrının modeli ve kullanımı, **tahmini ücret** (sent). Sonda toplam çağrı ve ücret.
- Ücret: token × modelin fiyatı, OCR 3'te sayfa başına 0,2 sent. Bilinmeyen bir model için ücret "unknown" yazar.
- Her çağrı `usage.csv`'ye bir satır ekler, yani okunan bir fotoğraf iki satırdır: tarih, dosya adı, model, token sayıları, ücret. Etiket metni ve
  trigger'lar yazılmaz.
- **Çağrı sınırı:** `usage.csv`'deki çağrılar ile yapılabilecek çağrıların (fotoğraf başına 2) toplamı 200'ü geçecekse komut
  hiç çağrı yapmadan durur ve kaç çağrı kaldığını söyler.
- Her satır, çağrı biter bitmez yazılır. `usage.csv` yoksa sayaç 0'dan başlar, okunamıyorsa komut çağrı yapmadan durur.
- Okuyucunun ve denetimin kendi hataları mesajıyla, başka her hata yalnızca adıyla yazdırılır.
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
- Bu adımda en fazla 204 gerçek çağrı yapılır: komutla 200, `curl` ile 4 (iki deneme).

## Hata durumları

- **Anahtar yok:** endpoint `502`, logda yalnızca hata adı. Komut çağrı yapmadan durur.
- **Anahtar yanlış (401) veya Mistral'in sınırı doldu (429):** `502`. Komutun çıktısında HTTP durum kodu görünür.
- **Mistral cevabı yarıda kesildi veya JSON değil:** `502`.
- **Mistral 30 saniyede cevap vermedi:** `504`, Mistral isteği iptal edilir.
- **OCR çalıştı, arama hata verdi:** `502`. Okunan metin kullanıcıya gösterilmez, OCR ücreti yine ödenir.

## Kontroller

Adım a'nın B1-B20 testleri geçmeye devam eder (B12'nin çıkarılan örneği dışında değişmeden). B20, `LABEL_READER=fake` sayesinde sahte okuyucuyla çalışır.

**Backend, `frontend/tests/mistralLabelReader.test.ts`** (gerçek okuyucu, sahte `fetch` ve elle yazılmış Mistral cevabı):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B21 | Mistral'e giden iki istek | `tomato`, `süt` ve bir JPEG ile okunur | Sırayla iki istek, ikisinde de `Authorization: Bearer <anahtar>` ve endpoint'in sinyali. Birincisi OCR adresine: model `mistral-ocr-2512`, fotoğraf `data:image/jpeg;base64,` ile başlar, güven puanı `word`, trigger yok. İkincisi chat completions adresine: model `ministral-8b-2512`, OCR metni ve iki trigger var, fotoğraf yok, `json_schema` ve `strict: true`, `max_tokens` 3000 |
| B22 | Model ayarı | `ministral-14b-2512` modeliyle okunur | Aramanın modeli `ministral-14b-2512`, OCR'ın modeli değişmez |
| B23 | Geçerli cevap | OCR 0,95 puanla bir metin, arama geçerli bir cevap döner | Okuyucu adım a'nın biçimini döner, `ingredientsText` OCR metninin ilk maddeden sonuncuya kadar olan kısmı. Callback iki kez çağrılır: OCR (0 token, 1 sayfa), arama (token'lar, 0 sayfa) |
| B24 | Anahtar yok | Boş anahtarla okunur | Hata fırlatılır, `fetch` hiç çağrılmaz |
| B25 | Mistral'in cevabı kullanılamaz (12 örnek) | OCR: `401`, `429`, `500`, JSON olmayan cevap, sayfa yok, iki sayfa, güven puanı yok, güven puanı 43. Arama: `500`, `finish_reason: "length"`, JSON olmayan içerik, `ingredientItems` yok | Hepsinde hata fırlatılır. OCR hatasında arama yapılmaz. Hatanın adında ve mesajında anahtar, trigger ve etiket metni yok. `finish_reason: "length"` örneğinde callback yine iki kez çağrılır |
| B39 | Okunamayan fotoğraf (10 örnek) | Puan 0,79; metin boş; metin yalnızca bir resim satırı; metin virgülle, tireyle, açık parantezle biter (puan 0,95); metin boş ve puan 0,5; metin virgülle biter ve puan 0,5; metin `–` ile ve `‐` (U+2010) ile biter (puan 0,95) | Sırayla `blurry`, `no_ingredients`, `no_ingredients`, `cut_off`, `cut_off`, `cut_off`, `no_ingredients`, `blurry`, `cut_off`, `cut_off`. İkinci istek hiç gitmez, callback bir kez çağrılır |
| B40 | Sınırdaki puan | Puan tam 0,8 | Arama yapılır, sonuç döner |
| B41 | Etikette liste yok | Arama boş `ingredientItems` döner | `unreadable` / `no_ingredients` |
| B42 | Tekrarlanan sonuç (2 örnek) | `tomato` iki kez aynı `verdict` ile; iki kez farklı `verdict` ile gelir | Birincide tek `tomato` sonucu kalır. İkincide ikisi de kalır (`checkLabel` reddeder) |
| B43 | İşaretler temizlenir | OCR metninde `# Zutaten`, `**Milch**` ve bir resim satırı var | Aramaya giden metinde `#`, `**` ve resim satırı yok, kelimeler duruyor |
| B44 | Metin OCR'dan kesilir (5 örnek) | OCR "Lezzetli Kekler. Zutaten: Weizenmehl, Milch, Salz. Frei von Soja." ve maddeler: `Weizenmehl`, `Salz` (ortadaki atlanmış); `weizenmehl`, `Kakao`, `SALZ` (uydurma madde, farklı harf). OCR "Zucker, Milch, Zucker" ve `Zucker`, `Zucker`. OCR "Haferdrink. Zutaten: Wasser, Hafer, Salz." ve `Hafer`, `Salz`. OCR "Mehl, Speisefett-⏎säuren. Kühl lagern." ve `Mehl`, `Speisefettsäuren` | Sırayla "Weizenmehl, Milch, Salz"; aynısı; "Zucker, Milch, Zucker"; "Hafer, Salz"; "Mehl, Speisefett-⏎säuren" |
| B45 | Hiçbir madde metinde yok | Maddeler `Kakao`, `Honig`, OCR metninde ikisi de geçmez | Hata fırlatılır, mesajında etiket metni ve trigger yok |
| B49 | Madde OCR'dakinden boşluk veya noktalamayla ayrılıyor (4 örnek) | OCR "Zutaten: Tomatenmark 35 %, Zucker, Salz. Kühl lagern." ve `Tomatenmark 35%`, `Zucker`, `Salz`. OCR "Sauce. Zutaten: Zucker, Emulgator: Lecithine (Soja). Kühl lagern." ve `Zucker`, `Emulgator Lecithine (Soja)`. OCR "Zutaten: Zucker, Kakao 35 %. Kühl lagern." ve `Zucker`, `Kakao 35%`. OCR "Hafer-Drink-Pulver. Zutaten: Rohrzucker, Zucker, Salz." ve `Zucker`, `Salz` | Sırayla "Tomatenmark 35 %, Zucker, Salz"; "Zucker, Emulgator: Lecithine (Soja)"; "Zucker, Kakao 35 %"; "Zucker, Salz" |
| B50 | Uçtaki madde bulunamıyor (3 örnek) | OCR "Sauce. Zutaten: Tomatenmark, Zucker, Salz. Kühl lagern." ve maddeler: `Tomatemark`, `Zucker`, `Salz`; `Tomatenmark`, `Zucker`, `Saltz`; `Tomatemark`, `Zucker`, `Saltz` | Sırayla "Sauce. Zutaten: Tomatenmark, Zucker, Salz"; "Tomatenmark, Zucker, Salz. Kühl lagern."; OCR metninin tamamı |

**Backend, `frontend/tests/handler.test.ts`** (gerçek istek işleme, denetim ve Mistral okuyucusu, sahte `fetch`):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B26 | Mistral okuyucusuyla geçerli istek | OCR metni ve maddelerde `Tomato` yazar, arama `tomato` için `possible` der | `200`, `tomato` için `found` (adım a'nın birebir kelime kuralı gerçek okuyucuyla da çalışır) |
| B27 | Mistral okuyucusu hata verir | OCR `500` döner | `502`, `label_check_failed`. Bir kez log yazılır, içinde anahtar ve trigger yok |
| B46 | Model etikette yazan maddeyi atlar | B44'ün ilk OCR metni ve maddeleri, trigger'lar `Milch` ve `Soja`, model ikisine de `not_found` der | `200`, `Milch` `found` ("Written on the label"), `Soja` `not_found` |
| B51 | Model etikette yazan uçtaki maddeyi hem farklı yazar hem kaçırır | B50'nin ilk OCR metni ve maddeleri, trigger `Tomatenmark`, model `not_found` der | `200`, `Tomatenmark` `found` ("Written on the label") |

**Backend, `frontend/tests/testGuard.test.ts`** (gerçek Vitest ayarı):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B28 | Testler Mistral'e ulaşamaz | Testin içinden `https://api.mistral.ai/v1/models` adresine `fetch` yapılır | Hata fırlatılır, istek gitmez. `process.env.LABEL_READER` `fake` |

**Backend, `frontend/tests/tryLabels.test.ts`** (komutun hesap kısmı, gerçek kod, dosya ve ağ yok):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B29 | Ücret hesabı (5 örnek) | 4.000 giriş ve 500 çıkış token'ı, 3B, 8B, 14B ve bilinmeyen model; OCR 3 ile 1 sayfa | Sırayla 0,045, 0,0675, 0,09 sent, "unknown" ve 0,2 sent |
| B30 | Çağrı sınırı (3 örnek) | Önceki ve yapılacak çağrı sayısı: 190+10, 190+11, 0+0 | Sırayla izin verilir, reddedilir (kalan 10), izin verilir |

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
| B47 | Hiçbir alıntısı etikette olmayan sonuç (2 örnek) | `hazelnut` `possible` ve `hazelnut` `found`, tek eşleşme "Kann Spuren von Haselnüssen enthalten". Yanında `tomato` `found`: "Tomatenmark". `traces` içinde `hazelnut` | İkisinde de reddedilmez. `hazelnut` `possible`, `matches` boş. `tomato` ve `traces` değişmez |
| B48 | Alıntı etikette yok ama trigger metinde birebir geçiyor (2 örnek) | `zucker` `possible` ve `zucker` `found`, tek eşleşme "Ketchup" | İkisinde de `found`, tek eşleşme `Zucker` / `sugar` / `Written on the label` |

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
| L3 | `label-photos/` içine bir net etiket koy, `npm run try-labels` | Sonuç, iki çağrının kullanımı ve ücret görünür. `usage.csv`'de iki yeni satır |
| L4 | Yaklaşık 10 etiketi OCR 3 + 8B ile dene, en az 4'ü daha önce denenmemiş olsun. Aralarında: "Tomatenmark", "Molkenpulver", yalnızca "Gewürze" veya "Aroma", "Kann Spuren von ... enthalten", bir bulanık ve bir yarım fotoğraf. `triggers.txt`: `tomato`, `süt`, `hot pepper`, `hazelnut` ve kendi trigger'ların | `tomato` → `found`, `süt` → `found`, `hot pepper` → `possible`, eser miktardaki fındık notta görünür, sonucu `not_found` veya eşleşmesiz `possible`. Bulanık ve yarım fotoğraf okunamadı der. Etikette olan hiçbir trigger `not_found` olmaz |
| L5 | L4'te bir trigger yanlışlıkla `not_found` çıktıysa OCR metnine bak | Madde metinde yoksa sorun okumada: puan sınırı veya OCR 4.1 kullanıcıya sorulur. Metinde varsa sorun aramada: aynı fotoğraf `MISTRAL_MODEL=ministral-14b-2512` ile denenir |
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
| Yapılanlar: L3, L4'te neden arama ve OCR denemeleri (2026-12-25) | 131 | 7,2 sent |
| Kalan L4 ve düzeltmelerin kontrolü: en fazla 34 fotoğraf, ikişer çağrı | 69 | 8 sent |
| L6: iki `curl` denemesi | 4 | 0,5 sent |
| **En fazla** | **204** (komutla 200, `curl` ile 4) | **yaklaşık 16 sent** |

**Etiket başına yaklaşık 0,22 sent:** OCR 3 sayfa başına 0,2 sent, arama ölçülen 0,01-0,03 sent. Tek çağrılı eski yol ~0,055
sentti. Süre ölçülen 3-9 saniye. `curl` çağrıları komutun sayacına girmez.
Mistral'de harcama sınırı bu adımda konmaz (2.2).

## Kurulum (döngüden önce, `implementer`)

- `frontend/vitest.config.ts`: `LABEL_READER=fake` ve `api.mistral.ai` isteğini engelleyen setup dosyası.
- `frontend/viteDevApi.ts`: `.env.local` içindeki `MISTRAL_` değişkenlerini sunucu tarafına yüklemek.
- `frontend/package.json`: `try-labels` script'i. Paket eklenmez.
- `frontend/.gitignore`: `label-photos/`.

## Döngüde değişebilecek dosyalar

`frontend/api/`, `frontend/server/`, `frontend/scripts/`, `progress.md`.

## Hâlâ çalışmalı

- B1-B20 değişmeden geçer. **İstisna:** B12'nin "etikette olmayan eşleşme" örneği L4'te kural değişince çıkarıldı (B47).
- `npm run build` ve `npm run lint` hatasız biter. Build, `scripts/` klasörünün tiplerini de kontrol eder.
- Search ve ürün detayı (L2) bu adımda değişmez.

## Kapsam dışı

- Scan sayfası ve sonuç ekranı: adım c.
- Mistral harcama sınırı, Vercel'e anahtar girmek, istek sınırı: 2.2.
- Talimat metninin ince ayarı: L4-L5 sonucuna göre bu adımda yapılır, ayrı bir kontrol satırı yok.

---

# Story 1.1, adım c: kullanıcı Scan sayfasında fotoğraf seçer ve sonucu görür

Issue: #1 · Tasarım: `docs/features/label-check/design.md`

Scan sayfasında barkod tarayıcının yerini etiket fotoğrafı alır. Kullanıcı bir fotoğraf seçer, tarayıcı onu dik çevirip
küçültür, `POST /api/check-label`'a gönderir ve her trigger için `Found`, `Possible` veya `Not found` gösterir.
Backend değişmez.

## Arayüz

### Backend

Değişiklik yok. İstek ve cevap adım a ve b'deki gibidir.

### Frontend

Görünüş Yuka'nın sonuç ekranını örnek alır: beyaz kart, üstte fotoğraf ve tek bakışta özet, altta ince çizgilerle ayrılmış
satırlar, renkli noktalar. Uygulamanın kendi renkleri ve yazı tipi kalır. **Yuka'dan alınmayanlar:** puan ve "Good/Bad"
gibi sözler. **Neden:** uygulama ürünün sağlıklı olup olmadığını değil, trigger'ın olup olmadığını söyler.

**Scan sayfası (`/scan`), fotoğraf seçilmeden önce:**

```
Check a label
Choose a photo of the ingredients list to check it against your triggers.

[ Choose photo ]
Tip: get close to the label and make sure the whole list is visible.
```

**Kontrol sürerken:**

```
[fotoğraf]   ◌ Checking the label…
             This usually takes a few seconds.
```

**Sonuç gelince:**

```
┌────────────────────────────────┐
│ [fotoğraf]   🔴 1 trigger found │
│              1 possible        │
│              Choose another photo
├────────────────────────────────┤
│ Watch out                      │
│ tomato                      🔴 │
│ Found                          │
│ ────────────────────────────── │
│ hot pepper                  🟠 │
│ Possible                       │
│                                │
│ No match                       │
│ caffeine                    🟢 │
│ Not found                      │
└────────────────────────────────┘
```

- Fotoğraf seçilince kontrol **hemen başlar**, ayrı bir gönder düğmesi yoktur. **Neden:** markette bir dokunuş az.
- **Seçilen fotoğraf gösterilir**, gönderildiği haliyle. **Neden:** tarayıcı fotoğrafı içindeki yön notuna (EXIF) göre
  çevirir. Telefon yere paralel tutulduysa bu not yanlış olabilir, kod bunu anlayamaz. Kullanıcı fotoğrafın yan
  durduğunu kendisi görür.
- **Özet:**

  | Sonuçlar | Nokta | Yazı |
  |---|---|---|
  | En az bir `found` | kırmızı | `1 trigger found` / `2 triggers found`, varsa altında `1 possible` |
  | `found` yok, en az bir `possible` | turuncu | `1 possible trigger` / `2 possible triggers` |
  | Hepsi `not_found` | yeşil | `No triggers found` |

  "Safe" hiçbir yerde yazmaz. **Neden:** okuma hatalı olabilir, uygulama güvence vermez.
- **Gruplar:** `Watch out` altında önce `Found`, sonra `Possible`; `No match` altında `Not found`. Aynı sonuçtakiler
  cevaptaki sırayla kalır. Boş grubun başlığı görünmez.
- Sonuç yalnızca renkle değil, her zaman yazıyla da gösterilir.
- Kontrol sürerken özetin yerinde dönen bir simge, `Checking the label…` ve `This usually takes a few seconds.` görünür.
  `Choose another photo` gizlenir, yeni fotoğraf seçilemez. **Neden şimdi:** cevap 3-9
  saniye sürüyor, sayfa donmuş gibi görünmemeli. Bekleme ekranının geri kalanı 1.4'te.
- Yeni fotoğraf seçilince önceki sonuç veya mesaj hemen kaybolur. Aynı fotoğraf yeniden seçilebilir.
- Sonuç yoksa özetin yerinde tek mesaj görünür: `Couldn't check this label. Please try another photo.` Nedene göre ayrı
  mesajlar 1.3 ve 1.4'te.
- **Alerji uyarısı yoktur**, sayfanın hiçbir durumunda (2026-12-26, elle denemeden sonra kullanıcı kararı).
- Geniş ekranda içerik diğer sayfalar gibi sola hizalıdır, ortalanmaz (2026-12-26, elle denemede kararlaştırıldı).

**Menü:** 768 pikselden dar ekranda soldaki menünün yerini, ekranın altında sabit duran bir menü alır. İçinde aynı beş
sayfa, simge ve adıyla durur, açık olan sayfa belli olur. Sayfanın sonu menünün altında kalmaz. Daha geniş ekranda
soldaki menü değişmez. **Neden bu adımda:** soldaki menü telefonda ekranın yarısından fazlasını kaplıyor.

**Fotoğrafın hazırlanması** (tarayıcıda):

- EXIF yönüne göre dik çevrilir.
- Uzun kenar 1540 pikselden büyükse 1540'a küçültülür, oran korunur. Küçük fotoğraf büyütülmez.
- JPEG'e çevrilir ve EXIF'siz gönderilir (konum bilgisi de böylece gitmez).
- Tarayıcının açamadığı dosya gönderilmez. Örnek: Chrome HEIC açamaz, Safari açar.

**Kaldırılanlar:** kamerayla barkod okuma, elle barkod girme, `html5-qrcode` paketi. README ve CLAUDE.md'de bunları
anlatan satırlar güncellenir. Ana sayfa metni 2.1'de değişir.

**Eklenecek paket:** `@playwright/test` (1.x, `devDependencies`) ve Chromium tarayıcısı. **Neden:** ekran testleri.
Tarayıcı projeye değil bilgisayara iner, birkaç yüz MB tutar.

## Akış

```mermaid
flowchart TD
    A["A · <b>Tarayıcı</b><br/>fotoğraf seçilir"]
    B["B · <b>Tarayıcı</b><br/>dik çevirir, küçültür, JPEG yapar ve gösterir"]
    C["C · <b>Backend</b><br/>etiketi kontrol eder"]
    D["D · <b>Tarayıcı</b><br/>her trigger için sonucu gösterir"]
    E["E · <b>Tarayıcı</b><br/>tek mesaj gösterir, hiçbir sonuç göstermez"]
    A --> B
    B --> C
    B -->|dosya açılamadı| E
    C -->|"200, status: ok"| D
    C -->|"unreadable, hata, bozuk cevap veya bağlantı yok"| E
```

## Ön koşullar ve son koşullar

**Önce:** kullanıcının en az bir trigger'ı var ve bir fotoğraf seçti.

**Başarılı olursa:** cevaptaki her trigger tam bir kez, kendi sonucuyla görünür.

**Başarısız olursa:** mesaj görünür, hiçbir trigger için sonuç görünmez. Kullanıcı başka fotoğraf seçebilir.

## Değişmezler

- `Not found` ve `No triggers found` yalnızca backend `not_found` dediyse görünür. Hata, okunamayan etiket veya tanınmayan bir
  cevap hiçbir zaman `Not found` olarak görünmez.
- Eski fotoğrafın sonucu, yeni fotoğrafın yanında hiçbir zaman görünmez.
- Fotoğraf, trigger'lar ve cevap tarayıcının konsoluna yazılmaz, fotoğraf tarayıcıda saklanmaz.

## Hata durumları

Hepsinde kullanıcı aynı mesajı görür:

- **Dosya açılamıyor:** istek gönderilmez.
- **Etiket okunamadı** (`unreadable`) **veya backend hata döndü** (`400`, `413`, `502`, `504`).
- **Bağlantı yok.**
- **Cevabın biçimi bozuk** veya tanınmayan bir `verdict` var: cevabın hiçbir parçası gösterilmez.
- **Hiç trigger yok:** backend `400` döner, ücretli çağrı yapılmaz. Doğru yönlendirme 1.5'te.

**Bilinen eksik:** My Triggers sayfası 30'dan fazla, 50 karakterden uzun veya yalnızca noktalamadan oluşan trigger'ı
kabul ediyor, backend ise etmiyor. Böyle tek bir trigger bile her kontrolü bu mesajla bitirir. Bu adımda düzeltilmez.

## Kontroller

B1-B51 değişmeden geçer.

**Frontend, `frontend/tests/e2e/scan.spec.ts`** (gerçek sayfa ve gerçek fotoğraf hazırlama, `/api/check-label` cevabı
sahte, F10 dışında telefon boyutunda Chromium). Test fotoğrafları testin içinde üretilir, gerçek etiket kullanılmaz:

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| F1 | Sayfa açılır | `/scan` açılır | `Choose photo` ve ipucu görünür. Barkod alanı ve alerji uyarısı yok |
| F2 | Üç sonuç | Trigger'lar `caffeine`, `hot pepper`, `tomato`. Fotoğraf seçilir, cevap sırayla `not_found`, `possible`, `found` | İstekte üç trigger var. Özet `1 trigger found` ve `1 possible`. `Watch out` altında sırayla `tomato` `Found`, `hot pepper` `Possible`; `No match` altında `caffeine` `Not found`. Fotoğraf görünür, alerji uyarısı yok |
| F3 | Eşleşmesiz `possible` | Cevap `hazelnut` için `possible`, `matches: []` | `hazelnut` `Possible` |
| F4 | Sonuç yok (6 örnek) | Cevap: `unreadable`; `400`; `502`; bağlantı hatası; `results` alanı olmayan `200`; biri tanınmayan `verdict` olan iki sonuç | Hepsinde mesaj görünür. Hiçbir trigger sonucu, grup başlığı veya özet görünmez |
| F5 | İkinci fotoğraf | İlk fotoğraf sonuç verir. İkincinin cevabı bekletilir, sonra `502` döner | Beklerken `Checking the label…` ve `This usually takes a few seconds.` görünür; eski sonuç ve `Choose another photo` görünmez, yeni fotoğraf seçilemez. Sonra mesaj ve `Choose another photo` görünür, eski sonuç görünmez |
| F6 | Fotoğraf hazırlanır (3 örnek) | EXIF yönü 6 olan 2000×1000 JPEG; 400×300 JPEG; 400×300 PNG | Giden fotoğraf EXIF'siz JPEG. Sırayla 770×1540 ve içeriği dik; 400×300; 400×300 |
| F7 | Dosya fotoğraf değil | Adı `label.jpg` olan bir metin dosyası seçilir | Mesaj görünür, istek hiç gitmez |
| F8 | Özet (3 örnek) | Cevap: iki `found`; yalnızca bir `possible` ve bir `not_found`; hepsi `not_found` | Sırayla `2 triggers found`; `1 possible trigger`; `No triggers found`. Üçüncüde `Watch out` başlığı yok |
| F9 | Telefonda menü | Telefon boyutunda `/scan` açılır, sonuç gösterilir, sonra menüden `My Triggers` seçilir | Menü ekranın altında, beş sayfa da görünür. Sayfa yana kaymaz, en alta inince son yazı menünün üstünde kalır. My Triggers açılır |
| F10 | Bilgisayarda menü | 1280 piksel genişlikte `/scan` açılır | Menü solda, alttaki menü görünmez |

F1, F2, F4 (`unreadable`) ve F5 (beklerken) ekran görüntüsü kaydeder.

**Elle** (`frontend/` içinde `npm run dev` açıkken, gerçek Mistral ile). HEIC fotoğraflar için Safari kullan:

| # | Yap | Gör |
|---|---|---|
| L8 | Trigger'ların `tomato`, `süt`, `hot pepper`. "Tomatenmark", "Molkenpulver" ve yalnızca "Gewürze" yazan etiketleri seç | `tomato` ve `süt` `Found`, `hot pepper` `Possible` |
| L9 | Telefonla dik çekilmiş bir HEIC fotoğrafı Safari'de seç | Fotoğraf ekranda dik durur, sonuç gelir |
| L10 | İçindekiler listesi olmayan bir fotoğraf seç | Mesaj görünür, hiçbir sonuç görünmez |
| L11 | Search sayfasında bir ürün ara, sonuca tıkla | Eskisi gibi çalışır |

## Gerçek çağrılar ve ücret

Otomatik testler ücretsizdir. Elle deneme için en fazla 15 fotoğraf, etiket başına yaklaşık 0,22 sentten **en fazla
yaklaşık 4 sent**.

## Kurulum (döngüden önce, `implementer`)

- `@playwright/test` ve Chromium kurulur, `html5-qrcode` kaldırılır. Build bozulmasın diye barkod kodu da burada silinir,
  Scan sayfasında geçici olarak yalnızca başlık kalır.
- `frontend/playwright.config.ts`: telefon boyutu, görüntüler `test-results/` içine. Test sunucusu **ayrı bir portta**,
  `LABEL_READER=fake` ve boş `MISTRAL_API_KEY` ile açılır, zaten açık olan bir sunucu kullanılmaz. **Neden:** açık duran
  `npm run dev` gerçek Mistral'i çağırır.
- `frontend/package.json`: `test:e2e` script'i.
- `tsconfig` dosyaları: `npm run build`, `tests/e2e/` ve `playwright.config.ts` tiplerini de kontrol eder.
- `.gitignore` ve ESLint: `test-results/` ve `playwright-report/` dışarıda kalır.

## Döngüde değişebilecek dosyalar

`frontend/src/pages/Scan.tsx`, `frontend/src/components/`, `frontend/src/utils/`, `frontend/src/index.css`,
`progress.md`.

## Hâlâ çalışmalı

- Arama, ürün detayı, favoriler ve My Triggers sayfalarının içeriği değişmez: L11.
- `npm test`, `npm run build` ve `npm run lint` hatasız biter.

## Kapsam dışı

- Eşleşen kelimeler, okunan metin ve eser miktar notu: 1.2.
- Nedene göre mesajlar: 1.3. Aynı fotoğrafla tekrar deneme: 1.4. Trigger'sız kullanıcı: 1.5.
- Telefon kamerasını açan düğme: 1.6. Diğer sayfaların telefon görünümü bu adımda düzeltilmez, ana sayfa 2.1'de yenilenir.
- Yuka'daki geçmiş listesi ve satırların açılması. Eşleşen kelimeler 1.2'de gelir.
- Fotoğrafı elle çevirme düğmesi.

---

# Story 1.2: Kullanıcı cevabın etiketteki hangi kelimeden geldiğini görür

Issue: #2 · Tasarım: `docs/features/label-check/design.md`

Sonuç kartı, her trigger'ın sonucunun altında cevabın etiketteki hangi kelimeden geldiğini ve bu kelimenin
İngilizce anlamını gösterir. Kartın altında eser miktar notu ve etiketten okunan içindekiler metni yer alır.
Backend'de yalnızca okunan metindeki tablo işaretleri temizlenir.

## Arayüz

### Backend

Cevabın biçimi değişmez. `status: "ok"` cevabı `ingredientsText`, `ingredients`, `results` ve `traces` alanlarını 1.1'deki
gibi içerir. `ingredients` alanı gösterilmez.

OCR metnindeki markdown tablo işaretleri (satır başındaki, sonundaki ve hücre aralarındaki `|`, `| --- |` satırları)
aramadan önce temizlenir. Hücrelerdeki yazılar değişmez. **Neden:** OCR, dilleri alt alta yazan etiketi tablo sanıyor.
İşaretler ekrana çıkıyor ve metnin sonundaki `|`, yarım kalmış listenin fark edilmesini engelliyor.

### Frontend

Değişiklik yalnızca Scan sayfasının sonuç kartındadır.

- **Eşleşmeler:** Her sonucun altında, cevaptaki `matches` sırasıyla gösterilir. Her eşleşme tek satırdır:
  - `original` ve `english` farklıysa (baştaki/sondaki boşluklar atılmış haliyle, büyük/küçük harf farkı
    gözetmeden karşılaştırılır): `"Tomatenmark" (tomato paste)`
  - `english` boşsa veya `original` ile aynıysa yalnızca asıl kelime tırnak içinde yazılır: `"Zucker"`
  - `reason` gösterilmez.
  - `matches` boşsa (eşleşmesiz `possible`) sonucun altında ek satır olmaz.
- **Eser miktar notu:** `traces` içinde boş olmayan en az bir değer varsa, sonuç gruplarının altında küçük ve
  ikincil renkte tek satır olarak `Note: may contain traces of hazelnut.` yazılır. Birden fazla değer virgül ve
  boşlukla ayrılır: `Note: may contain traces of hazelnut, soy.` Değerlerin başındaki ve sonundaki boşluklar
  atılır; boş veya yalnızca boşluk olan değerler yazılmaz. Değer kalmadıysa not görünmez. Not hiçbir sonucu
  veya özeti değiştirmez.
- **Okunan metin:** Sonuç gruplarının altında `Text read from the label` başlığı ve altında `ingredientsText`
  cevaptaki gibi, kısaltılmadan ve değiştirilmeden bir paragrafta gösterilir. Uzun kelimeler ve metin dar
  ekranda satır içinde kırılır, sayfa yana kaymaz.
- **Uzun kelimeler:** etiketteki asıl kelimeler ve okunan metin Almanca kurallarıyla, İngilizce anlam ve eser miktar
  notu İngilizce kurallarıyla tireyle bölünür. En az 12 harfli kelimeler bölünür, tarayıcı bu sınırı desteklemiyorsa
  kısalar da bölünebilir. Hecelenemeyen kelime tiresiz kırılır. Metnin kendisi değişmez. **Neden Almanca:** etiketlerin
  çoğu Almanya'dan, İngilizce kurallar büyük harfle başlayan kelimeleri bölmüyor.
- **Sıra:** özet → `Watch out` / `No match` grupları (her sonuç kendi eşleşmeleriyle) → eser miktar notu →
  `Text read from the label` ve metin. Boş grupların başlığı 1.1'deki gibi görünmez.
- Yeni fotoğraf seçilince önceki eşleşmeler, not ve okunan metin hemen kaybolur. Hata veya okunamayan etikette
  hiçbiri görünmez.
- Mevcut yazılar, özet, renkler, bekleme ekranı ve hata mesajı değişmez.

**Cevap denetimi:** `status: "ok"` cevabında `ingredientsText` boş olmayan bir metin, `traces` metin dizisi ve
her sonucun `matches` alanı nesne dizisi olmalıdır; her eşleşmede `original` boş olmayan bir metin, `english`
bir metindir. Bunlardan biri eksik veya yanlış türdeyse cevabın hiçbir parçası gösterilmez ve 1.1'deki tek hata
mesajı görünür.

## Ön koşullar ve son koşullar

**Önce:** kullanıcının en az bir trigger'ı var ve bir fotoğraf seçti.

**Başarılı olursa:** her trigger kendi sonucuyla, `found` ve `possible` sonuçları geçerli eşleşmeleriyle
görünür; eser miktar notu ve okunan metin cevaptaki değerlerle gösterilir.

**Başarısız olursa:** 1.1'deki tek hata mesajı görünür; hiçbir sonuç, eşleşme, not veya okunan metin görünmez.

## Değişmezler

- Gösterilen eşleşme, not ve metin cevapta gelenin aynısıdır; eklenmez, uydurulmaz.
- Eser miktar notu sonucu değiştirmez, yalnızca gösterilir.
- `not_found` sonucunda eşleşme satırı görünmez.
- Fotoğraf, trigger'lar, cevap ve metin konsola yazılmaz; fotoğraf tarayıcıda saklanmaz.

## Hata durumları

- **Okunan metin veya eşleşme alanları bozuk:** cevabın hiçbir parçası gösterilmez, tek hata mesajı görünür.
- **Okunamayan etiket, backend hatası veya bağlantı hatası:** 1.1'deki gibi tek hata mesajı görünür; yeni
  alanların hiçbiri görünmez.
- **`traces` boş veya yalnızca boş değerler içeriyor:** not görünmez, sonuçlar normal gösterilir.

## Kontroller

B1-B51 ve F1-F10 değişmeden geçer.

**Backend, `frontend/tests/mistralLabelReader.test.ts`** (Mistral cevabı sahte):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B52 | OCR metni tablo olarak döndürür | Her dilin ayrı satırda olduğu, `\| --- \|` satırlı bir tablo | Arama modeline giden metinde ve `ingredientsText` içinde `\|` ve `---` yoktur, bütün içindekiler sırasıyla durur |
| B53 | Tablodaki liste yarım kalmış | Son hücresi virgülle biten bir tablo | `unreadable`, `cut_off`. Arama modeli çağrılmaz |

**Frontend, `frontend/tests/e2e/label-details.spec.ts`** (gerçek sayfa, `/api/check-label` cevabı sahte, telefon
boyutunda Chromium):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| F11 | `Found` sonucunun eşleşmesi | Trigger `tomato`, cevap `found`, eşleşme `Tomatenmark` / `tomato paste` / neden `Made from tomatoes` | `tomato` `Found` sonucunun altında `"Tomatenmark" (tomato paste)` görünür; neden yazısı görünmez |
| F12 | `Possible` sonucunun genel kelimesi | Trigger `hot pepper`, cevap `possible`, eşleşme `Gewürze` / `spices` | `hot pepper` `Possible` sonucunun altında `"Gewürze" (spices)` görünür |
| F13 | Bir sonuçta birden fazla eşleşme | Trigger `tomato`, cevap `found`, eşleşmeler sırayla `Tomatenmark` / `tomato paste`, `Tomaten` / `tomatoes` | İki satır aynı sırayla görünür |
| F14 | İngilizcesi olmayan veya aslıyla aynı eşleşme (2 örnek) | Eşleşme `Zucker` / boş metin; `Zucker` / `zucker` | İkisinde de yalnızca `"Zucker"` görünür, parantez yok |
| F15 | Eşleşmesiz `possible` | Trigger `hazelnut`, cevap `possible`, `matches: []` | `hazelnut` `Possible` görünür; altında tırnaklı eşleşme satırı yok |
| F16 | Eser miktar notu sonucu değiştirmez | Trigger `hazelnut`, cevap `not_found`, eşleşme yok, `traces: ["hazelnut"]` | `hazelnut` `Not found` kalır; `Note: may contain traces of hazelnut.` görünür; eşleşme satırı yok |
| F17 | Birden fazla eser ve boş değerler (2 örnek) | `traces: ["hazelnut", " soy "]`; `["", "  "]` | Sırayla `Note: may contain traces of hazelnut, soy.` görünür; not hiç görünmez |
| F18 | Okunan metin | `ingredientsText: "Weizenmehl, Tomatenmark, Gewürze, Zucker"` | `Text read from the label` başlığı ve metin aynen görünür |
| F19 | Bozuk ayrıntı alanları (6 örnek) | Cevapta: `ingredientsText` yok; `ingredientsText: "  "`; `traces` dizi değil; `traces` elemanı metin değil; eşleşme nesne değil; eşleşmede `original` boş veya `english` yok | Hepside 1.1'deki tek hata mesajı görünür; hiçbir sonuç, eşleşme, not veya `Text read from the label` başlığı görünmez |
| F20 | Yeni fotoğrafta eski ayrıntılar kaybolur | İlk fotoğraf eşleşmeli sonuç, not ve metin gösterir; ikincinin cevabı bekletilir, sonra `502` döner | Beklerken ve sonra eşleşmeler, not ve okunan metin yoktur; sonra hata mesajı ve `Choose another photo` görünür |
| F21 | Ayrıntıların sırası | `found`, `possible` ve `not_found` sonuçları, bir eser ve okunan metin döner | Yukarıdan aşağıya: özet, `Watch out` sonuçları eşleşmeleriyle, `No match` sonucu, eser notu, `Text read from the label` başlığı ve metin |
| F22 | Dar ekranda uzun içerik | 320 piksel genişlikte uzun eşleşme, uzun eser ve uzun `ingredientsText` gösteren cevap | Sayfa yana kaymaz (`scrollWidth <= clientWidth`); bütün metinler görünür ve kart içinde kalır |

**Elle** (`frontend/` içinde `npm run dev` açıkken, gerçek Mistral ile):

| # | Yap | Gör |
|---|---|---|
| L12 | `tomato` ve `süt` trigger'larıyla "Tomatenmark" ve "Molkenpulver" yazan etiketleri seç | `Found` sonuçlarının altında etiketteki kelime ve İngilizce anlamı görünür; altta okunan metin vardır |
| L13 | `hot pepper` trigger'ıyla yalnızca "Gewürze" veya "Aroma" yazan etiketi seç | `Possible` sonucunun altında buna neden olan genel kelime görünür |
| L14 | `hazelnut` trigger'ıyla üzerinde "Kann Spuren von Haselnüssen enthalten" yazan etiketi seç | `hazelnut` `Not found` kalır; altta eser miktar notu ve okunan metin görünür |
| L15 | Dar ekranda uzun kelimeli bir sonuca bak | Uzun kelime satır sonunda tireyle bölünür, sayfa yana kaymaz |

## Kurulum (döngüden önce, `implementer`)

Yok. Yeni paket veya ayar eklenmez.

## Döngüde değişebilecek dosyalar

- `frontend/server/mistralLabelReader.ts` (yalnızca B52 ve B53 için)
- `frontend/src/components/`
- `frontend/src/utils/`
- `frontend/src/pages/Scan.tsx`
- `progress.md`

## Hâlâ çalışmalı

- B1-B51 ve F1-F10 değişmeden geçer.
- Sonuç grupları, özet, bekleme ekranı, hata mesajı, fotoğraf hazırlama ve menü değişmez.
- `npm test`, `npm run build`, `npm run lint` ve `npm run test:e2e` hatasız biter.
- Search ve ürün detayı sayfaları değişmez.
- Konsola cevap, tetikleyici veya metin yazılmaz.

## Kapsam dışı

- Eşleşmenin neden yazısını göstermek.
- Okunan metni elle düzeltmek.
- Okunamama nedenine göre mesajlar: 1.3. Aynı fotoğrafla tekrar deneme: 1.4. Trigger'sız kullanıcı: 1.5.
- Telefon kamerası: 1.6. Yayın: 2.2.

---

# Story 1.3: Etiket okunamıyorsa kullanıcıdan yeniden çekmesi istenir

Issue: #3 · Tasarım: `docs/features/label-check/design.md`

Etiket okunamadığında kullanıcı nedenini ve neyin fotoğrafını çekeceğini görür, hemen başka bir fotoğraf seçer.
Bugün üç nedende de aynı genel mesaj görünüyor.

## Arayüz

### Backend

Değişiklik yok. Cevap zaten nedeni içerir: `{ "status": "unreadable", "reason": "blurry" | "cut_off" | "no_ingredients" }`.

### Frontend

Değişiklik yalnızca Scan sayfasındadır. `unreadable` cevabında özetin yerinde bir başlık ve bir öneri görünür:

| `reason` | Başlık | Öneri |
|---|---|---|
| `blurry` | `We couldn't read this photo clearly` | `Hold your phone steady, get close and make sure the whole ingredients list is in the photo.` |
| `cut_off` | `Part of the ingredients list is missing` | `Take a photo that shows the whole list, from the first ingredient to the last.` |
| `no_ingredients` | `No ingredients list found` | `Take a photo of the ingredients list, often on the back of the pack. Get close so the text is sharp.` |

**Neden `blurry` mesajı "bulanık" demiyor** (2026-12-28, elle denemeden sonra kullanıcı kararı): backend bulanıklığı ölçmez,
OCR'ın güven puanı 0,8'den düşükse `blurry` der. Net ama kenarı kesik bir fotoğraf da düşük puan alabiliyor.

**Neden `no_ingredients` netlikten de söz ediyor:** fotoğraf hiç okunamayacak kadar bulanıksa OCR boş metin döner,
backend buna da `no_ingredients` der.

```
┌────────────────────────────────────────┐
│ [fotoğraf]  We couldn't read this      │
│             photo clearly              │
│             Hold your phone steady, …  │
│             [ Choose another photo ]   │
└────────────────────────────────────────┘
```

- `Choose another photo` bu üç durumda link gibi değil, ilk ekrandaki `Choose photo` gibi dolu düğme olarak görünür.
  **Neden:** burada yapılacak tek iş odur. Sonuç ekranında ve genel mesajda görünüşü değişmez.
- Seçilen fotoğraf görünmeye devam eder. **Neden:** kullanıcı sorunu kendisi de görür.
- Mesaj ekran okuyucuya 1.1'deki mesaj gibi duyurulur.
- `reason` yoksa veya tanınmıyorsa 1.1'deki genel mesaj görünür:
  `Couldn't check this label. Please try another photo.`
- Diğer bütün hatalarda genel mesaj kalır, onları 1.4 değiştirir.

## Ön koşullar ve son koşullar

**Önce:** kullanıcı bir fotoğraf seçti ve backend `unreadable` döndü.

**Sonra:** nedene ait başlık ve öneri görünür, kullanıcı yeni fotoğraf seçebilir. Hiçbir trigger için sonuç görünmez.

## Değişmezler

- Okunamayan etikette sonuç, özet, grup başlığı, eşleşme, eser miktar notu veya okunan metin görünmez.
- Yeni fotoğraf seçilince önceki mesaj hemen kaybolur.
- Fotoğraf, trigger'lar ve cevap konsola yazılmaz.

## Hata durumları

- **`reason` eksik veya tanınmıyor:** genel mesaj görünür.

## Kontroller

B1-B53 ve F1-F22 geçer. **Onaylanmış testlerde tek değişiklik F4'tedir:** `unreadable` örneği oradan çıkar, çünkü artık
genel mesajı göstermez, yerini F23 alır. F4'te 5 örnek kalır, ekran görüntüsünü `502` örneği kaydeder.

**Frontend, `frontend/tests/e2e/unreadable.spec.ts`** (gerçek sayfa, `/api/check-label` cevabı sahte, telefon
boyutunda Chromium):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| F23 | Nedene göre mesaj (3 örnek) | Cevap `unreadable`; `reason` sırayla `blurry`, `cut_off`, `no_ingredients` | Tablodaki başlık ve öneri aynen görünür, diğer nedenlerin yazıları ve genel mesaj görünmez. Hiçbir sonuç, özet, grup başlığı veya okunan metin yok. Fotoğraf görünür, `Choose another photo` görünür ve fotoğraf seçilebilir |
| F24 | Tanınmayan neden (2 örnek) | Cevap `unreadable`; `reason` yok; `reason: "too_dark"` | Genel mesaj görünür, üç başlıktan hiçbiri ve hiçbir sonuç görünmez |
| F25 | Yeniden çekme | İlk cevap `unreadable` / `blurry`. İkinci fotoğrafın cevabı bekletilir, sonra `tomato` için `found` döner | Beklerken başlık ve öneri görünmez, `Checking the label…` görünür. Sonra `tomato` `Found` görünür, eski mesaj görünmez |
| F26 | Dar ekran | 320 piksel genişlikte `no_ingredients` cevabı | Sayfa yana kaymaz, başlık, öneri ve düğme kart içinde kalır |

F23'ün üç örneği de ekran görüntüsü kaydeder.

**Elle** (`frontend/` içinde `npm run dev` açıkken, gerçek Mistral ile):

| # | Yap | Gör |
|---|---|---|
| L16 | Bulanık bir etiket fotoğrafı seç, sonra aynı etiketin net fotoğrafını seç | Önce `We couldn't read this photo clearly` (çok bulanıksa `No ingredients list found`), sonra sonuçlar |
| L17 | Listenin sonu kadrajın dışında kalan, son görünen yazısı virgül veya tireyle biten bir fotoğraf seç | `Part of the ingredients list is missing`. OCR puanı düşükse `We couldn't read this photo clearly` |
| L18 | Üzerinde içindekiler listesi olmayan bir fotoğraf seç, örneğin paketin ön yüzü | `No ingredients list found` |

**Bilinen eksik:** backend yarım listeyi yalnızca metin virgül, tire veya açık parantezle bitiyorsa anlar. Başka yerden
kesilen liste sonuç verebilir. Bu story bunu değiştirmez.

## Gerçek çağrılar ve ücret

Otomatik testler ücretsizdir. Elle deneme için en fazla 10 fotoğraf, **en fazla yaklaşık 3 sent**.

## Döngüde değişebilecek dosyalar

`frontend/src/pages/Scan.tsx`, `frontend/src/components/`, `frontend/src/utils/`, `progress.md`.

## Hâlâ çalışmalı

- İlk ekran, bekleme ekranı, sonuç kartı ve diğer hatalardaki genel mesaj değişmez: F1-F22.
- `npm test`, `npm run build`, `npm run lint` ve `npm run test:e2e` hatasız biter.

## Kapsam dışı

- Fotoğrafı göndermeden önce bulanıklığını ölçmek.
- Backend'in okunamama kurallarını değiştirmek.
- Bağlantı ve servis hataları, aynı fotoğrafla tekrar deneme: 1.4. Telefon kamerasını açan düğme: 1.6.

# Story 1.4: Kontrol başarısız olursa kullanıcı hata görür ve tekrar dener

Issue: #4 · Tasarım: `docs/features/label-check/design.md`

Bağlantı veya servis yüzünden kontrol yapılamazsa kullanıcı bunu görür ve aynı fotoğrafla tek dokunuşta tekrar dener.
Bugün bu durumda başka fotoğraf seçmesi isteniyor, oysa sorun fotoğrafta değil.

## Arayüz

### Backend

Değişiklik yok.

### Frontend

Değişiklik yalnızca Scan sayfasındadır. Hatalar ikiye ayrılır:

| Ne oldu | Mesaj | Düğmeler |
|---|---|---|
| Tekrar denemek işe yarayabilir: bağlantı yok, 45 saniyede cevap gelmedi, `400` ve `413` dışında bir hata kodu, biçimi bozuk cevap | `Couldn't check right now, please try again` | `Try again` (dolu düğme), `Choose another photo` (link görünümünde) |
| Aynı fotoğraf yine başarısız olur: dosya açılamadı, `400`, `413`, `unreadable` ama nedeni tanınmıyor | 1.1'deki genel mesaj: `Couldn't check this label. Please try another photo.` | `Choose another photo` (bugünkü gibi) |

**Neden bozuk cevap birinci satırda:** market Wi-Fi'ı bağlantıyı kesip kendi giriş sayfasını `200` ile dönebilir. Sorun
fotoğrafta değildir.

```
┌────────────────────────────────────────┐
│ [fotoğraf]  Couldn't check right now,  │
│             please try again           │
│             [ Try again ]              │
│             Choose another photo       │
└────────────────────────────────────────┘
```

- **`Try again`**, ekrandaki fotoğrafı ve trigger'ları yeniden gönderir. Fotoğraf yeniden seçilmez ve yeniden hazırlanmaz.
  İstenildiği kadar denenebilir.
- **Kendiliğinden tekrar denenmez.** **Neden:** her deneme ücretli bir çağrı olabilir.
- **Bekleme ekranı** bugünkü gibi başlar, tekrar denemede de aynıdır. 10 saniye sonra ikinci satır değişir:
  `This usually takes a few seconds.` yerine `Still working. A slow connection can take longer.` **Neden:** cevap
  genellikle 3-9 saniyede gelir, daha uzun sürünce sayfa donmuş gibi görünmemeli.
- **45 saniye sınırı** tarayıcıdadır ve isteğin gönderilmesiyle başlar, sonra istek iptal edilir. **Neden:** backend'in
  30 saniyelik sınırı, bağlantı koparsa tarayıcıya ulaşmaz. Aradaki 15 saniye, yavaş bağlantıda fotoğrafın gitmesi içindir.
- Mesaj ekran okuyucuya önceki mesajlar gibi duyurulur. Klavyeyle tekrar denenince odak kaybolmaz: kontrol bitince
  `Try again` görünüyorsa oraya, görünmüyorsa `Choose another photo`'ya gelir.

## Akış

```mermaid
flowchart TD
    A["A · <b>Tarayıcı</b><br/>fotoğrafı gönderir, bekleme ekranını gösterir"]
    B["B · <b>Backend</b><br/>etiketi kontrol eder"]
    C["C · <b>Tarayıcı</b><br/>sonucu veya okunamama nedenini gösterir"]
    D["D · <b>Tarayıcı</b><br/>hata ve Try again gösterir"]
    E["E · <b>Tarayıcı</b><br/>başka fotoğraf ister"]
    A --> B
    B -->|"sonuç veya bilinen neden"| C
    B -->|"400, 413, tanınmayan neden"| E
    B -->|"başka hata veya bozuk cevap"| D
    A -->|"bağlantı yok veya 45 saniye doldu"| D
    D -->|"Try again: aynı fotoğraf"| A
```

## Ön koşullar ve son koşullar

**Önce:** kullanıcı bir fotoğraf seçti ve kontrol başarısız oldu.

**Tekrar deneme başarılı olursa:** ekran, ilk denemede başarılı olmuş gibi görünür.

**Yine başarısız olursa:** hatanın mesajı görünür, fotoğraf kalır, hiçbir trigger için sonuç görünmez.

## Değişmezler

- Hata hiçbir zaman `Not found` veya `No triggers found` olarak görünmez.
- Aynı anda en fazla bir kontrol sürer. Kontrol sürerken `Try again` ve `Choose another photo` görünmez.
- İptal edilen isteğin geç gelen cevabı hiçbir zaman gösterilmez.
- Fotoğraf, trigger'lar ve cevap konsola yazılmaz, fotoğraf tarayıcıda saklanmaz. Sayfadan çıkınca fotoğraf kaybolur.

## Hata durumları

Yukarıdaki tabloda. Hiç trigger yoksa veya bir trigger geçersizse backend `400` döner ve genel mesaj görünür,
doğru yönlendirme 1.5'te.

## Kontroller

B1-B53 ve F1-F26 geçer. **Onaylanmış testlerde tek değişiklik, beklenen mesajdır:** aşağıdakiler genel mesaj yerine
`Couldn't check right now, please try again` bekler.

- F4: `400` dışındaki dört örnek (`502`, bağlantı hatası, eksik `results`, tanınmayan `verdict`). `400` genel mesajda kalır.
- F5 ve F20: ikinci fotoğrafın `502` cevabı.
- F19: yedi örneğin hepsi.

**Frontend, `frontend/tests/e2e/retry.spec.ts`** (gerçek sayfa, `/api/check-label` cevabı sahte, telefon boyutunda
Chromium; süreler Playwright'ın sahte saatiyle ilerletilir, test gerçekten beklemez):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| F27 | Tekrar denenebilen hata (4 örnek) | Cevap sırayla `502`; `504`; bağlantı hatası; JSON yerine HTML dönen `200` | Yeni mesaj, fotoğraf, `Try again` ve `Choose another photo` görünür. Genel mesaj ve hiçbir sonuç görünmez. Kendiliğinden ikinci istek gitmez |
| F28 | Tekrar denemenin işe yaramadığı hata (4 örnek) | Cevap `400`; `413`; tanınmayan nedenli `unreadable`; fotoğraf olmayan bir dosya seçilir | Genel mesaj ve `Choose another photo` görünür, `Try again` ve yeni mesaj görünmez |
| F29 | Tekrar deneme başarılı | İlk cevap `502`. `Try again`'e basılır, ikinci cevap bekletilir, sonra `tomato` için `found` döner | Beklerken `Checking the label…` ve fotoğraf görünür; hata mesajı, `Try again` ve `Choose another photo` görünmez. Sonra `tomato` `Found` görünür. İki istekteki fotoğraf ve trigger'lar aynıdır |
| F30 | Tekrar deneme de başarısız | İki cevap da `502`, üçüncüsü `found`. `Try again`'e iki kez basılır | İkinci hatadan sonra mesaj ve `Try again` yeniden görünür, üçüncü denemede sonuç görünür |
| F31 | Uzun bekleme | Cevap bekletilir, saat önce 9, sonra toplam 11 saniyeye ilerletilir | 9'da `This usually takes a few seconds.`, 11'de yalnızca `Still working. A slow connection can take longer.` görünür. `Checking the label…` ikisinde de görünür |
| F32 | Cevap hiç gelmez | Cevap bekletilir, saat önce 44, sonra toplam 46 saniyeye ilerletilir. Ardından bekletilen `found` cevabı bırakılır | 44'te kontrol sürer. 46'da yeni mesaj ve `Try again` görünür. Geç cevaptan sonra da ekran değişmez |
| F33 | Hatadan sonra başka fotoğraf | İlk cevap `502`. Başka fotoğraf seçilir, cevap `found` | İkinci istekte yeni fotoğraf vardır, sonuç görünür, hata mesajı ve `Try again` görünmez |
| F34 | Klavye (2 örnek) | İlk cevap `502`. `Try again` klavyeyle çalıştırılır, ikinci cevap sırayla `502`; `found` | Odak sırayla `Try again`'de; fotoğraf seçme alanında |
| F35 | Dar ekran | 320 piksel genişlikte `502` | Sayfa yana kaymaz, mesaj ve iki düğme kart içinde kalır |

F27 (`502`) ve F31 (11 saniye) ekran görüntüsü kaydeder.

**Elle** (`frontend/` içinde `npm run dev` açıkken, gerçek Mistral ile):

| # | Yap | Gör |
|---|---|---|
| L19 | Tarayıcının geliştirici araçlarında Network'ü `Offline` yap, bir etiket fotoğrafı seç. Sonra `Offline`'ı kapatıp `Try again`'e bas | Önce `Couldn't check right now, please try again`, sonra fotoğrafı yeniden seçmeden sonuçlar |

## Gerçek çağrılar ve ücret

Otomatik testler ücretsizdir. Elle deneme için en fazla 5 kontrol, **en fazla yaklaşık 2 sent**. Yeni paket yoktur.

## Döngüde değişebilecek dosyalar

`frontend/src/pages/Scan.tsx`, `frontend/src/components/`, `frontend/src/utils/`, `progress.md`.

## Hâlâ çalışmalı

- İlk ekran, sonuç kartı ve okunamayan etiket mesajları değişmez: F1-F3, F6-F18, F21-F26.
- `npm test`, `npm run build`, `npm run lint` ve `npm run test:e2e` hatasız biter.

## Kapsam dışı

- İnternetsiz kullanım, bağlantı gelince kendiliğinden tekrar deneme.
- Süren kontrolü iptal etme düğmesi.
- Trigger'sız veya geçersiz trigger'lı kullanıcıya doğru mesaj: 1.5. Çok fazla istek sınırı ve mesajı: 2.2.

---

# Story 1.5: Trigger'ı olmayan kullanıcıdan önce eklemesi istenir

Issue: #5 · Tasarım: `docs/features/label-check/design.md`

Hiç trigger'ı olmayan kullanıcı Scan sayfasında fotoğraf seçme düğmesi yerine My Triggers'a giden bir düğme görür.
My Triggers da kontrolde işe yaramayacak trigger'ı eklemez ve nedenini söyler.

## Arayüz

### Backend

Değişiklik yok.

### Frontend

**Scan sayfası, trigger yokken:** başlık kalır. Fotoğraf düğmesi, açıklama ve ipucu görünmez, yerlerine şu kart gelir:

```
Check a label
┌────────────────────────────────────────┐
│ Add your triggers first                │
│ We compare the label with the          │
│ ingredients you want to avoid.         │
│ [ Go to My Triggers ]                  │
└────────────────────────────────────────┘
```

`Go to My Triggers`, `/my-triggers` adresine giden bir linktir. En az bir trigger varsa sayfa bugünkü gibidir.

**My Triggers sayfası:** `Add trigger`'a basılınca aşağıdaki kurallara yukarıdan aşağı bakılır, ilk uyan kuralın mesajı
bugünkü hata satırında görünür. Trigger eklenmez, yazılan metin alanda kalır.

| Kural | Mesaj |
|---|---|
| Boş veya yalnızca boşluk | `Please enter a trigger ingredient.` (bugünkü mesaj) |
| Hiç harf veya rakam yok (`!!!`) | `A trigger needs at least one letter or number.` |
| Baştaki ve sondaki boşluklar silinince 50 karakterden uzun | `Keep it to 50 characters or fewer.` |
| Listede zaten var, büyük/küçük harf farkı sayılmaz | `You've already added this trigger.` (bugünkü mesaj) |
| Listede 30 trigger var | `You can have up to 30 triggers. Remove one to add another.` |

- Trigger, başındaki ve sonundaki boşluk silinerek kaydedilir. Büyük/küçük harf yazıldığı gibi kalır.
- **Neden harf veya rakam şart:** backend `!!!`'ı kabul eder, ama etikette aranacak bir kelime olmadığı için sonucu
  anlamsızdır. 1.1c'deki "backend yalnızca noktalamayı kabul etmiyor" notu yanlıştı.
- **Neden büyük/küçük harf farkı sayılmaz:** backend `Tomato` ile `tomato`'yu tek trigger sayar, listede iki,
  sonuçta bir tane görünürdü. Karşılaştırma backend'deki `normalizeText` ile aynı sonucu verir.
- **Dar ekran:** sayfa 320 pikselde yana kaymaz. Uzun trigger kendi kutusunun içinde alt satıra geçer.
  **Neden:** bugün boş sayfa 320'de 344 piksel genişliğinde, 50 harflik tek bir kelime ise 390'da bile taşıyor.

## Ön koşullar ve son koşullar

**Trigger eklenince:** listede görünür, tarayıcıda saklanır ve alan boşalır. Scan sayfasında fotoğraf seçilebilir.

**Trigger reddedilince:** liste ve saklanan veri değişmez.

**Son trigger silinince:** Scan sayfası yeniden trigger eklenmesini ister.

## Değişmezler

- Trigger yokken `/api/check-label`'a istek gitmez.
- My Triggers'tan eklenen hiçbir trigger, backend'in isteği `400` ile reddetmesine neden olmaz.

## Kontroller

B1-B53 ve F1-F35 değişmeden geçer.

**Frontend, `frontend/tests/e2e/triggers.spec.ts`** (gerçek sayfa, `/api/check-label` cevabı sahte, telefon boyutunda
Chromium):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| F36 | Trigger yok | Scan sayfası açılır | `Add your triggers first` ve `Go to My Triggers` görünür. Fotoğraf seçme alanı ve ipucu yoktur |
| F37 | Trigger ekleyip dönmek | `Go to My Triggers`'a basılır, `tomato` eklenir, menüden Scan'e dönülür, fotoğraf seçilir | Kart görünmez, `Choose photo` görünür. İstekteki trigger'lar `["tomato"]`, sonuç görünür |
| F38 | Son trigger silinir | Tek trigger silinir, menüden Scan'e dönülür | `Add your triggers first` yeniden görünür |
| F39 | Kullanılamayan trigger (5 örnek) | Listede `tomato` varken sırayla boş metin; yalnızca boşluk; `!!!`; 51 harf; ` Tomato ` eklenir | Tablodaki mesaj görünür, liste ve saklanan veri değişmez, yazılan metin alanda kalır |
| F40 | 30 trigger dolu | 31'inci eklenir. Sonra biri silinip yeniden eklenir | Önce 30 sınırının mesajı görünür ve liste değişmez. Sonra trigger eklenir, mesaj görünmez |
| F41 | Kabul edilen trigger (3 örnek) | Sırayla 50 harf; iki yanında boşluk olan 50 harf; ` Süßmolke ` eklenir | Mesaj görünmez, alan boşalır. Trigger boşluksuz ve yazıldığı harflerle saklanır |
| F42 | Dar ekran (3 örnek) | 320 pikselde sırayla liste boş; 50 harflik tek kelime ekli; 51 harf denendi ve hata görünüyor | Sayfa yana kaymaz. Yazı alanı, `Add trigger`, trigger ve silme düğmesi ekranın içindedir |

F36 ve F42 (50 harflik kelime) ekran görüntüsü kaydeder.

**Elle** (`frontend/` içinde `npm run dev` açıkken):

| # | Yap | Gör |
|---|---|---|
| L20 | My Triggers'ta bütün trigger'ları sil, Scan'i aç. Düğmeyle My Triggers'a git, `!!!` eklemeyi dene, sonra gerçek bir trigger ekleyip Scan'e dön | Önce `Add your triggers first`, sonra `!!!` için hata mesajı, en son `Choose photo` |

## Gerçek çağrılar ve ücret

Yok. Yeni paket de yoktur.

## Döngüde değişebilecek dosyalar

`frontend/src/pages/Scan.tsx`, `frontend/src/pages/MyTriggers.tsx`, `frontend/src/components/`, `frontend/src/context/`,
`frontend/src/utils/`, `progress.md`.

## Hâlâ çalışmalı

- Trigger'ı olan kullanıcı için Scan sayfası değişmez.
- `npm test`, `npm run build`, `npm run lint` ve `npm run test:e2e` hatasız biter.

## Kapsam dışı

- Trigger önermek.
- **Önceden kaydedilmiş geçersiz trigger'ları düzeltmek.** Trigger'lar tarayıcıda site adresine göre saklanır. Uygulama
  2.2'de yeni bir adreste (Vercel) yayınlanınca liste boş başlar. Yerelde kalan varsa elle silinir.

---

# Story 1.6: Kullanıcı etiketin fotoğrafını telefonunun kamerasıyla çeker

Issue: #17 · Tasarım: `docs/features/label-check/design.md`

Kullanıcı telefonunda `Take photo`'ya basar, telefonun kendi kamerası açılır. Çektiği fotoğrafı onaylayınca kontrol
kendiliğinden başlar. Galeriden seçmek ikinci yol olarak kalır.

**Neden uygulama içinde canlı görüntü değil:** telefonun kamerasında odak, zoom ve flaş hazırdır, küçük yazı için netlik
önemlidir. Canlı görüntü ayrıca izin ve hata ekranları gerektirir. Bedeli, görüntünün üstüne çerçeve veya ipucu
konamamasıdır.

## Arayüz

### Backend

Değişiklik yok.

### Frontend

Değişiklik yalnızca Scan sayfasındadır. Dokunmatik telefon ve tablette:

| Ekran | Dolu düğme | Link görünümünde |
|---|---|---|
| İlk ekran | `Take photo` (kamera simgesiyle) | `Choose photo` |
| Etiket okunamadı | `Take another photo` | `Choose another photo` |
| Sonuç veya genel hata mesajı | yok | `Take another photo`, `Choose another photo` |
| Tekrar denenebilen hata | `Try again` | `Take another photo`, `Choose another photo` |
| Kontrol sürüyor | yok | yok |

```
İlk ekran
┌────────────────────────────────────────┐
│ Check a label                          │
│ Choose a photo of the ingredients …    │
│ [ (o) Take photo ]                     │
│ Choose photo                           │
│ Tip: get close to the label and …      │
└────────────────────────────────────────┘

Etiket okunamadı
┌────────────────────────────────────────┐
│ [fotoğraf]  We couldn't read this      │
│             photo clearly              │
│             Hold your phone steady, …  │
│             [ Take another photo ]     │
│             Choose another photo       │
└────────────────────────────────────────┘
```

- **`Take photo` ve `Take another photo`** arka kamerayı açar (`capture="environment"`). **`Choose photo` ve
  `Choose another photo`** bugünkü seçiciyi açar, `capture` taşımaz. Telefon bu seçicide kamerayı da önerebilir.
- **Bilgisayarda** bu iki kamera düğmesi görünmez, sayfa bugünkü gibidir. Ayrım ekran genişliğine değil, ana işaretçinin
  parmak olmasına bakar (`pointer: coarse`). **Neden:** bilgisayarda `capture` yok sayılır, `Take photo` bir dosya
  penceresi açardı.
- **Çekilen fotoğraf** seçilenle aynı yoldan gider: dik çevrilir, küçültülür, gönderilir. Uygulama fotoğrafı galeriye
  kaydetmez.
- **Sayfada tek bir dosya alanı kalır**, iki düğme de onu kullanır. **Neden:** onaylanmış testler tek alan bekliyor.
- **Klavye odağı:** kontrol `Take photo` veya `Take another photo` ile başladıysa ve odak kaybolduysa, bitince
  `Take another photo`'ya gelir. `Try again` görünüyorsa 1.4'teki gibi oraya gelir.
- Açıklama ve ipucu metinleri değişmez.

## Ön koşullar ve son koşullar

**Önce:** kullanıcının en az bir trigger'ı var ve kontrol sürmüyor.

**Fotoğraf çekilip onaylanınca:** tek bir kontrol başlar, ekran 1.1-1.4'teki gibi devam eder.

**Kamera fotoğraf çekilmeden kapatılınca:** ekran olduğu gibi kalır, istek gitmez. Önceki sonuç varsa durur.

## Değişmezler

- `Choose photo` ve `Choose another photo`, önce kamera kullanılmış olsa bile kamerayı doğrudan açmaya zorlamaz.
- Kontrol sürerken yeni fotoğraf çekilemez ve seçilemez.
- Trigger yokken kamera düğmesi de görünmez.

## Hata durumları

- **Kamera açılamıyor veya telefon izin vermiyor:** bunu telefon yönetir, uygulamaya bilgi gelmez. Ekran olduğu gibi
  kalır, kullanıcı `Choose photo` ile devam edebilir.
- **Çekilen fotoğraf açılamıyor:** 1.1'deki genel mesaj görünür.

## Kontroller

B1-B53 ve F1-F42 değişmeden geçer.

**Frontend, `frontend/tests/e2e/camera.spec.ts`** (gerçek sayfa, `/api/check-label` cevabı sahte, Chromium; aksi
yazmıyorsa telefon boyutunda ve dokunmatik). Gerçek kamera açılmaz: testler düğmenin açtığı dosya seçiciyi yakalar ve
o andaki `capture` değerine bakar.

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| F43 | Fotoğraf çekmek | `Take photo`'ya basılır, açılan seçiciye fotoğraf verilir, cevap `tomato` için `found` | Basmadan önce `Take photo` ve `Choose photo` görünür. Seçici `capture="environment"` ile açılır. Başka bir şeye basmadan tek istek gider ve `tomato` `Found` görünür |
| F44 | Kameradan sonra galeri | `Take photo`'ya basılır, seçici boş bırakılır. Sonra `Choose photo`'ya basılıp fotoğraf verilir | İkinci seçici `capture` olmadan açılır, sonuç görünür |
| F45 | Yeniden çekmek (4 örnek) | İlk cevap sırayla `found`; `unreadable` (`blurry`); `400`; `502`. `Take another photo` ile başka fotoğraf verilir, ikinci cevap `found` | İlk cevaptan sonra `Take another photo` ve `Choose another photo` görünür. Seçici `capture="environment"` ile açılır. İkinci istekte yeni fotoğraf vardır, sonuç görünür |
| F46 | Vazgeçmek (2 örnek) | İlk ekranda `Take photo`'ya; sonuç ekranında `Take another photo`'ya basılır, seçici boş bırakılır | Ekran değişmez, yeni istek gitmez |
| F47 | Kontrol sürerken | Kamerayla fotoğraf verilir, cevap bekletilir | `Checking the label…` görünür; `Take photo`, `Take another photo` ve `Choose another photo` görünmez |
| F48 | Bilgisayar (2 örnek) | Dokunmatik olmayan tarayıcıda genişlik sırayla 1280; 390. İlk ekrana ve sonuç ekranına bakılır | Kamera düğmeleri görünmez. `Choose photo`, sonra `Choose another photo` görünür ve seçici `capture` olmadan açılır |
| F49 | Klavye (2 örnek) | `Take photo` klavyeyle çalıştırılır, fotoğraf verilir, cevap sırayla `found`; `502` | Odak sırayla `Take another photo`'da; `Try again`'de |
| F50 | Dar ekran (3 örnek) | 320 pikselde sırayla ilk ekran; `unreadable`; `502` | Sayfa yana kaymaz. Görünen bütün düğmeler ekranın içindedir ve üst üste binmez |
| F51 | Trigger yok | Scan sayfası açılır | `Add your triggers first` görünür, `Take photo` yoktur |

F43 (basmadan önce), F45 (`blurry`, `502` ve `found`, ilk cevaptan sonra) ve F48 (1280, ilk ekran) ekran görüntüsü
kaydeder.

**Elle** (telefon ve bilgisayar aynı Wi-Fi'da; `frontend/` içinde `npm run dev -- --host` açıkken terminalde yazan
`Network` adresi telefonda açılır, gerçek Mistral ile):

| # | Yap | Gör |
|---|---|---|
| L21 | `Take photo`'ya bas, bir etiketin fotoğrafını çekip onayla | Arka kamera doğrudan açılır. Onaydan sonra kontrol başlar, fotoğraf dik görünür, sonuç gelir |
| L22 | `Choose another photo`'ya bas, galeriden bir etiket seç | Kamera doğrudan açılmaz, galeriden seçilebilir, sonuç gelir |
| L23 | `Take another photo`'ya bas, çekmeden kamerayı kapat | Önceki sonuç yerinde durur |
| L24 | Etiketi bilerek bulanık çek, sonra `Take another photo` ile net çek | Önce bulanık mesajı, sonra sonuç |

L21 veya L22 başarısız olursa tek dosya alanı yerine iki alana geçmek gerekebilir. Bu, onaylanmış testlerin alanı bulma
biçimini değiştirir, o yüzden önce kullanıcıya sorulur.

## Gerçek çağrılar ve ücret

Otomatik testler ücretsizdir. Elle deneme için en fazla 10 kontrol, **en fazla yaklaşık 3 sent**. Yeni paket yoktur.

## Döngüde değişebilecek dosyalar

`frontend/src/pages/Scan.tsx`, `frontend/src/components/`, `frontend/src/utils/`, `progress.md`.

## Hâlâ çalışmalı

- Bilgisayarda Scan sayfası değişmez.
- Sonuç kartı, okunamama mesajları, tekrar deneme ve trigger'sız ekran: F1-F42.
- `npm test`, `npm run build`, `npm run lint` ve `npm run test:e2e` hatasız biter.

## Kapsam dışı

- Uygulama içinde canlı kamera görüntüsü, bilgisayar kamerası.
- Bir kontrolde birden fazla fotoğraf.
- Fotoğrafı göndermeden önce kırpmak veya netliğini ölçmek.
- Yayındaki adreste deneme: 2.2.
