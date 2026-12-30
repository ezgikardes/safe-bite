# Markette kullan

Ziyaretçi uygulamayı açar, ne işe yaradığını hemen anlar ve markette telefonuyla etiketi kontrol eder. Bu feature'ın
story'leri (2.1, 2.3, 2.2) bu spec'i paylaşır. Genel kararlar: `docs/features/label-check/design.md`.

F ve L numaraları `docs/features/label-check/spec.md`'den devam eder, böylece her numara tek bir testi gösterir.

# Story 2.1: Ziyaretçi ana sayfadan doğrudan etiket kontrolüne geçer

Issue: #6 · Tasarım: `docs/features/label-check/design.md`

Ziyaretçi ana sayfada uygulamanın ne yaptığını tek cümlede okur ve tek düğmeyle Scan sayfasına geçer. Arama, favoriler,
ürün detayı ve Open Food Facts uygulamadan kalkar.

## Arayüz

### Backend

Değişiklik yok.

### Frontend

**Ana sayfa** (telefonda):

```
┌────────────────────────────────────────┐
│ ┌────────────────────────────────────┐ │
│ │ Is my trigger in this?             │ │  yeşil kutu
│ │ Take a photo of an ingredients     │ │
│ │ label and see which of your reflux │ │
│ │ or gastritis triggers are in it.   │ │
│ │ [ Check a label ]                  │ │
│ └────────────────────────────────────┘ │
│ How it works                           │  kutusuz, düz liste
│ 1  Add your triggers                   │
│ 2  Take a photo of the label           │
│ 3  See what's in it                    │
├────────────────────────────────────────┤
│   Home         Scan       My Triggers  │
└────────────────────────────────────────┘
```

- **Metinler** yukarıdaki gibidir. **Neden "safe" yok:** uygulama ürünün güvenli olduğunu söylemez, yalnızca
  trigger'ların etikette olup olmadığını gösterir. Bugünkü "See if it's safe" bunun tersini vaat ediyor.
- **`Check a label`** sayfadaki tek düğmedir ve `/scan`'e gider. Trigger'ı olmayan kullanıcıyı Scan sayfası karşılar (1.5).
- **Adımlar** numaralı, düz bir listedir: açıklama satırı, kenarlık, gölge ve simge yoktur, tıklanmaz. **Neden:** bugünkü
  kutular düğme gibi görünüyor ama basınca bir şey olmuyor.
- **Yeşil kutudaki soluk daireler** kaldırılır, bir şey anlatmıyorlar.
- **Telefonda** yeşil kutudaki yazı kutunun genişliğini kullanır (bugün sağda 256 piksel boş kalıyor). Ana sayfadaki
  hiçbir yazı 14 pikselden küçük değildir.
- Renkler, yazı tipi ve yeşil kutu bugünkü gibi kalır, yeni görünüm 2.3'te gelir.

**Yasal not** (bütün sayfaların altında): metni değişmez, yazısı 14 piksel ve daha koyu olur. **Neden:** açık gri 12
piksel yazı zor okunuyor.

**Menü** (telefonda altta, bilgisayarda solda): `Home`, `Scan`, `My Triggers`. Alt menü, sayfa kaydırılırken içeriğin
üstünde kalır.

**Tanınmayan adres:** `/search` gibi kaldırılan bir adres ve var olmayan her adres ana sayfaya yönlendirilir.
**Neden:** bugün tanınmayan adres menüsüz, boş bir sayfa gösteriyor.

**Kaldırılanlar:** Search, MyFavoriteProducts ve ProductDetail sayfaları; yalnızca bunların kullandığı component, context,
hook, tip ve yardımcı fonksiyonlar; `vite.config.ts` ve `netlify.toml` içindeki Open Food Facts yönlendirmeleri.
`netlify.toml`'un kalanı 2.2'de kaldırılır.

**Dokümanlar:** README ve CLAUDE.md yalnızca var olan sayfaları, dosyaları ve servisleri anlatır.

## Ön koşullar ve son koşullar

**Önce:** yok. Trigger'ı olan da olmayan da ana sayfayı açabilir.

**Sonra:** ana sayfayı açmak ve düğmeye basmak hiçbir istek göndermez, kayıtlı trigger'ları değiştirmez.

## Değişmezler

