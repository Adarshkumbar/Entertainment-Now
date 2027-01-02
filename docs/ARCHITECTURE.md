# Architecture

Entertainment Now is a React single-page app with Firebase Authentication,
Firestore, and Netlify Functions. The browser never talks to TMDB or AI
providers directly; it calls `/api/*` and the functions add server-side secrets.

## Runtime layers

```text
Browser
  React pages/components
  src/i18n/* (locale state + catalog lookup)
  Redux Toolkit (TMDB home state)
  AuthContext (Firebase auth + profile)
  src/services/* (Firestore domain layer)
  src/utils/api.ts (fetch /api/tmdb)
        |
        +--> Firebase Auth
        +--> Firestore
        +--> Netlify Functions
               TMDB proxy
               AI proxy
```

## Routes

Routes are declared in `src/App.tsx`.

| Path | Page | Notes |
| --- | --- | --- |
| `/` | `Home` | Trending rows and hero content. |
| `/movie/:id`, `/tv/:id` | `Details` | Explicit `movie` or `tv` routes; library/review actions. |
| `/search/:query` | `SearchResult` | TMDB search. |
| `/explore/:mediaType` | `Explore` | Movie or TV discovery. |
| `/reviews` | `Reviews` | Public Recent/Popular feed with votes and comments. |
| `/lists` | `Library` | Unified hub with Library, Tonight, Diary, My Lists, and Discover tabs (`?tab=`); signed-out visitors see Discover and personal tabs redirect to login. |
| `/lists/:listId` | `ListDetail` | Ordered items, notes, and owner reorder/remove. |
| `/u/:uid` | `PublicProfile` | Visibility-aware public profile with stats and Library, Diary, Reviews, and Lists tabs; owners get preview, edit, and privacy actions. |
| `/stats` | `Stats` | Protected stats overview (All/Movies/TV filters, actual TV episode hours, mark movies watched, private Year in Review) and embedded release calendar view. |
| `/contact` | `Contact` | Static contact page. |
| `/mylist` | Redirect | Protected legacy route; redirects to `/lists?tab=library`. |
| `/list/:shareId` | `SharedList` | Public share snapshot. |
| `/login` | `Login` | Email/password, Google, and GitHub sign in. |
| `/signup` | `SignUp` | Email/password, Google, and GitHub account creation. |
| `/loader` | `LoadingReact` | Loading demo route. |
| `*` | `PageNotFound` | 404 fallback. |

## Frontend structure

| Area | Location | Responsibility |
| --- | --- | --- |
| Pages | `src/pages/*` | Route-level composition and data subscriptions. |
| Components | `src/components/*` | Feature UI grouped by domain. |
| Profile | `src/components/profile/*` | Profile identity and per-section privacy modals. |
| Services | `src/services/*` | All Firestore reads/writes and domain rules. |
| Auth | `src/context/AuthContext.tsx` | Auth state, profile bootstrap, migrations. |
| Watch providers | `src/services/watchProviders.ts`, `src/context/WatchRegionContext.tsx`, `src/components/watchProviders/*` | TMDB provider data, region/my-services preferences, badges and filters. |
| TV progress | `src/services/tvProgress.ts`, `src/services/tvEpisodes.ts`, `src/components/tvProgress/*` | Per-user episode progress, TMDB TV/season loading, next-up/catch-up controls on TV details. |
| Release calendar | `src/services/releaseCalendar.ts`, `src/components/releaseCalendar/*` | Upcoming movie releases and TV episode air dates plus `.ics` export, embedded in Stats. |
| Tonight picker | `src/services/tonight.ts`, `src/components/tonight/*` | Deterministic "What should I watch tonight?" picker with mood/runtime/service/taste filters, reasons, and cached TMDB details. |
| Localization | `src/i18n/*` | Locale detection/persistence, typed catalogs, `t`/`tp` helpers, and TMDB language mapping. |
| Store | `src/store/*` | Home/explore TMDB state only. |
| Utilities | `src/utils/*` | API client, auth errors, Firebase config. |
| Types | `src/types/*` | Shared domain models (`domain.ts`), TMDB metadata types (`tmdb.ts`), and local declarations/augmentations for dependencies. |
| Styles | Co-located `style.scss` files | Feature styling and shared CSS variables. |

