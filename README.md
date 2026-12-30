# SafeBites

> Your reflux & gastritis buddy. Take a photo of an ingredients label and see which of your triggers are in it.

SafeBites is a React + TypeScript web app that lets people living with food sensitivities — especially reflux and gastritis — check ingredients labels against a personal list of trigger ingredients. Add your triggers once, then take or choose a photo of an ingredients label to see which of your triggers it contains.

## Why this exists

After a reflux diagnosis I spent months on a low-acid diet, struggling to figure out which ingredients were causing flare-ups. I worked with a specialist dietitian for reflux and gastritis and would not have figured it out without her. SafeBites is meant to make the day-to-day "can I eat this?" question faster for anyone going through the same trial and error — not to replace medical advice, but to take some of the cognitive load off label reading.

## Features

- **Personal trigger list** — Add and remove ingredients you want to avoid; stored locally in the browser.
- **Label check** — Take or choose a photo of the ingredients list and see `Found`, `Possible` or `Not found` for each trigger.
- **Form validation** — Trigger entries are checked (required, no duplicates, length and number limits), with friendly error messages.

## Tech stack

- **React 19** + **TypeScript**
- **Vite** (build tool, dev server)
- **React Router v7** (client-side routing)
- **Tailwind CSS v4** (via `@tailwindcss/vite` plugin, custom theme tokens in `index.css`)
- **React Hook Form** (form state, validation)
- **Mistral** (reads the label photo, called only from the server)
- **Vitest** and **Playwright** (tests)
- **lucide-react** (icons)
- **Zod** (validates the request and the AI answer on the server)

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
frontend/
  api/
    check-label.ts            Vercel function for POST /api/check-label
  server/
    handler.ts                Request validation, timeout and error responses
    checkLabel.ts             Turns the reader's answer into the result
    mistralLabelReader.ts     Reads the label photo with Mistral
    fakeLabelReader.ts        Free fake answer for trying the page
    text.ts                   Text normalization
    types.ts                  Types of the request and the result
  src/
    components/
      Layout.tsx              Menu + main + footer wrapper
      Sidebar.tsx             Left navigation, bottom menu on phones
      LabelResults.tsx        Summary, result for each trigger and the label text
    context/
      TriggerContext.tsx      createContext + type definition
      TriggerProvider.tsx     Provider component with localStorage sync
    hooks/
      useTriggers.ts          Custom hook to access trigger context
    pages/
      Home.tsx                Hero + "How it works" steps
      Scan.tsx                Label photo + result for each trigger
      MyTriggers.tsx          Trigger ingredient management (React Hook Form)
    utils/
      checkLabel.ts           Calls /api/check-label and checks the answer
      preparePhoto.ts         Resizes the photo to a JPEG before sending
      getTriggerError.ts      Validation rules for a new trigger
      unreadableMessages.ts   Messages for a label that could not be read
  scripts/                    Tries the label reader on your own photos
  tests/                      Unit tests, screen tests in tests/e2e/
  viteDevApi.ts               Runs the API function inside `npm run dev`
```

## Routes

| Path           | Page                         |
| -------------- | ---------------------------- |
| `/`            | Home                         |
| `/scan`        | Label check                  |
| `/my-triggers` | Personal trigger ingredients |

Every other address redirects to the home page.

## API

`POST /api/check-label` takes a JPEG photo and 1 to 30 triggers and returns a verdict for each trigger. In production it runs as a Vercel function; in `npm run dev` the `viteDevApi.ts` plugin runs it. Mistral is called only from there, so the API key never reaches the browser.

## Architecture notes

**Context + custom hook.** `TriggerProvider` wraps the app in `App.tsx`. The trigger list is held in a single `useState`, kept in sync with `localStorage` via `useEffect`, and exposed through `useTriggers()`. Any component that needs to read triggers or call `addTrigger` / `removeTrigger` imports the hook — no prop drilling.

**Form handling.** `MyTriggers.tsx` uses `useForm<FormValues>()` with `register`, `handleSubmit`, `reset`, and `formState.errors`. The validation rules live in `getTriggerError`, called from the `validate` option on the `register` call. `reValidateMode: "onSubmit"` keeps errors from re-firing while the user is still typing.

**No false "not found".** If the label cannot be read or the check fails, the app says so instead of showing a result.

## Disclaimer

SafeBites is a self-tracking tool and is not a substitute for professional medical advice, diagnosis, or treatment. Always consult a qualified healthcare provider or registered dietitian about your individual dietary needs.

## Acknowledgments

- Icons: [Lucide](https://lucide.dev)
- Built as a final project for the ReDI School Web Development program.