- Menüdeki ve ana sayfadaki her link var olan bir sayfayı açar.
- Uygulama Open Food Facts'e istek göndermez.
- Ana sayfa hiçbir yerde bir ürünün güvenli olduğunu söylemez.

## Hata durumları

- **Eski veya yanlış adres:** ana sayfa açılır, hata mesajı görünmez.

## Kontroller

B1-B53 ve F1-F51 geçer. **Onaylanmış testlerde tek değişiklik:** F9 ve F10'un (`scan.spec.ts`) beklediği menü listesi beş
sayfadan üçe iner. `label-check/spec.md`'deki F9 satırı da buna göre düzeltilir.

**Frontend, `frontend/tests/e2e/home.spec.ts`** (gerçek sayfa, Chromium; aksi yazmıyorsa 390 piksel, telefon):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| F52 | Ana sayfa | `/` açılır | Başlık, tek cümlelik açıklama, `Check a label` ve `How it works` altında üç adım yukarıdaki metinlerle ve sırayla görünür. Sayfada "search", "favorite" ve "safe" kelimeleri geçmez (alttaki uygulama adı ve yasal not hariç) |
| F53 | Ana düğme (2 örnek) | `Check a label`'a basılır; sırayla `tomato` kayıtlı, trigger yok | Adres `/scan` olur. Sırayla `Choose photo`; `Add your triggers first` görünür |
| F54 | Menü (2 örnek) | Sırayla 390 ve 1280 pikselde menüdeki her linke basılır | Tam üç link vardır: `Home`, `Scan`, `My Triggers`. Her biri kendi sayfasını açar |
| F55 | Okunabilirlik (2 örnek) | Sırayla 390 ve 320 pikselde `/` açılır | Sayfa yana kaymaz. Ana içerikte 14 pikselden küçük yazı yoktur. Açıklama cümlesi ekran genişliğinin en az %60'ını kullanır. Düğme ekranın içindedir. Yasal not en az 14 pikseldir ve zeminiyle kontrastı en az 4,5:1'dir |
| F56 | Alt menü | 390×600 pikselde sayfa baştan sona kaydırılır | Her konumda menü linklerinin üstünde başka bir şey yoktur. En altta, sayfanın son satırı menünün üstünde kalır |
| F57 | Tıklanabilir öğeler | `/` açılır | Ana içerikte tek link vardır (`Check a label`), başka düğme yoktur |
| F58 | Eski adresler (4 örnek) | Sırayla `/search`, `/my-favorite-products`, `/product/123`, `/no-such-page` açılır | Adres `/` olur, ana sayfa ve menü görünür |

F52 ve F55 (320) ile 1280 pikselde ana sayfa ekran görüntüsü kaydeder.

**`verifier` kontrolü** (test değil, arama): `frontend/src`, `vite.config.ts`, `netlify.toml`, README ve CLAUDE.md
içinde Open Food Facts, arama, favori ve ürün detayından iz kalmaz.

**Elle** (telefonda, `frontend/` içinde `npm run dev -- --host` ile):

| # | Yap | Gör |
|---|---|---|
| L25 | Ana sayfayı aç, sona kadar kaydır | Yazılar rahat okunur, hiçbir şey alt menünün üstüne binmez, düğme olmayan hiçbir şey düğme gibi görünmez |
| L26 | `Check a label`'a bas, sonra menüdeki üç sayfayı aç | Hepsi açılır |

## Gerçek çağrılar ve ücret

Yok. Yeni paket de yoktur.

## Döngüde değişebilecek dosyalar

`frontend/src/` (silmek dahil), `frontend/vite.config.ts`, `netlify.toml`, `README.md`, `CLAUDE.md`, `progress.md`.

## Hâlâ çalışmalı

- Scan ve My Triggers sayfaları, yasal notun yazısı dışında değişmez: F1-F51.
- `npm test`, `npm run build`, `npm run lint` ve `npm run test:e2e` hatasız biter.

## Kapsam dışı

- Yeni renkler, yazı tipi ve düzen: 2.3. Yeni logo.
- Yayın ve `netlify.toml`'un tamamen kaldırılması: 2.2.
- Tarayıcıda kalan eski favori kayıtlarını silmek. Uygulama 2.2'de yeni adreste boş başlar.
