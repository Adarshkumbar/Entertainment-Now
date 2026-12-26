# Architecture

Entertainment Now is a React single-page app with Firebase Authentication,
Firestore, and Netlify Functions. The browser never talks to TMDB or AI
providers directly; it calls `/api/*` and the functions add server-side secrets.

## Runtime layers

```text
Browser
  React pages/components
  Redux Toolkit (TMDB home state)
  AuthContext (Firebase auth + profile)
  src/services/* (Firestore domain layer)
  src/utils/api.js (fetch /api/tmdb)
        |
        +--> Firebase Auth
        +--> Firestore
        +--> Netlify Functions
               TMDB proxy
               AI proxy
```

## Routes

Routes are declared in `src/App.jsx`.

| Path | Page | Notes |
| --- | --- | --- |
| `/` | `Home` | Trending rows and hero content. |
| `/:mediaType/:id` | `Details` | `movie` or `tv`; library/review actions. |
| `/search/:query` | `SearchResult` | TMDB search. |
| `/explore/:mediaType` | `Explore` | Movie or TV discovery. |
| `/reviews` | `Reviews` | Public Recent/Popular feed with votes and comments. |
| `/lists` | `Lists` | My lists and public Discover lists; create/edit/delete. |
| `/lists/:listId` | `ListDetail` | Ordered items, notes, and owner reorder/remove. |
| `/u/:uid` | `PublicProfile` | Public profile viewer with stats, Library, Diary, Reviews, and Lists tabs. |
| `/contact` | `Contact` | Static contact page. |
| `/mylist` | `MyList` | Protected: library/diary tabs, profile identity editor, `isPublic` toggle, share link. |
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
| Services | `src/services/*` | All Firestore reads/writes and domain rules. |
| Auth | `src/context/AuthContext.jsx` | Auth state, profile bootstrap, migrations. |
| Watch providers | `src/services/watchProviders.js`, `src/context/WatchRegionContext.jsx`, `src/components/watchProviders/*` | TMDB provider data, region/my-services preferences, badges and filters. |
| Store | `src/store/*` | Home/explore TMDB state only. |
| Utilities | `src/utils/*` | API client, auth errors, Firebase config. |
| Styles | Co-located `style.scss` files | Feature styling and shared CSS variables. |

Keep components presentational where possible. A component may subscribe to a
service, but it must not construct Firestore queries itself.

## Data flow

### TMDB content

`App.jsx` loads image configuration and genres through `src/utils/api.js`. The
API client calls `/api/tmdb`; the Netlify function adds `TMDB_TOKEN` and forwards
to `https://api.themoviedb.org/3`.

### User profile

`AuthContext` listens to Firebase Auth and calls `ensureProfile` in
`src/services/users.js`. It also runs the owner-scoped legacy list and review
vote-field migrations. Profile documents expose `displayName`, `bio`,
`photoURL`, and `isPublic`, which gates public reads of library and diary data;
`ProfileFormModal` edits identity fields and `/u/:uid` renders the public view.

### Library and diary

- `src/services/library.js` owns watch state: `watchlist`, `watching`, `watched`,
  `dropped`, rating, favorite, liked, note, and tags.
- `src/services/reviews.js` owns diary entries, public reviews, review comments,
  and title-level media comments.
- Logging a watch writes a diary entry and, when review text exists, a public
  review in the same batch; existing diary entries can be edited from My List.
- `TitleActions` and `MyList` wire status, likes, private notes/tags, and
  Watching/Dropped tabs through `src/services/library.js`.
- `refreshStats` recomputes denormalized counters on the profile after writes.
- Diary create/edit/delete reconciles `watchedAt`, `lastWatchedAt`, and
  `rewatchCount` on the library entry transactionally; known gaps G5 and G6 in
  `docs/BACKLOG.md` cover rating/status double-counting and orphaned review
  subcollections.

### Lists and shares

- `src/services/lists.js` owns curated lists and ordered list items. `Lists`,
  `ListDetail`, `ListFormModal`, and `AddToListModal` wire create/edit/delete,
  ranked ordering, item notes, and entry points in Header, My List, and
  TitleActions.
- `src/services/myList.js` creates the public top-10 share snapshot.
- Public list access is controlled by `lists/{listId}.isPublic`; shares are
  public snapshots capped at 10 items.

### Where to watch

- `src/services/watchProviders.js` fetches `/{mediaType}/{id}/watch/providers`
  and `/watch/providers/{mediaType}` through `/api/tmdb`; the proxy allows the
  `watch` root alongside `movie`/`tv`.
- `WatchRegionContext` persists the selected region and subscription provider
  IDs in `localStorage` (no Firestore writes), so choices survive reloads.
- `WhereToWatch` renders provider badges on detail pages with region selection,
  "my services" highlights, external TMDB link, and empty/error/loading states.
- Explore filters `/discover/{mediaType}` with `with_watch_providers` and
  `watch_region`; My List filters the watchlist client-side with bounded,
  session-cached provider lookups. Both use OR semantics (`|` for TMDB
  `with_watch_providers`, `.some()` locally) across flatrate, free, rent, and
  buy, and toggling services preserves genre/sort.

### Reviews feed

`src/pages/reviews/Reviews.jsx` reads `reviews` ordered by `createdAt` for Recent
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

- `GET /api/tmdb?endpoint=/movie/550&...` - allow-listed TMDB proxy.
- `POST /api/chat` - authenticated AI chat/streaming endpoint.
- `POST /api/recommend` - optional AI recommendations; deterministic mock mode
  when `OPENAI_API_KEY` is unset.

## Security boundaries

- Firebase web config is public by design and lives in `VITE_FIREBASE_*`.
- `TMDB_TOKEN`, `OPENAI_API_KEY`, and other secrets are server-only.
- Firestore rules enforce ownership and public/private visibility.
- A public profile unlocks read-only access to that user's library, diary,
  public reviews, and public lists via `/u/:uid`; private notes, tags, and
  emails are never shown.
- Reviews, comments, media comments, and shares are publicly readable.
- Lists are readable when public or owned.
- Clients cannot write `media/{mediaKey}` aggregate documents.

## Deployment

The frontend and functions deploy to Netlify. Firestore rules and indexes deploy
separately with the Firebase CLI. See `docs/DEPLOYMENT.md`.
