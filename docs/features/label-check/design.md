# Etiket fotoğrafından trigger kontrolü: tasarım

**Tarih:** 2026-12-20
**Durum:** istenen değişikliklerle onaylandı (2026-12-20)
**Teknoloji:** Backend **Node.js + TypeScript** ile yazılır ve **Vercel fonksiyonu** olarak çalışır. Ayrı bir sunucu yoktur.

Sıfırdan bir tasarımdır. Eski Java backend'i ve eski planlar dikkate alınmadı.
**(Öneri)** yazan maddeler Claude'un kararıdır, değiştirilebilir.

## Neden

Demoda insanların tarattığı bazı ürünlerin içindekiler bilgisi Open Food Facts'te çıkmadı.
Barkod tarama da yeterince sağlıklı çalışmıyor. Oysa içindekiler listesi ürünün üzerinde yazıyor.

Uygulama reflüsü veya gastriti olan ve eliminasyon diyeti yapan kişiler için.
Tek bir soruya cevap verecek: **"Bu üründe benim trigger'ım var mı?"**

## Kullanıcı ne yapar

1. Trigger'larını ekler.
2. İçindekiler kısmının fotoğrafını çeker veya galeriden seçer.
3. Sonucu görür:

```
🔴 Found:     tomato      → "Tomatenmark" (tomato paste)
🟡 Possible:  hot pepper  → "Gewürze" (spices, not specified)
🟢 Not found: caffeine

Note: may contain traces of hazelnut.

Text read from the label: "Weizenmehl, Tomatenmark, Gewürze, ..."
SafeBites can make mistakes. Don't rely on it if you have a severe allergy.
```

## Kurallar

- **Anlama bakılır.** Trigger "süt", etikette "Molkenpulver" (peynir altı suyu tozu) varsa sonuç "Found" olur.
- **Belirsizlik gizlenmez.** "Gewürze" veya "Aroma" gibi genel ifadeler trigger'ı içerebilecekse sonuç "Possible" olur.
- **Eser miktar uyarısı sonucu değiştirmez.** Sadece küçük bir not olarak görünür. (Öneri) **İstisna:** yapay zekâ
  uyarıyı eşleşme sayarsa sonuç "Possible" olabilir.
- **Okunamayan etiket için sonuç verilmez.** Bulanık, yarım kalmış veya içindekiler kısmı görünmeyen fotoğrafta
  kullanıcıdan yeniden çekmesi istenir. Boş liste ya da "Not found" dönmez. (Öneri)
- **Hata da "Not found" gibi görünmez.** Servis cevap vermezse "Couldn't check right now, please try again" yazar. (Öneri)
- **Etiket her dilde olabilir.** Kullanıcı dil seçmez. Arayüz ve açıklamalar İngilizcedir, etiketteki asıl kelime de gösterilir.
- **Kod, yapay zekâyı denetler:**
  - Trigger okunan içindekiler metninde birebir geçiyorsa, yapay zekâ ne derse desin sonuç "Found" olur.
    Büyük/küçük harf fark etmez, ama tam kelime aranır: "ei" (yumurta), "Weizen" içinde bulunmuş sayılmaz.
  - Yapay zekânın eşleşme diye gösterdiği kelime okunan metinde gerçekten geçmiyorsa o eşleşme atılır. Geçerli
    eşleşme kalmazsa sonuç eşleşmesiz "Possible" olur, diğer sonuçlar gösterilir.
- **Okunan metin gösterilir**, kullanıcı kendisi kontrol edebilir. (Öneri)

## Kapsam dışı

- Barkod, ürün arama, favoriler, ürün detay sayfası ve Open Food Facts kaldırılır.
- Üyelik ve veritabanı yok. Trigger'lar bugünkü gibi tarayıcıda durur. (Öneri)
- Fotoğraf bizim tarafımızda saklanmaz, loglara yazılmaz. Okunması için Mistral'e gönderilir. (Öneri)
- Üyeliğe bağlı, kişi başı günlük kota yok. Yayından önce basit bir kullanım sınırı eklenir (aşağıda).
- Uygulama tıbbi tavsiye vermez, trigger önermez.

Başarısızlık sayılacak şey: okunamayan veya belirsiz bir etikete "Not found" demek.

## Değerlendirilen yollar