The frontend is written in TS/TSX. `tsconfig.json` checks `src` with
`strict: true`, the React JSX runtime, and no `allowJs`; `tsconfig.server.json`
checks `netlify/**/*.ts` and `vite.config.ts`. `npm run typecheck` runs both
configs, and ESLint lints TypeScript across `src`. Shared typing conventions live
in `.opencode/skills/typescript-migration/SKILL.md`.

Localization uses the dependency-free layer in `src/i18n`; docs and rules for
adding strings, locale selection, pluralization, and localized caches live in
`docs/LOCALIZATION.md`.

Keep components presentational where possible. A component may subscribe to a
service, but it must not construct Firestore queries itself. Services share
Firestore/document models in `src/types/domain.ts` and map snapshots with ids
through `src/services/firestoreUtils.ts`.

## Data flow

### TMDB content

`App.tsx` loads image configuration and genres through `src/utils/api.ts`. The
API client calls `/api/tmdb`; the Netlify function adds `TMDB_TOKEN` and forwards
to `https://api.themoviedb.org/3`.

Title pages use `src/services/videos.ts` to filter YouTube entries and rank
trailers before teasers, clips, and featurettes, preferring official videos and
then the UI language, English, and the title's original language. The banner
button and the ordered video list use the same selection.

### User profile

`AuthContext` listens to Firebase Auth and calls `ensureProfile` in
`src/services/users.ts`. It also runs the owner-scoped legacy list and review
vote-field migrations. Profile documents expose `displayName`, `bio`,
`photoURL`, `isPublic`, and a `visibility` map (`library`, `diary`, `reviews`,
`lists`; missing keys default visible) that `ensureProfile` backfills for legacy
profiles.

- `ProfileFormModal` edits identity fields; `PrivacySettingsModal` edits
  `isPublic` and section switches. Both are in the Library account menu, and
  owners also get Edit profile / Privacy actions on `/u/:uid`.
- `/u/:uid` renders only sections allowed by `visibility` for visitors; owners
  preview all tabs with Hidden badges and private/banner notice states.
- Firestore `canReadSection` requires `isPublic == true` plus the matching
  `visibility` flag for library and diary reads. Reviews and public lists stay
  publicly readable; their visibility flags only hide the profile tabs.

### Library and diary

- `src/services/library.ts` owns watch state: `watchlist`, `watching`, `watched`,
  `dropped`, rating, favorite, liked, note, and tags.
- `src/services/reviews.ts` owns diary entries, public reviews, review comments,
  and title-level media comments.
- Logging a watch writes a diary entry and, when review text exists, a public
  review in the same batch; existing diary entries can be edited from the
  Library hub Diary tab.
- `TitleActions` and `LibraryPanel` wire status, likes, private notes/tags, and
  Watching/Dropped tabs through `src/services/library.ts`. The Library tab's
  toolbar also owns the reusable/revocable top-10 watchlist share link.
- `refreshStats` recomputes denormalized counters on the profile after writes.
- Status and rating writes are explicit; `watchedAt`, `lastWatchedAt`, and
  `rewatchCount` are derived solely from diary entries to avoid double-counting.
- Diary create/edit/delete reconciles those fields on the library entry
  transactionally. Deleting a review or clearing its body first removes child
  `votes/*` and `comments/*` in chunks while the parent exists, using
  `isReviewOwner(reviewId)` in rules for the cascade.

### Tonight picker

- `/lists?tab=tonight` renders `TonightPicker` for signed-in users; signed-out
  tab clicks redirect to `/login`. It subscribes to the existing owner-scoped
  library via `subscribeLibrary` and writes nothing.
- `src/services/tonight.ts` is pure domain logic: eligibility excludes
  watched/dropped/logged/rewatched titles; candidates come from Watchlist or the
  whole Library; seeds prioritize favorites, likes, then 8+ ratings; mood mixes
  map to TMDB genre IDs; runtime uses movie runtime or average TV episode
  runtime; taste matching overlaps seed genres and excludes the candidate
  itself. Builders return deterministic scores, reason lists, and suggestions.
