# Çalışma notları

Claude Code bu depoda çalışırken bu dosyayı okur.

## Nasıl çalışıyoruz

Sub-agent olarak başlatıldıysan bu bölümü atla, yalnızca kendi görevini yap.

Bir özellik üzerinde çalışmadan önce `docs/workflow.md`'yi, güncel story'ler için `docs/mvp.md`'yi oku.

- Kullanıcıyla main agent konuşur. İşi görevlere böler, dağıtır ve sonucu anlatır. Uygulama kodunu kendisi yazmaz.
- Projenin kendi agent'ları kullanılır: `test-writer`, `implementer`, `verifier`, `reviewer`. Superpowers'ın genel uygulama
  skill'leri kullanılmaz.
- Story, kullanıcının görebildiği tek bir sonuçtur. Teknik iş, story'nin içinde bir adımdır.
- Kullanıcı spec'i onayladıktan sonra pull request'e kadar sorulmadan ilerlenir. Durma nedenleri ve yetkiler
  `docs/workflow.md` içindedir. Bu, "commit'ten önce sor" alışkanlığının yerine geçer.
- Ayrı plan belgesi yazılmaz, spec yeterlidir. `superpowers:writing-plans` kullanılmaz, başka bir skill (örneğin
  brainstorming) ona yönlendirse bile.
- Sıra: issue, branch, spec, testler, kod. Her issue için `backend-v2` üzerinden bir feature branch
  açılır. Doğrudan `main` üzerinde çalışma alışkanlığının yerine geçer.

## Dil

- **Türkçe:** bütün dokümanlar, spec'ler, agent dosyaları, GitHub issue'ları ve pull request'ler.
  Teknik terimler İngilizce kalır (context, trigger, endpoint, deploy). İngilizce kopya tutulmaz.
- **İngilizce:** kod, dosya ve test adları, commit mesajları ve uygulamanın arayüzü.

## Klasörler

```
frontend/          React + TypeScript + Vite uygulaması (npm komutları burada çalışır)
frontend/api/      Vercel fonksiyonu (giriş noktası)
frontend/server/   fonksiyonun asıl mantığı
frontend/tests/    testler
docs/              mvp ve çalışma yöntemi
docs/features/     her feature için bir klasör: design.md ve spec.md
```

## Komutlar

`frontend/` içinde:

```bash
npm run dev       # yerel sunucu (http://localhost:5173)
npm run build     # tip kontrolü + canlı build
npm run lint      # ESLint
npm test          # testler (bir kez çalışır)
npm run test:e2e  # ekran testleri (Playwright, ilk seferde: npx playwright install chromium)
npm run preview   # canlı build'i yerelde göster
```

## Mimari

**safe-bite**, kullanıcının kişisel trigger'larını ürünlerin içindekileriyle karşılaştıran bir React + TypeScript
uygulamasıdır. Bugün ürün bilgisi Open Food Facts'ten gelir. MVP bunun yerine etiket fotoğrafını okur.

### Sayfalar

Bütün sayfalar `Layout` (`frontend/src/components/Layout.tsx`) içinde çizilir: `Sidebar` (768 pikselden dar ekranda alt menü) ve `<Outlet />`.
Adresler `frontend/src/App.tsx` içinde tanımlıdır:

| Adres | Sayfa |
|---|---|
| `/` | Ana sayfa |
| `/search` | Ürün arama |
| `/scan` | Etiket fotoğrafı kontrolü |
| `/my-favorite-products` | Favori ürünler |
| `/my-triggers` | Kişisel trigger'lar |
| `/product/:id` | Ürün detayı |

### Open Food Facts

Frontend bu adresleri doğrudan çağırmaz, `vite.config.ts` içindeki yönlendirmeleri kullanır:

- `/off-api/*` → `https://world.openfoodfacts.org`: barkodla ürün bilgisi
- `/search-api/*` → `https://search.openfoodfacts.org`: ürün arama

### Etiket kontrolü

`POST /api/check-label`, etiket fotoğrafını ve trigger'ları alan yeni endpoint'tir. Canlıda Vercel fonksiyonu
olarak, `npm run dev` içinde `frontend/viteDevApi.ts` eklentisiyle çalışır.

### Önemli paketler

- **React Router v7:** sayfa geçişleri
- **Tailwind CSS v4:** `@tailwindcss/vite` eklentisiyle, ayarı `frontend/vite.config.ts` içinde
