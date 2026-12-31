# Entertainment Now

A movie & TV show discovery app built with **React + Vite**, powered by the
[TMDB API](https://developer.themoviedb.org/), with **Firebase Authentication**,
a **Firestore-backed personal watchlist** ("My List"), and an auth-verified
**AI backend** ready for chat + recommendations.

[Live Demo](https://entertainmentnow.netlify.app/)

![React](https://img.shields.io/badge/React-18-61dafb)
![Vite](https://img.shields.io/badge/Vite-4-646cff)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-ffca28)
![TypeScript](https://img.shields.io/badge/Backend-TypeScript%20%2F%20Node-3178c6)

> **For AI coding agents:** read [`AGENTS.md`](AGENTS.md) first and follow its
> required coding-agent workflow. Task-specific guidance lives in
> [`.opencode/skills`](.opencode/skills), and current references are in
> [`docs/`](docs).

## Features

- Browse **Trending**, **Top Rated**, **Popular**, **Animation**, and **Upcoming**
  titles with day/week and movie/TV toggles (Upcoming is movie-only).
- Rich **title details**: overview, rating, cast, crew, production companies,
  official trailers (YouTube), similar titles, and recommendations.
- **Rate, favorite, log and discuss**: 0.5–10 ratings, favorites, a watch-log
  modal with reviews and spoiler flags, review discussions, and title-level
  threads.
- **Explore** with multi-genre filters and sorting, plus infinite scroll.
- **Search** across movies and TV with infinite scroll.

- **Where to watch**: streaming, free, rent, and buy providers by region on every
  title page, with a persisted region and "my services" selection plus an
  "available on my services" filter in Explore and My List.
- **Authentication** via Firebase: email/password, Google, and GitHub sign-in.
- **My List**: bookmark any title, then manage it from a library dashboard with
  **All / Watchlist / Watching / Watched / Dropped / Favorites / Rated / Diary**
  tabs, a public/private profile toggle, an identity editor, and a reusable,
  revocable **shareable public top-10 watchlist** link.
- **Personal library data layer**: watch status, 0.5–10 ratings, favorites,
  likes, private notes/tags, a diary/watch log with rewatches, reviews, review
  and title-level comments, and curated public/private lists with in-app UI.
- **Localization** in seven languages (English, Hindi, Japanese, Korean,
  Simplified Chinese, Spanish, French) with a persisted header selector,
  localized TMDB metadata, dates, and pluralization; see
  [`docs/LOCALIZATION.md`](docs/LOCALIZATION.md).
- **AI scaffold** (server-side): authenticated `/api/chat` (streaming) and
  `/api/recommend` endpoints, with deterministic mock responses until you add a
  provider key (client helpers exist; no UI wired yet).
- Responsive, dark cinematic UI with skeleton loaders and lazy-loaded images.

## Tech stack

**Frontend:** React 18 · Vite 4 · React Router 6 · Redux Toolkit · Axios ·
Firebase (Auth + Firestore) · SCSS · react-select · react-player

**Backend:** TypeScript on Netlify Functions (Node runtime) · Vercel AI SDK
(OpenAI-compatible) · `jose` for Firebase ID-token verification

## Getting started

### 1. Install

```bash
npm install
```

### 2. Configure environment

Copy the template and fill in your own values:

```bash
cp .env.example .env
```

| Variable | Where to get it | Exposed to browser? |
| --- | --- | --- |
| `TMDB_TOKEN` | TMDB → Settings → API → **API Read Access Token** | **No** (server-side) |
| `VITE_FIREBASE_*` | Firebase console → Project settings → Your apps | Yes (public by design) |
| `OPENAI_API_KEY` | Your AI provider dashboard | **No** (server-side) |
| `OPENAI_BASE_URL` | Optional OpenAI-compatible base URL (Azure, OpenRouter, Ollama…) | No |
| `OPENAI_MODEL` | Model id (default `gpt-4o-mini`) | No |
| `FIREBASE_PROJECT_ID` | Firebase console (falls back to `VITE_FIREBASE_PROJECT_ID`) | No (not secret) |

> `TMDB_TOKEN` and `OPENAI_API_KEY` deliberately have **no `VITE_` prefix**, so
> Vite never bundles them into client code. In development the TMDB token is
> injected by the Vite dev proxy; in production both are injected by Netlify
> Functions. Local `npm run dev` requires outbound access to
> `api.themoviedb.org`; see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) if the
> local proxy returns 500.

**AI is optional.** With no `OPENAI_API_KEY` the AI endpoints return deterministic
mock data, so you can build the UI first and add real keys later.

### 3. Enable Firebase services

1. In **Firebase Authentication**, enable the **Email/Password**, **Google**, and **GitHub** sign-in providers. For GitHub, add the OAuth app credentials from GitHub in the Firebase provider settings.
2. In **Firestore Database**, create a database.
3. Deploy the security rules and indexes (project is pinned in `.firebaserc`):

   ```bash
   npx firebase-tools login   # once per machine
   npm run deploy:rules
   ```

   …or paste the contents of `firestore.rules` into the Firestore Rules editor
   in the console. The composite indexes live in `firestore.indexes.json` and
   are required by the library, reviews and lists queries.

### 4. Run

```bash
npm run dev
```

The app runs at `http://localhost:5173`. TMDB calls go to `/api/tmdb`, which the
Vite dev server proxies to TMDB with your secret token.

The AI endpoints are Netlify Functions, so to run them locally use the Netlify
CLI (it serves the app **and** the functions/redirects):

```bash
npx netlify dev
```

## AI backend

The backend is intentionally kept small and secret-safe:

```
netlify/
  functions/
    tmdb.ts        GET  /api/tmdb       (public TMDB proxy, allow-listed)
    chat.ts        POST /api/chat       (auth required, streams text)
    recommend.ts   POST /api/recommend  (auth required, returns JSON)
  lib/
    auth.ts        Firebase ID-token verification (jose)
    ai.ts          model factory, system prompts, mock data
    env.ts         server-only env access
    http.ts        response helpers
```

| Endpoint | Method | Auth | Body | Response |
| --- | --- | --- | --- | --- |
| `/api/chat` | POST | `Authorization: Bearer <firebase-id-token>` | `{ messages?, prompt? }` | streamed `text/plain` |
| `/api/recommend` | POST | `Authorization: Bearer <firebase-id-token>` | `{ items?, prompt?, limit? }` | `{ source, recommendations[] }` |

Unwired client helpers (ready for a future UI) live in
[`src/services/ai.js`](src/services/ai.js):

```js
import { streamChat, recommend } from "./services/ai";

// Streaming chat
await streamChat({
  messages: [{ role: "user", content: "Recommend a show like Dark" }],
  onChunk: (chunk, fullText) => {
    // append `chunk` to your UI
  },
});

// Recommendations (excludes titles the user already saved)
const { source, recommendations } = await recommend({
  items: myList,
  prompt: "Something tense and plot-driven",
  limit: 5,
});
```

**Behaviour:**

- **No `OPENAI_API_KEY`** (or `AI_MOCK=true`): endpoints return mock data with a
  `source: "mock"` marker — everything else (auth, CORS, streaming, validation)
  still runs exactly as in production.
- **`MOCK_AUTH=true`**: skips Firebase token verification only when
  `NETLIFY_DEV=true` or `CONTEXT=dev`; ignored in production.
- **Real mode**: set `OPENAI_API_KEY` (plus optional `OPENAI_BASE_URL` /
  `OPENAI_MODEL`), make sure `FIREBASE_PROJECT_ID` (or
  `VITE_FIREBASE_PROJECT_ID`) is available, and leave `MOCK_AUTH`/`AI_MOCK`
  unset. The server verifies the caller's Firebase ID token and never trusts the
  browser.

## Data model

User data lives in Firestore. Every title is keyed as
`"<mediaType>_<tmdbId>"` (e.g. `movie_550`).

| Collection | Purpose |
| --- | --- |
| `users/{uid}` | profile (`isPublic`, bio) + denormalized `stats` counters |
| `users/{uid}/library/{mediaKey}` | one doc per title: `status` (`watchlist`/`watching`/`watched`/`dropped`), `favorite`, `liked`, `rating` (0.5–10 half points), `note`, `tags`, watch timestamps |
| `users/{uid}/diary/{entryId}` | watch log; each watch/rewatch with date, rating, and optional review |
| `reviews/{entryId}` | public review created from a diary entry (multiple per title allowed) |
| `reviews/{reviewId}/comments/{id}` | comments + one-level replies on a review |
| `media/{mediaKey}/comments/{id}` | title-level discussion threads |
| `lists/{listId}` + `/items/{mediaKey}` | curated public/private lists, ordered items |
| `shares/{shareId}` | public top-10 watchlist snapshot |

- Watch history (`watchedAt`, `lastWatchedAt`, `rewatchCount`) is derived from
  diary entries; rating or changing status alone never creates watch history.
- `library` and `diary` are readable by others only when the profile's
  `isPublic` flag is `true`; `reviews` and comments are public.
- Client services: [`library.js`](src/services/library.js),
  [`reviews.js`](src/services/reviews.js), [`lists.js`](src/services/lists.js),
  [`users.js`](src/services/users.js), [`media.js`](src/services/media.js),
  [`watchProviders.js`](src/services/watchProviders.js).
- **Migration:** on first sign-in after upgrading, `migrateLegacyList` copies any
  old `users/{uid}/list` docs into `library` (as watchlist entries) and removes
  the legacy docs. It is idempotent and stores a flag on the profile.

## Security model

- **TMDB token stays server-side.** The browser only calls same-origin
  `/api/tmdb`. In dev this is the Vite proxy (`vite.config.ts`); in production it
  is `netlify/functions/tmdb.ts`, which validates every request against an
  endpoint allow-list to prevent it from becoming an open proxy.
- **AI keys stay server-side.** `netlify/functions/chat.ts` and
  `netlify/functions/recommend.ts` read `OPENAI_API_KEY` from the server
  environment. The client never sees it.
- **AI endpoints require authentication.** Each request carries a Firebase ID
  token, verified server-side with Google's public JWKS (`netlify/lib/auth.ts`).
  No service-account secret is required to verify identity.
- **Secrets are never committed.** `.env` is git-ignored; `.env.example` contains
  placeholders only.
- **Firestore Security Rules** (`firestore.rules`) enforce that only the owner
  writes their profile, library, diary, reviews, comments and lists. Library and
  diary reads are public only when `users/{uid}.isPublic` is `true`; reviews and
  comments are public; list items follow their parent list's visibility. Ratings
   are validated to the 0.5–10 half-point scale, along with profile `stats`,
   media identity, and diary `watchedOn`; default deny covers everything else.
   A review author can delete child votes/comments during cascade cleanup.
   Public share snapshots are read-only, owner-managed, and revocable.
- **Firebase web config is public by design** — it only identifies the project.
  Protect it by restricting the API key (Google Cloud console), enabling App
  Check, and keeping strict Firestore rules. Do **not** treat it as a secret.

> ⚠️ **Rotate the TMDB token** if it was ever committed to git history. A token
> was present in this repository's history; treat it as compromised and create
> a new one.

## Deploying to Netlify

`netlify.toml` configures the build, functions directory, SPA fallback, the
`/api/tmdb` / `/api/chat` / `/api/recommend` redirects, and security headers.
The build script runs a backend type-check (`tsc`) before `vite build`.

1. Deploy via the Netlify CLI (this site is CLI-deployed, not Git-linked by
   default): `npx netlify-cli@latest deploy --build --prod --context production --site entertainmentnow`.
   See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
2. Add environment variables in **Site settings → Environment variables**:
   - Required: `TMDB_TOKEN` and all `VITE_FIREBASE_*` values.
   - AI (when ready): `OPENAI_API_KEY`, optional `OPENAI_BASE_URL`,
     `OPENAI_MODEL`, and `FIREBASE_PROJECT_ID` (or rely on
     `VITE_FIREBASE_PROJECT_ID`).
   - Do **not** set `MOCK_AUTH`/`AI_MOCK` in production.
3. Deploy. Build: `npm run build` · Publish: `dist` · Functions:
   `netlify/functions`.

## Project structure

```
src/
  components/        reusable UI (carousel, cards, header, add-to-list button…)
  context/           AuthContext (Firebase auth state), WatchRegionContext
  hooks/             useFetch
  i18n/              locale catalogs, detection, translation helpers
  pages/             home, details, explore, search, myList, reviews, contact, 404
  services/          library, reviews, lists, users, media, watchProviders, myList, ai
  store/             Redux Toolkit slice
  utils/             api client, firebase config, auth error mapping
netlify/
  functions/         tmdb, chat, recommend (TypeScript serverless functions)
  lib/               env, http, auth (token verification), ai (model + mocks)
firestore.rules          Firestore security rules
firestore.indexes.json   Firestore composite indexes
netlify.toml             build, functions, redirects, headers
tsconfig.server.json backend TypeScript config
```

## Verification

```bash
npm run typecheck   # backend TypeScript
npm run lint        # frontend ESLint
npm run build       # typecheck + production build
npm run test:rules  # Firestore rules tests against the emulator (requires Java)
```

## Roadmap

See [`docs/BACKLOG.md`](docs/BACKLOG.md) for the current prioritized roadmap.
`PROJECT_ANALYSIS.md` is a historical June 2023 analysis, not current truth.

## Acknowledgements

Data and images provided by [TMDB](https://www.themoviedb.org/). This product
uses the TMDB API but is not endorsed or certified by TMDB.