- `TonightPicker` reuses `filterTitlesByMyServices` for the optional "On my
  services" filter and `stats.ts`'s localized, 30-day TMDB detail cache
  (`readCachedTitleDetails` / `fetchTitleDetailsMap` with progress callbacks)
  for genres and runtimes. `TonightPickerView` is presentational and renders
  one primary pick plus up to four alternatives, loading states, retryable
  error banners, and watchlist/library/filter/services empty states.
- No new collections, backend endpoints, Firestore rules, or indexes. Node
  regression tests in `tests/tonight.test.mjs` cover eligibility, source
  selection, seeds, enrichment order, runtime/mood filters, taste matching,
  reason caps, and tie sorting (`npm run test:tonight`).

### TV episode progress and release calendar

- `src/services/tvProgress.ts` stores per-show progress in owner-only
  `users/{uid}/tvProgress/{mediaKey}` documents with a sparse
  `watchedEpisodes` map of `"S:E": true` and a denormalized `watchedCount`.
  Episode watch dates are intentionally not stored; catch-up marks aired
  episodes without inventing diary entries.
- `src/services/tvEpisodes.ts` caches TMDB TV details and season payloads and
  derives next-unwatched, latest-aired, and episode-label helpers.
  `TvProgressPanel` on TV details renders progress, next-up/catch-up, per-season
  loading/error states, and reset.
- `src/services/releaseCalendar.ts` builds upcoming movie-release and TV-episode
  events from the user's library, handling missing air dates and local dates; it
  also generates `.ics` files. `ReleaseCalendarPanel` is a view inside `/stats`
  (not a standalone route), with All/TV/Movies filters, date/TBA groups, and
  loading/empty/error states.
- Firestore access is protected by owner-only rules, a `mediaType` + `updatedAt`
  composite index, and emulator rules tests.

### Stats and Year in Review

- `src/services/stats.ts` subscribes to the owner's library, diary, and
  tv-progress collections and caches locale-scoped TMDB movie/TV details in
  `localStorage` for 30 days to derive genres and runtime. The cache helpers
  (`readCachedTitleDetails`, `fetchTitleDetailsMap` with progress callbacks)
  are shared with the Tonight picker.
- `/stats` is protected. It shows all-time and yearly counts, activity, ratings,
  genres, decades, a library snapshot, and a private Year in Review with a
  top-10 recap once the user has at least 10 dated diary logs.
- Stats can be filtered to All/Movies/TV. TV hours use tracked episode counts
  when available and otherwise estimate 10 episodes per TV diary log (all yearly
  TV hours are estimated). All-time overview also lists unwatched library movies
  and logs them through the standard `addWatchEntry` flow.
- The Stats header switches between the Overview and Release calendar views.

### Lists and shares

- `src/services/lists.ts` owns curated lists and ordered list items.
  `ListsPanel`, `ListDetail`, `ListFormModal`, and `AddToListModal` wire
  create/edit/delete, ranked ordering, and item notes. `ListsPanel` renders the
  My Lists and Discover tabs inside the Library hub; other entry points are the
  Header Library link and TitleActions.
- `src/services/myList.ts` publishes a deterministic `share_${uid}` public
  top-10 snapshot with `rank` fields and supports revoking it with `deleteShare`.
- Public list access is controlled by `lists/{listId}.isPublic`; shares are
  public snapshots capped at 10 items.

### Data import/export

- `src/services/exportData.ts` reads the owner's `library` and `diary` with
  one-shot queries and builds native CSVs plus movie-only Letterboxd-shaped
  `watchlist.csv`, `diary.csv`, `ratings.csv`, and `watched.csv` files. Pure CSV,
  date, and rating helpers live in `src/utils/csv.ts`.
- `src/services/importCsv.ts` parses and normalizes Letterboxd and native CSVs,
  merges repeated rows by `mediaKey`, detects conflicts, and builds additive or
  native replace preview plans; `src/services/importData.ts` resolves TMDB
  matches with bounded concurrency, supports manual ambiguous-match selections,
  and writes library, diary, and public review docs in idempotent batches.
  Replace-mode review updates merge only review content fields so vote counters
  and comments are preserved.
