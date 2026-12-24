# Entertainment Now — Deep-Dive Analysis & Modernization Report

> A retrospective technical analysis of a React + TMDB "movies & shows discovery" web app built in **June 2023** (last meaningful commit **May 2024**), written with a 2026 engineering lens.

| | |
|---|---|
| **Repository** | `Adarshkumbar/Entertainment-Now` (public, ~60 commits) |
| **Live Demo** | https://entertainmentnow.netlify.app/ |
| **Active Development** | Jun 2023 → May 2024 |
| **Type** | Client-side Single Page Application (SPA) |
| **Domain** | Movies & TV show discovery / browsing |
| **Data Source** | [The Movie Database (TMDB) API v3](https://developer.themoviedb.org/) (read-only, application-level Bearer auth) |
| **Author** | Adarsh Kumbar |

---

> **Historical document (June 2023).** This analysis predates the current
> Firebase/Firestore, reviews, and Netlify backend. Do not use it as the current
> source of truth. Read `AGENTS.md` and `docs/` instead.

## 1. What is Entertainment Now?

**Entertainment Now** is a Netflix/Disney+-style **discovery front-end** for movies and TV shows. It does **not host or stream content itself** — it is a rich, media-first browsing experience built on top of TMDB's public catalog.

Users can:

- Browse trending, top-rated, popular, upcoming, and animation titles.
- Open a title's detail page to see overview, rating, cast, crew, trailers, and recommendations.
- Explore the catalog with genre filters and sorting, backed by infinite scroll.
- Search across movies, TV shows, and people.
- See the author's social/contact links.
- (Attempt to) sign up / log in with Firebase and maintain a personal list — **this part is unfinished** (see §6).

It is best understood as a **portfolio / learning project**: a faithful recreation of a "streaming catalog" UI, demonstrating React component architecture, TMDB API integration, Redux state, routing, SCSS theming, lazy loading, skeleton states, and a first pass at Firebase Authentication.

---

## 2. Technology Stack

| Layer | Technology | Version | Role |
|---|---|---|---|
| UI framework | **React** | 18.2 | Component-based SPA |
| Build tool | **Vite** | 4.5 | Dev server + production bundling |
| Routing | **react-router-dom** | 6.6 | Client-side routing (`/`, `/explore/:type`, `/search/:q`, `/:mediaType/:id`, auth) |
| Global state | **Redux Toolkit** (`@reduxjs/toolkit` + `react-redux`) | 1.9 / 8.0 | Stores TMDB image base URLs and the genre dictionary |
| Styling | **Sass / SCSS** | 1.57 | Per-component styles, media-query mixins, CSS variables, skeleton shimmer |
| HTTP | **Axios** | 1.6 | TMDB API calls |
| Auth | **Firebase Auth** | 9.23 | Email/password sign-up & sign-in |
| Media | **react-player** | 2.11 | YouTube trailer playback |
| UI extras | react-icons, react-circular-progressbar, react-infinite-scroll-component, react-lazy-load-image-component, react-loader-spinner, react-spinners, react-select, typewriter-effect, dayjs | — | Icons, rating rings, infinite scroll, lazy images, loaders, dropdowns, typing animation, date formatting |

**Architecture at a glance**

```
index.html
  └─ src/main.jsx            (mount React, attach Redux Provider)
       └─ App.jsx            (BrowserRouter + Routes + bootstrap config/genres)
            ├─ Home          → Header, HeroBanner, Trending, TopRated, OnTheAir(Animation), Popular, Upcoming, Footer
            ├─ Details       → DetailsBanner, Cast, VideoSection, Similar, Recommendation, Trailer popup
            ├─ Explore       → filters (genre/sort) + InfiniteScroll + MovieCard
            ├─ SearchResult  → InfiniteScroll + MovieCard
            ├─ Contact       → social links
            ├─ Login / SignUp→ Firebase Auth
            ├─ MyList        → (placeholder / incomplete)
            └─ PageNotFound  → 404
```

---

## 3. How It Works

### 3.1 Application bootstrap (`src/App.jsx`)

On first mount, `App` runs two global bootstrap tasks:

1. **API configuration** — `GET /configuration` returns TMDB's image base URL. The app builds `{ backdrop, poster, profile }` URLs (all at `"original"` size) and dispatches `getApiConfiguration` into Redux.
2. **Genre dictionary** — it fires `GET /genre/tv/list` and `GET /genre/movie/list` in parallel with `Promise.all`, merges the results into a single ID→genre object keyed by genre id, and dispatches `getGenres`.

Because genre IDs overlap across movies and TV, one merged map is enough to render human-readable genre chips anywhere via the `<Genres>` component.

It also shows a **forced 3-second `HashLoader` splash** (`setTimeout(..., 3000)`) before rendering the router. This is a hard-coded artificial delay, not tied to data readiness.

### 3.2 Data fetching (`src/utils/api.js` + `src/hooks/useFetch.jsx`)

- `fetchDataFromApi(url, params)` wraps Axios against `https://api.themoviedb.org/3`, injecting a Bearer token from `import.meta.env.VITE_APP_TMDB_TOKEN`. It `try/catch`es and **returns the error object on failure** (instead of throwing), which callers rarely handle.
- `useFetch(url)` is a small custom hook returning `{ data, loading, error }`, re-running whenever `url` changes. Used by carousels, details, and explore genre lists.
- Infinite-scroll pages (`SearchResult`, `Explore`) manage `pageNum` manually and append results to state.

### 3.3 State management (`src/store/`)

Minimal Redux usage — a single `home` slice with two pieces of state:

- `url` → TMDB image base URL parts.
- `genres` → merged genre map.

Everything else (lists, pagination, auth, filters) is **local component state**. Auth state is handled ad-hoc inside components via Firebase's `onAuthStateChanged`.

### 3.4 Routing map

| Route | Page | Notes |
|---|---|---|
| `/` | Home | Carousel hub |
| `/:mediaType/:id` | Details | `mediaType` = `movie` \| `tv` |
| `/search/:query` | SearchResult | Multi-search + infinite scroll |
| `/explore/:mediaType` | Explore | Genre filter + sort |
| `/contact` | Contact | Social links |
| `/mylist` | MyList | Incomplete |
| `/login`, `/signup` | Auth | Firebase email/password |
| `*` | PageNotFound | 404 |

### 3.5 TMDB endpoints consumed

| Endpoint | Used by |
|---|---|
| `/configuration` | App bootstrap (image base URLs) |
| `/genre/{movie,tv}/list` | App bootstrap + Explore |
| `/tv/top_rated` | Hero banner random backdrop |
| `/trending/all/{day,week}` | Trending carousel |
| `/{movie,tv}/popular` | Popular carousel |
| `/{movie,tv}/top_rated` | Top Rated carousel |
| `/discover/{movie,tv}?with_genres=16` | "Animation" carousel |
| `/{movie,tv}/upcoming` | Upcoming carousel (⚠️ TV invalid) |
| `/{mediaType}/{id}` | Details banner metadata |
| `/{mediaType}/{id}/credits` | Cast + crew |
| `/{mediaType}/{id}/videos` | Trailers |
| `/{mediaType}/{id}/similar` | Similar carousel |
| `/{mediaType}/{id}/recommendations` | Recommendations carousel |
| `/search/multi?query=...&page=...` | Search results |
| `/discover/{mediaType}` + `sort_by`, `with_genres` | Explore filtering |

### 3.6 Theming & design system

- Dark cinematic base: `--black: #04152d`, `--black3: #020c1b`.
- Accent gradient: **cyan → magenta** (`#15d5eb → #ff00bf`) used on the wordmark and titles.
- Accent colors: pink `#da2f68`, orange `#f89e00`.
- **Skeleton shimmer** loaders (`.skeleton`) for carousels, cast, details.
- Responsive breakpoints centralized as SCSS mixins (`tiny`, `xsd`, `sm`, `md`, `lg`, `xl`, `xxl`, `tv_`) in `src/mixin.scss`.
- Header auto-hides on scroll-down / reappears on scroll-up with a backdrop blur.
- Extras: typewriter hero text, circular progress rating rings, hover zoom on posters, lazy-loaded images with blur effect.

---

## 4. Features Supported (Implemented)

### 4.1 Home page (`pages/home`)
- **Hero banner** with a random top-rated TV backdrop, typewriter greeting, and a search box (Enter key or button navigates to `/search/:query`).
- **Trending** carousel — toggle **Day / Week**.
- **Top Rated** carousel — toggle **Movies / Shows**.
- **Animation** carousel — genre-filtered (TMDB genre 16), toggle Movies/Shows.
- **Popular** carousel — toggle Movies/Shows.
- **Upcoming** carousel — Movies (TV toggle is broken, see §7).
- Each carousel supports **left/right arrow paging**, shows poster, rating ring, up to 3 genre chips, title, and release/air date. Loading state renders skeleton cards.

### 4.2 Details page (`pages/details`)
- **Full-bleed backdrop**, poster, title + year, tagline, rating ring, genres.
- **Watch Trailer** button opening a YouTube popup (`react-player`).
- Metadata: status, release date, runtime (formatted `Xh Ym`), director, writer, creator (TV), production companies.
- **Cast** list (profile, name, character) with avatar fallback.
- **Official Videos** grid with YouTube thumbnails → popup player.
- **Similar** and **Recommendations** carousels (hidden if ≤1 result).
- Skeleton states while loading.

### 4.3 Explore (`pages/explore/:mediaType`)
- Grid of discover results for movies or TV.
- **Multi-select genre filter** (`react-select`).
- **Sort by**: popularity, rating, release date (asc/desc), title A–Z.
- **Infinite scroll** pagination.

### 4.4 Search (`pages/search/:query`)
- TMDB **multi-search** (movies + TV; persons filtered out).
- **Infinite scroll** using `react-infinite-scroll-component`.
- Result-count heading and empty state.

### 4.5 Authentication (`pages/myList/Login.jsx`, `SignUp.jsx`)
- Firebase **email/password** sign-up and sign-in.
- Redirects authenticated users toward `/mylist`.
- Sign-out button.

### 4.6 Supporting UX
- Responsive header with hamburger mobile menu, slide-in search bar.
- Contact page with GitHub / LinkedIn / Discord links (Twitter icon present, not linked).
- Lazy image loading (blur-up) and skeleton placeholders.
- 404 page.
- Global dark theme + custom scrollbar hidden.

---

## 5. Feature Matrix

| Feature | Status | Notes |
|---|---|---|
| Browse trending / popular / top-rated / animation | ✅ | Carousels with day/week & movie/tv toggles |
| Upcoming titles | ⚠️ | Movies only; TV toggle hits a non-existent endpoint |
| Search (movies + TV) | ✅ | Person results filtered out |
| Title details (cast, crew, trailers, recommendations) | ✅ | Rich, nicely laid out |
| Explore + genre/sort filters | ✅ | Multi-genre, sortable, infinite scroll |
| Responsive / mobile UI | ✅ | Hamburger menu, responsive mixins |
| Email/password auth | ✅ (basic) | No validation, reset, verification, or social login |
| **My List (add/remove/share top 10)** | ❌ | **Not implemented** — placeholder page only |
| Persistence of user lists | ❌ | No Firestore/DB integration for lists |
| Person / actor pages | ❌ | People are filtered out of search |
| "Where to watch" providers | ❌ | TMDB exposes this; not used |
| Pagination controls | ⚠️ | Infinite scroll only; no explicit pager |
| Internationalization / region | ❌ | Hard-coded English, no region/locale |
| Tests / CI / monitoring | ❌ | None |
| SEO / SSR | ❌ | Pure CSR SPA |

---

## 6. What's Currently Lacking

### 6.1 The headline gap: **My List is unfinished**
The README literally states: *"Yet to Complete Mylist section — where you can add and remove movies/shows to your list and share your top 10 or so movies/shows."*

Current reality:
- `MyList.jsx` renders only a placeholder heading and buttons.
- There is **no UI to add/remove titles**, no data model, and **no persistence**.
- Header's "MyList" menu item **always navigates to `/signup`** (`Header.jsx:81`), regardless of auth state.
- Auth success redirects to `/mylist`, which then bounces unauthenticated users home.

### 6.2 Broken / incorrect behavior
- **`/tv/upcoming` does not exist** on TMDB — toggling Upcoming to "Shows" fails (`Upcoming.jsx:12`).
- **TV metadata gaps** — Details uses only `release_date`/`runtime`, so TV shows show no release date or duration (`first_air_date`, `episode_run_time` ignored).
- **TV dates in cards** — `MovieCard` uses `dayjs(data.release_date)` only, so TV search results display `Invalid Date` (`MovieCard.jsx:38`).
- **MyList auth bug** — the working copy imports `onAuthStateChangedg` (typo) while calling `onAuthStateChanged`; also the listener is registered *inside the render body* (re-registered every render / leak).
- **Side effects in render** — `Login.jsx` and `SignUp.jsx` call `onAuthStateChanged` during render instead of `useEffect`, registering duplicate listeners and risking navigation loops.
- **Potential crashes** — `Carousel` calls `item.vote_average.toFixed()` and `item.genre_ids.slice()` unguarded; `trending/all` can include people/items missing these fields. `DetailsBanner` calls `data.vote_average.toFixed(2)` unguarded.
- **Search empty state** says "Page not found" instead of "No results".
- **`OnTheAir.jsx`** is misnamed — it actually implements the *Animation* genre carousel; there is no true "On The Air / Airing Today" section.

### 6.3 Code quality / hygiene
- Dead / leftover files: `pages/signUp/SignUp.jsx` (older duplicate), `components/backgroundImage` (empty stub), `src/App.css` (Vite template leftover), root `loading.scss` (unused).
- Unused imports/states throughout (`CSSProperties`, unused `useState`, unused vars in `OnTheAir`).
- `useFetch` sets `loading` to the string `"loading..."` then `false` (type inconsistency).
- No centralized error UI; `fetchDataFromApi` swallows errors and returns them, and errors are `console.log`-ed only.
- Duplicated `Header`/`Footer` rendered per page instead of a shared layout.
- No error boundaries, no 404 handling for failed API calls.
- No environment template (`.env.example`) and no setup docs.

### 6.4 Performance
- Images requested at **`original`** size for posters/backdrops/profiles — massively oversized. TMDB supports `w200/w342/w500/w780/w1280` sizes.
- **Artificial 3-second splash** on every full load.
- No **code-splitting / route-level lazy loading**; the whole app ships in one bundle.
- No API response **caching or request de-duplication**; `useFetch` refetches on each mount and tab switch.
- Carousels render every item (no virtualization), and infinite scroll keeps growing the DOM.

### 6.5 Accessibility & UX
- All `alt` attributes are empty strings; clickable `<div>`s (`MovieCard`, carousel items, play buttons) are **not keyboard-focusable** and lack ARIA roles.
- Custom scrollbar is hidden globally (`.::-webkit-scrollbar { display: none }`), hurting discoverability.
- Color contrast and focus states not audited.
- No loading indicators tied to actual data (only the artificial timer + skeletons).

### 6.6 Security
- **TMDB Bearer token was committed to git history.** `.env` appears in the initial commit and was later deleted (`df8b351 Delete .env`), but the token remains retrievable from history and is still present in the local `.env`. Treat it as **leaked and rotate it**.
- `firebaseConfig.js` (API key, app id) exists in history. Firebase web keys are *not secret by design*, but they must be **restricted + backed by Security Rules and App Check**.
- The TMDB token is shipped to the browser (any client-side API key is), so a backend proxy is required if you want to protect rate limits/quota.
- Auth has **no password policy, no email verification, no reset flow, no rate-limit hardening**, and errors are swallowed silently.
- No Firebase security rules for any user data (because no user data is stored yet).

### 6.7 Tooling & operations
- **No tests** (unit, integration, or E2E).
- **No CI/CD pipeline**, linting gate, or Dependabot.
- Dependencies are from 2023 (React 18, Vite 4, Firebase 9) and now outdated.
- No monitoring, analytics wiring beyond Firebase Analytics init, or error tracking.

---

## 7. Scope for Improvement / Roadmap

### 7.1 Finish the flagship feature — My List
This is the single highest-value addition and closes the README's open promise.

- Add an **"+ Add to List" / "− Remove"** control on `MovieCard` and `DetailsBanner`.
- Persist per-user lists in **Firestore** (`users/{uid}/list/{tmdbId}`) or via **TMDB account watchlist/favorites** endpoints (requires a TMDB session).
- Build a real **My List** page: grid of saved titles, remove, empty state, and a **"share my top 10"** public view (slugged read-only list, e.g. `/u/:handle/top10`).
- Support both **Watchlist** and **Favorites**, plus optional **ratings**.
- Add a **protected route** wrapper so `/mylist` requires auth (and redirects back after login).
- Fix the Header link to route to `/mylist` and let the page gate auth.

### 7.2 Fix correctness bugs
- Replace Upcoming TV toggle with a valid endpoint (e.g., `tv/on_the_air` or `tv/airing_today`).
- Normalize TV fields (`first_air_date`, `episode_run_time`, number of seasons/episodes).
- Guard all `.toFixed()` / `.slice()` / nested accesses.
- Move all `onAuthStateChanged` calls into `useEffect`; fix the `MyList` import typo.
- Rename/mislabel the `OnTheAir` component and add a genuine "Airing Today" rail.

### 7.3 Product features to add
- **"Where to watch"** — TMDB `watch/providers` + `watch_region`; show streaming/rent/buy availability.
- **Person pages** — actor/director biography and filmography (stop discarding people).
- **TV season/episode browser** with episode details.
- **Advanced filters** — year, rating range, runtime, language, origin country, providers.
- **Richer search** — debounced typeahead, recent searches, filter by type.
- **Collections/franchises** (TMDB collections), “because you liked X”.
- **Watch/history** tracking, ratings & reviews, custom user lists beyond a top-10.
- **Trailer autoplay/mute**, image galleries.

### 7.4 Engineering modernization (2026 lens)
- **Move to TypeScript** for safer API/domain models.
- Replace bespoke fetching with **TanStack Query (React Query)** or SWR for caching, retries, background refetch, and de-duplication; keep Redux Toolkit (or swap to Zustand) only for genuinely global UI state.
- **React 19 + latest Vite**, upgrade dependencies, add **Dependabot**.
- Add **route-level code splitting** (`React.lazy` + `Suspense`) and **image `srcset`** with correct TMDB sizes (`w342`/`w780`).
- Introduce a **shared `Layout`** with Header/Footer and remove duplicated/dead files.
- Structure into `features/` modules; add path aliases; centralize config.
- If **SEO / link previews** matter, migrate to **Next.js (App Router)** or Remix for SSR/SSG — a discovery site benefits a lot from server rendering and per-title meta tags.

### 7.5 Security hardening
- **Rotate the TMDB token now** (it's in git history) and purge it from history (`git filter-repo` / BFG) or assume it's burned.
- Proxy TMDB calls through a **serverless function** (Netlify Functions / Vercel Edge) to keep the token server-side and enforce rate limits/caching.
- Restrict the **Firebase API key** to your app origins and Firebase APIs; enable **Firebase App Check**; write **Firestore Security Rules** (`request.auth.uid == userId`).
- Add **password strength validation, email verification, password reset, and social providers (Google/GitHub)**; enable email-enumeration protection and tighten sign-in quota.
- Add a `.env.example`, never commit secrets, and add a secret-scanning pre-commit hook.

### 7.6 Quality, testing, and operations
- Add **Vitest + React Testing Library** unit tests and **Playwright** E2E for critical flows (search, details, auth, My List).
- Set up **GitHub Actions**: lint + typecheck + test + build on PRs; deploy previews.
- Add **error boundaries**, a global error/toast system, and **Sentry**-style error tracking.
- Add **ESLint/Prettier** enforcement (config already present — wire it into CI) and remove `--max-warnings 0` friction by fixing warnings.

### 7.7 Accessibility & UX polish
- Semantic buttons/links for clickable cards, keyboard support, focus-visible styles, ARIA labels, meaningful `alt` text.
- Announce loading/empty states, add reduced-motion support, and un-hide the scrollbar (or style it subtly).
- Remove the artificial 3s loader; show real skeleton/placeholder states instead.

### 7.8 Nice-to-have differentiators
- **PWA** installability + offline caching of the shell.
- **Dark/light theme toggle**.
- **Region & language selector** (TMDB supports many locales).
- **Personalized home rails** based on viewed/liked titles.
- **Shareable lists / social features** (the original top-10 vision).

---

## 8. Suggested Prioritized Backlog

| Priority | Item | Impact |
|---|---|---|
| 🔴 P0 | Rotate leaked TMDB token; proxy API via serverless | Security |
| 🔴 P0 | Fix MyList (import typo, auth-in-render, header route) | Correctness |
| 🟠 P1 | Implement My List: add/remove, Firestore persistence, share top-10 | Flagship feature |
| 🟠 P1 | Fix `/tv/upcoming` and TV field handling | Correctness |
| 🟠 P1 | Proper image sizes + `srcset`, remove 3s splash | Performance |
| 🟡 P2 | Protected routes, password reset/verification, social login | Auth UX |
| 🟡 P2 | "Where to watch" + person pages | Product depth |
| 🟡 P2 | TypeScript + React Query + route lazy-loading | Maintainability/perf |
| 🟢 P3 | Tests, CI/CD, error tracking, a11y pass | Quality/ops |
| 🟢 P3 | SSR migration (Next.js), i18n, PWA | Growth/reach |

---

## 9. Summary

**Entertainment Now** is a well-structured, good-looking **TMDB-powered movie/TV discovery SPA** from 2023. Its strengths are a clean component decomposition, a cohesive dark cinematic theme, reusable carousels with skeleton loading, a rich details page, and working search/explore with infinite scroll. It faithfully demonstrates the core patterns of a modern React catalog app.

Its main limitations are the **unfinished My List** (the stated original goal), a handful of TMDB integration bugs (TV upcoming/dates), unguarded data access, side-effect-in-render auth handling, oversized images with an artificial loader, and **no tests/CI**. Security needs attention first: the **TMDB token is in git history and must be rotated and proxied server-side**.

With the P0 fixes plus completing My List, the app becomes a genuinely complete product; modernizing to TypeScript + React Query, adding "where to watch" and person pages, and hardening security would bring it fully up to 2026 standards.

---

*Report generated from a source-level audit of the repository (commit `7aaabe4`, May 2024) and public TMDB/Firebase documentation.*
