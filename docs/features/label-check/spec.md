# Etiketi kontrol et

Bu feature'ın story'leri bu spec'i paylaşır, her biri bir bölüm ekler. Kullanıcı etiketin fotoğrafını verir ve her
trigger'ının üründe olup olmadığını görür.

# Story 1.1: Kullanıcı etiket fotoğrafı seçer ve hangi trigger'larının üründe olduğunu görür

Issue: #1 · Tasarım: `docs/superpowers/specs/2026-12-20-label-photo-check-design.md` ·
Plan (adım a): `docs/superpowers/plans/2026-12-20-label-check-step1-fake-backend.md`

**Bu bölüm yalnızca adım a'yı kapsar:** sahte yapay zekâ cevabıyla çalışan backend. Ekranda yeni bir şey görünmez.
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
- Eser miktar uyarısı hiçbir sonucu değiştirmez.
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
| L1 | Plandaki Task 5, Step 6 `curl` komutunu çalıştır (`domates`, `acı biber`, `kafein`, `Zucker`) | Sırayla `found`, `possible`, `not_found`, `found` |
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