- `DataPortabilityModal` and `DataImportSection`
  (`src/components/dataPortability/`) are opened from the Library account menu.
  They handle export loading/empty/error states, manual downloads, import
  preview/counts/issues, date-fallback confirmation, ambiguous TMDB candidate
  pickers, native replace-mode confirmation, progress/cancel, and results. No
  new collections, rules, or indexes are involved.

### Where to watch

- `src/services/watchProviders.ts` fetches `/{mediaType}/{id}/watch/providers`
  and `/watch/providers/{movie|tv}` through `/api/tmdb`; `fetchCombinedProviderCatalog`
  dedupes the full movie + TV catalogs, and failed lookups throw so the UI can
  show an error and retry.
- `WatchRegionContext` persists the selected region and subscription provider
  IDs in `localStorage` (no Firestore writes) and clears them on sign-out or
  account switch.
- `WhereToWatch` renders provider badges on detail pages with region selection,
  "my services" highlights, external TMDB link, and empty/error/loading states.
- Explore filters `/discover/{mediaType}` with `with_watch_providers` and
  `watch_region`; the Library tab filters all library tabs client-side with
  bounded, session-cached provider lookups. Both use OR semantics (`|` for
  TMDB `with_watch_providers`, `.some()` locally) across flatrate, free, rent,
  and buy, and toggling services preserves genre/sort.

### Reviews feed

`src/pages/reviews/Reviews.tsx` reads `reviews` ordered by `createdAt` for Recent
and by `score` then `createdAt` for Popular. Votes live at
`reviews/{reviewId}/votes/{uid}`; `castVote` and `removeVote` transactionally
update the denormalized counters. `migrateReviewVoteFields` backfills missing
or inconsistent `score` from stored counters on sign-in. Because votes are
owner-only in rules, clients cannot enumerate other users' vote docs; instead,
`oldScore()` falls back to `upvoteCount - downvoteCount` so voting on legacy
nonzero-counter reviews preserves counters and keeps them visible in Popular.

## Backend structure

| Area | Location | Responsibility |
| --- | --- | --- |
| Functions | `netlify/functions/*` | HTTP endpoints. |
| Helpers | `netlify/lib/*` | Env, auth, JSON, AI, and TMDB helpers. |
| Config | `netlify.toml`, `vite.config.ts` | Routing, bundling, dev proxy. |

Endpoints:

- `GET /api/tmdb?endpoint=/movie/550&...` - TMDB proxy with exact path-pattern
  and bounded query-key allow-lists (including TV details and season endpoints);
  errors are not cached.
- `POST /api/chat` - authenticated AI chat/streaming endpoint; caller system
  prompts are ignored and `MOCK_AUTH` is local-dev only.
- `POST /api/recommend` - optional AI recommendations; deterministic mock mode
  when `OPENAI_API_KEY` is unset.

## Security boundaries

- Firebase web config is public by design and lives in `VITE_FIREBASE_*`.
- `TMDB_TOKEN`, `OPENAI_API_KEY`, and other secrets are server-only.
- Firestore rules enforce ownership and public/private visibility.
- A public profile unlocks read-only access to that user's library and diary
  only when the matching `visibility` section is enabled, plus public reviews
  and public lists via `/u/:uid`; private notes, tags, and emails are never
  shown. Reviews and individually public lists remain readable outside the
  profile even when their profile tab is hidden.
- Reviews, comments, media comments, and shares are publicly readable; a
  review author can delete its child votes/comments for cascade cleanup.
- Profile `stats`, library/diary media identity, and diary `watchedOn`
  timestamps are validated on writes; clients cannot forge stats or media IDs.
- Lists are readable when public or owned.
- Clients cannot write `media/{mediaKey}` aggregate documents.

## Deployment

The frontend and functions deploy to Netlify. Firestore rules and indexes deploy
separately with the Firebase CLI. See `docs/DEPLOYMENT.md`.
