# SafeBites

> Your reflux & gastritis buddy. Scan or search any product to see if it's safe for you.

SafeBites is a React + TypeScript web app that lets people living with food sensitivities — especially reflux and gastritis — check products against a personal list of trigger ingredients. Add your triggers once, then choose a photo of an ingredients label to see which of your triggers it contains, or search for a product by name.

## Why this exists

After a reflux diagnosis I spent months on a low-acid diet, struggling to figure out which ingredients were causing flare-ups. I worked with a specialist dietitian for reflux and gastritis and would not have figured it out without her. SafeBites is meant to make the day-to-day "can I eat this?" question faster for anyone going through the same trial and error — not to replace medical advice, but to take some of the cognitive load off label reading.

## Features

- **Personal trigger list** — Add and remove ingredients you want to avoid; stored locally in the browser.
- **Label check** — Choose a photo of the ingredients list and see `Found`, `Possible` or `Not found` for each trigger. It can make mistakes, so don't rely on it if you have a severe allergy.
- **Search** — Full-text search across the Open Food Facts database.
- **Product detail** — Image, brand, name, traffic-light safety badge (safe / caution / risky), trigger warnings, nutrient levels, and full ingredients.
- **Favorites** — Save trusted products for quick access.
- **Form validation** — Required + duplicate-check on trigger entry, with friendly error messages.

## Tech stack

- **React 19** + **TypeScript**
- **Vite** (build tool, dev server)
- **React Router v7** (client-side routing, dynamic routes)
- **Tailwind CSS v4** (via `@tailwindcss/vite` plugin, custom theme tokens in `index.css`)
- **React Hook Form** (form state, validation)
- **Mistral** (reads the label photo, called only from the server)
- **Vitest** and **Playwright** (tests)
- **lucide-react** (icons)
- **Open Food Facts API** (product data — free, collaborative database)

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
npm run lint     # ESLint
npm test         # unit tests
npm run test:e2e # screen tests (first time: npx playwright install chromium)
npm run preview  # preview production build
```

Run these in `frontend/`. The label check needs a Mistral API key in `frontend/.env.local` (`MISTRAL_API_KEY=...`). Each check is a paid call. To try the page for free with a fake answer, run `LABEL_READER=fake npm run dev`.

## Project structure

```
src/
  components/
    Header.tsx              Top bar with search
    Layout.tsx              Sidebar + main + footer wrapper
    ProductCard.tsx         Reusable product card with favorite button
    Sidebar.tsx             Left navigation, bottom menu on phones
  context/
    TriggerContext.tsx      createContext + type definition
    TriggerProvider.tsx     Provider component with localStorage sync
  hooks/
    useTriggers.ts          Custom hook to access trigger context
  pages/
    Home.tsx                Hero + "How it works" steps
    Scan.tsx                Label photo + result for each trigger
    Search.tsx              Full-text product search
    ProductDetail.tsx       Product info, safety badge, triggers, nutrients
    MyTriggers.tsx          Trigger ingredient management (React Hook Form)
    MyFavoriteProducts.tsx  Saved favorites grid
  constants/
    triggers.ts             Pre-loaded default triggers
  utils/
    getSafetyLevel.ts       Returns "safe" | "caution" | "risky" for a product
  types.ts                  Shared TypeScript types
```

## Routes

| Path                    | Page                         |
| ----------------------- | ---------------------------- |
| `/`                     | Home                         |
| `/scan`                 | Label check                  |
| `/search`               | Search products              |
| `/my-favorite-products` | Saved favorites              |
| `/my-triggers`          | Personal trigger ingredients |
| `/product/:id`          | Product detail               |

## API integration

Two Vite dev proxy rules (in `vite.config.ts`) handle CORS — the frontend never calls these domains directly:

- `/off-api/*` → `https://world.openfoodfacts.org` (product lookups by barcode)
- `/search-api/*` → `https://search.openfoodfacts.org` (full-text search)

Product data is provided by [Open Food Facts](https://world.openfoodfacts.org), a free and collaborative food product database.

## Architecture notes

**Context + custom hook.** `TriggerProvider` wraps the app in `App.tsx`. The trigger list is held in a single `useState`, kept in sync with `localStorage` via `useEffect`, and exposed through `useTriggers()`. Any component that needs to read triggers or call `addTrigger` / `removeTrigger` imports the hook — no prop drilling.

**Form handling.** `MyTriggers.tsx` uses `useForm<FormValues>()` with `register`, `handleSubmit`, `reset`, and `formState.errors`. Validation rules live on the `register` call (`required` + a `validate` function that checks for duplicates). `reValidateMode: "onSubmit"` keeps errors from re-firing while the user is still typing.

**Safety classification.** `getSafetyLevel(product)` merges the built-in trigger constants with the user's saved triggers, then classifies the product as `risky` (contains a trigger), `caution` (high in fat / salt / sugars / saturated fat), or `safe`.

## Disclaimer

SafeBites is a self-tracking tool and is not a substitute for professional medical advice, diagnosis, or treatment. Always consult a qualified healthcare provider or registered dietitian about your individual dietary needs.

## Acknowledgments

- Product data: [Open Food Facts](https://world.openfoodfacts.org)
- Icons: [Lucide](https://lucide.dev)
- Built as a final project for the ReDI School Web Development program.