| Yol | Artısı | Eksisi |
|---|---|---|
| **1. Node.js + TypeScript ile küçük bir fonksiyon (seçildi, 2026-12-25'ten beri 3 ile birlikte)** | Frontend ile aynı dil ve aynı deploy, sunucu bakımı yok | Platformun süre ve boyut sınırları |
| 2. Ayrı Spring Boot sunucusu | Java pratiği, büyük özelliklere hazır | Tek iş için fazla kurulum ve barındırma |
| 3. Önce OCR, sonra yapay zekâ (adım b'de eklendi) | Adımlar ayrı test edilir, okuma için güven puanı var | İki çağrı, okuma hatası sonraki adıma taşınır |

**Barındırma: Vercel.** Ücretsiz planda günde 100 deploy var. Netlify'ın kredili ücretsiz planında ayda yaklaşık
20 canlı deploy yapılabiliyor ve kredi bitince siteler kapanıyor. Vercel'in ücretsiz planı sadece kişisel,
ticari olmayan kullanım içindir.

## Nasıl çalışır

```
Tarayıcı                       Vercel fonksiyonu              Mistral
fotoğrafı küçült, JPEG yap  →  isteği kontrol et          →  etiketi oku, karşılaştır
sonucu göster               ←  cevabı kontrol et, döndür  ←  yapılandırılmış cevap
```

### Dosyalar (Öneri)

- Vercel'de proje klasörü `frontend/` olur.
- `frontend/api/check-label.ts`: Vercel'in çağırdığı ince katman.
- `frontend/server/`: asıl mantık. Vercel'e bağlı değildir. Yapay zekâ çağrısı dışarıdan verilir,
  böylece testlerde sahte cevap kullanılır.
- Scan sayfası fotoğraf ve sonuç ekranına dönüşür.
- `frontend/tests/`: testler.
- `npm run build`, `api/`, `server/` ve `tests/` klasörlerinin tiplerini de kontrol eder.
- Eski Java `backend/` klasörü kaldırıldı.
- `/api` adresi artık yeni endpoint'in. Open Food Facts yönlendirmesi, eski sayfalar silinene kadar
  `/off-api` adresine taşınır. Bu ilk adımda yapılır.

### İstek: `POST /api/check-label`

```json
{ "image": "<base64 JPEG>", "triggers": ["tomato", "süt"] }
```

- İsteğin tamamı Vercel'in 4,5 MB sınırının altında kalır. Tarayıcı fotoğrafı uzun kenarı en fazla
  1540 piksel olacak şekilde küçültür.
- 1-30 trigger, her biri en fazla 50 karakter. Trigger yoksa kullanıcı önce My Triggers sayfasına yönlendirilir.

### Cevap

```json
{
  "status": "ok",
  "ingredientsText": "Weizenmehl, Tomatenmark, Gewürze",
  "ingredients": [{ "original": "Tomatenmark", "english": "tomato paste" }],
  "results": [
    {
      "trigger": "tomato",
      "verdict": "found",
      "matches": [{ "original": "Tomatenmark", "english": "tomato paste", "reason": "Made from tomatoes" }]
    }
  ],
  "traces": ["hazelnut"]
}
```

`ingredientsText` sadece içindekiler listesidir. "Eser miktarda içerebilir" cümlesi buraya değil, `traces` alanına girer.
Yoksa birebir kelime kontrolü eser miktarı yanlışlıkla "Found" yapar.

`verdict`: `found`, `possible` veya `not_found`.

```json
{ "status": "unreadable", "reason": "blurry" }
```

`reason`: `blurry`, `cut_off` veya `no_ingredients`.

Hatalar: geçersiz istek `400`, yanlış HTTP metodu `405`, çok büyük fotoğraf `413`, yapay zekâ hatası veya geçersiz cevabı `502`, süre aşımı `504`.

### Yapay zekâ cevabının kontrolü

Aşağıdakilerden biri bozuksa cevap kullanılmaz, hata döner:

- Her trigger için tam olarak bir sonuç var.
- `ok` ise içindekiler listesi boş değil.
- Yapay zekâ `found` ve `possible` için en az bir eşleşme vermiş.
- `not_found` sonucunda eşleşme yok. Varsa cevap kendiyle çelişiyordur.
- Cevap yarıda kesilmemiş.

Okunan metinde geçmeyen eşleşme gösterilmez. Bir sonucun geçerli eşleşmesi kalmazsa sonuç eşleşmesiz `possible` olur, hata
dönmez. Bu yüzden arayüz boş `matches` ile gelen `possible`'ı da gösterebilmeli.

Etiketteki yazı talimat değil, veri olarak ele alınır.

### Model ve ücret

- **Karar (2026-12-25, adım b):** fotoğrafı Mistral OCR 3 (`mistral-ocr-2512`) okur, `ministral-8b-2512` metinde trigger'ları
  arar. Fotoğrafı tek başına okuyan 8B ve 14B gerçek bir etikette maddeleri atladı. Etiket başına yaklaşık 0,22 sent.
  Ayrıntı `spec.md` adım b'de. Aşağıdakiler ilk değerlendirmedir.
- **Mistral'in fotoğraf okuyabilen en ucuz modeli:** Ministral 3 3B (`ministral-3b-2512`).
  1 milyon token için giriş ve çıkış 0,10 dolar ([fiyatlar](https://docs.mistral.ai/inference/pricing)).
- Fotoğraf başına tahmin: **yaklaşık 0,05 sent (ABD doları)**, yani 1000 fotoğraf yaklaşık 50 sent.
- **Risk:** Bu çok küçük bir model. Küçük yazıyı yanlış okuyabilir veya "Molkenpulver → süt" bağını kaçırabilir.
  Koddaki kontroller bunu yakalayamaz, çünkü kelime etikette birebir geçmez.
- Bu yüzden 2. adımda yaklaşık 10 gerçek etiketle denenir. Yetmezse sırayla `ministral-8b-2512` (0,15 dolar) ve
  `ministral-14b-2512` (0,20 dolar) aynı etiketlerle denenir. Model adı bir ayardan okunur, kod değişmez. (Öneri)
- Mistral yapılandırılmış JSON cevabı destekliyor. Bu modelde fotoğrafla birlikte çalıştığı 2. adımda doğrulanır.
- Model en fazla 1540×1540 piksel kullanıyor. Tarayıcı fotoğrafı bu yüzden uzun kenarı 1540 piksel olacak şekilde küçültür.
- `MISTRAL_API_KEY` sadece sunucuda durur. Adı `VITE_` ile başlamaz, yoksa tarayıcıya sızar.
  `.env*` dosyaları `.gitignore`'a eklenir.
- Gerçek fotoğraf göndermeden önce Mistral hesabında verilerin eğitimde kullanılması kapatılır. (Öneri)

### Kullanım sınırı

Yayından önce iki sınır konur, ikisi de kod gerektirmez:

1. **Vercel Firewall kuralı:** `/api/check-label` için IP başına 10 dakikada en fazla 10 istek, fazlası `429`. (Öneri: sayılar)
   Ücretsiz planda proje başına bir sınır kuralı var, pencere en fazla 10 dakika.
   ([belge](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting))
2. **Mistral aylık harcama sınırı:** Öneri 5 dolar. Sınır dolunca istekler reddedilir, kullanıcı
   "Couldn't check right now" mesajını görür.

## Test

- **Otomatik:** sahte yapay zekâ cevabıyla çalışır, ücretsizdir. Üç sonuç türü, okunamayan etiket, geçersiz istek,
  bozuk cevap, birebir kelime kontrolü, uydurma eşleşme ve servis hatası denenir.
  `npm test` testleri bir kez çalıştırıp biter.
- **Elle:** Almanya'dan yaklaşık 10 gerçek etiket. Aralarında net, bulanık, yarım, "Gewürze/Aroma" içeren ve
  "Kann Spuren von ... enthalten" yazan etiketler olur. Otomatik testler gerçek okumanın doğruluğunu göstermez.

## Sıra

İşin user story'lere bölünmüş hali ve sırası `docs/mvp.md` içindedir. Bu belgede geçen adımlar oraya şöyle denk gelir:

| Bu belgede | `docs/mvp.md` |
|---|---|
| 1. adım: sahte cevapla backend | Story 1.1, adım a |
| 2. adım: gerçek etiket, Mistral | Story 1.1, adım b |
| 3. adım: fotoğraf ve sonuç ekranı | Story 1.1 adım c, 1.2-1.5 |
| 4. adım: temizlik | Barkod 1.1'de, diğer eski sayfalar 2.1'de, Netlify 2.2'de |
| 5. adım: sınırlar ve yayın | Story 2.2 |

## `docs/loop-spec.md` ile ilişkisi

`docs/loop-spec.md` ve `.claude/agents/verifier.md` Node.js'e göre güncellendi ve bu tasarımla uyumlu.
Birinci adımda geçerli olan kurallar:

- Testler döngüden önce yazılır, gözden geçirilir ve commit edilir. Başlangıç bir etiketle (örnek: `loop-start-1a`) işaretlenir.
- Döngüde sadece `frontend/api/`, `frontend/server/` ve `progress.md` değişir. Yapay zekâ cevabı sahtedir.
- Bitti demek için `npm test` ve `npm run build` geçmeli, `verifier` da PASS vermeli.
- Paket kurulumu, ayarlar ve Vite değişikliği bu yüzden döngüden önce yapılır.

## Uygulayana bırakılanlar

Yapay zekâ talimatının metni ve ekranın ince görsel ayrıntıları (mevcut stil korunur).
