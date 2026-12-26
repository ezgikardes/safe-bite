# <Feature adı>

Bu feature'ın story'leri bu spec'i paylaşır, her biri bir bölüm ekler. <Feature'ı bir iki cümleyle anlat.>

# Story x.x: <kullanıcının gördüğü sonuç, tek cümle>

Issue: #… · Tasarım: `docs/features/<feature>/design.md`

<Kullanıcı ne yapar, ne görür, arkada ne olur: en fazla birkaç cümle.>

> **Şablonu kullanırken:** Bu dosyayı `docs/features/<feature>/spec.md` olarak kopyala, testten ve koddan önce doldur.
> Tasarım belgesindeki kararları tekrar etme, oraya link ver. Bir bölümü yalnızca gerçekten geçerli değilse sil.
> Uygulama kodu yazma, ayrı plan belgesi yoktur.
> Bir kararın nedeni belli değilse "**Neden …:**" diye kısaca yaz. Bu kutuyu da sil.

## Arayüz

### Backend

Ne girer, ne döner: endpoint, istek, cevap ve hatalar. Yeni paket varsa adı ve nedeni.

### Frontend

Sayfa ve component'ler, prop'ları, ekranda görünen metinler.

## Akış

Yalnızca birden fazla yerde çalışan veya cevap bekleyen işlerde. Yukarıdan aşağı çizilir (`flowchart TD`),
her kutunun başında nerede çalıştığı kalın yazar. Yatay `sequenceDiagram` kullanılmaz.

```mermaid
flowchart TD
    A["A · <b>Tarayıcı</b><br/>…"]
    B["B · <b>Backend</b><br/>…"]
    A --> B
```

## Ön koşullar ve son koşullar

**Önce:** çalışmadan önce ne doğru olmalı.

**Başarılı olursa:** sonra ne garanti edilir.

**Başarısız olursa:** sonra ne garanti edilir.

## Değişmezler

Ne olursa olsun bozulmaması gerekenler.

## Hata durumları

- **<Ne ters gitti>:** sistem ne yapar, kullanıcı ne görür.

Her zaman düşün: geçersiz girdi, karşı tarafın cevap vermemesi, eksik ayar.

## Kontroller

Bir satır bir test. Numara testin adına girer, böylece spec ile test dosyası yan yana okunur.
B: backend, F: frontend, L: elle.

**Backend, `<test dosyası>`** (<neyin gerçek, neyin sahte olduğu>):

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| B1 | | | |

**Frontend, `<test dosyası>`:**

Kullanıcının ekranda gördüğü davranışlar `tests/e2e/<ad>.spec.ts` içinde Playwright ile test edilir. Kurallar:
`docs/workflow.md`, "Ekran testleri". Ekran değişmiyorsa bu paragrafı sil.

| # | Durum | Ne yapılır | Ne beklenir |
|---|---|---|---|
| F1 | | | |

**Elle** (testlerin gösteremediği kabul kriterleri):

| # | Yap | Gör |
|---|---|---|
| L1 | | |

## Kurulum (döngüden önce, `implementer`)

Paketler, ayar dosyaları ve script'ler. Yoksa bu bölümü sil.

## Döngüde değişebilecek dosyalar

`implementer`'ın döngüde değiştirebileceği dosya ve klasörler. Testler hiçbir zaman buraya girmez.
`progress.md` her zaman listede olur.

## Hâlâ çalışmalı

Bu değişikliğin bozabileceği yakın davranışlar ve nasıl kontrol edildikleri.

## Kapsam dışı

Bu story'nin dokunmadığı şeyler. Başka bir story'de yapılacaksa numarası.
