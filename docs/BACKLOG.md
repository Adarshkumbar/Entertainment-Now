# Backlog

Use `/next-task` to pick the top unchecked item. Read the relevant docs and load
the named skill before planning. Do not start a task without acceptance criteria.

Before starting, inspect the code to confirm the task is still needed. If it is
already implemented, mark it `[x]`, move it to Done, and remove any obsolete
task/spec markdown instead of reimplementing it.

## Status

- `[ ]` not started
- `[~]` in progress
- `[x]` done

## Research notes (December 2026)

Compared with Letterboxd, Trakt, Simkl, Serializd, JustWatch, Limelight, and
Reelgood:

- Table stakes we already have: dated diary, half-point ratings, public reviews
  with votes/comments, watchlist, where-to-watch by region/my services, plus the
  core library controls shipped in PR #7 (status, likes, notes/tags, diary edit).
- 2026 market signals: TV Time shut down on July 15, 2026; Trakt made new API
  apps VIP-only and blocked Simkl's API import; Trakt doubled VIP pricing and
  capped free watchlists/lists/connected apps. **CSV/ZIP import + export is now
  table stakes**, not a nice-to-have (bump #10 to High).
- Competitor baseline: episode check-offs, next-episode state, air-date calendar
  and alerts (Trakt, Simkl, Serializd, Moviebase, Limelight); public profiles,
  follows/friends activity, curated and smart lists (Letterboxd, Trakt, Simkl);
  all-time stats, heatmaps, streaks, and year/month in review (Simkl free,
  Letterboxd Pro, Trakt VIP); JustWatch-style service arrival alerts.
- 2026 competitor direction: Trakt's "Why this?", Mixtape, Smart Lists templates,
  granular sharing controls, follow suggestions, and opt-in AI/MCP; Letterboxd's
  Year in Review (≥10 dated logs) and streaming filters.
- Sources: https://roadmap.trakt.tv/roadmap,
  https://roadmap.trakt.tv/changelog/rocket-trakt-product-update-november-2026,
  https://letterboxd.com/journal/2026-year-in-review-faq/,
  https://letterboxd.com/pro/,
  https://www.omniphile.app/blog/simkl-vs-trakt,
  https://trackpile.io/compare/trakt-alternatives,
  https://www.thelimelight.app/best-movie-tracker-apps,
  https://getrefract.app/best-cross-media-tracker,
  https://www.resetera.com/threads/following-the-tv-time-shutdown-letterboxd-confirms-they-are-still-working-on-adding-tv-shows-to-their-platform.1567171/.

## Existing-feature gaps (fix before new features)

Cross-checked the shipped features against the code. These data/UI
inconsistencies were fixed first; G1-G16 are fixed.

### G1. Where-to-watch filter semantics disagree (High) - Done

- Evidence: `src/pages/explore/Explore.jsx:41-50` sent
  `with_watch_providers: myProviders.join(",")` (TMDB AND, so selecting >1
  service yielded almost no results), while `src/services/watchProviders.js:134-141,204-206`
  matched with `.some()` (OR). `Explore.jsx:105-112` also cleared genre/sort
  when service params changed.
- Fix applied: `Explore.jsx` now joins provider IDs with `|` (TMDB OR), splits
  the reset effect by `mediaType` so genre/sort survive provider toggles, and
  `matchesMyProviders` matches flatrate, free, rent, and buy (aligning with
  Explore's default all-monetization query). Verified against the live `/api/tmdb`
  proxy: `8,9` = 207 results vs `8|9` = 20001 (TMDB cap). Shipped in PR #8.

### G2. Diary delete/edit desyncs library and stats (High) - Done

- Evidence: `src/services/reviews.js:202-214,257-267,273-289` never reconciles
  `users/{uid}/library/{mediaKey}` when a diary entry is deleted or its date,
  rewatch flag, or rating changes; `src/services/users.js:113-130` keeps counting
  stale watched/rated state.
- Fix applied: `addWatchEntry`, `updateWatchEntry`, and `deleteWatchEntry` now
  derive `watchedAt`, `lastWatchedAt`, and `rewatchCount` from the title's diary
  entries (single-field `mediaKey` query, sorted in memory), clear
  `status: "watched"` when the last log is deleted, use a transaction for
  edits/deletes, and call `refreshStats`. Added an emulator test for the owner's
  `mediaKey` diary query.

### G3. Legacy review vote migration drops votes and hides reviews (High) - Done

- Evidence: `src/services/reviews.js:467-507` derives `score` from legacy fields
  only, ignoring `reviews/{id}/votes/*`; `firestore.rules:128-132,230-239`
  rejects migration of a legacy doc with nonzero counters but no `score`;
  `src/services/reviews.js:356-370` orders Popular by `score`, so unmigrated
  reviews (other users / signed-out visits) vanish.
- Fix applied: `oldScore()` falls back to `upvoteCount - downvoteCount` when
  `score` is missing so votes on legacy nonzero-counter reviews preserve
  counters; the author-only legacy backfill path allows nonzero counters with an
  unchanged count and a derived `score`; `migrateReviewVoteFields` repairs
  missing or inconsistent `score` from stored counters. Votes remain owner-only,
  so clients cannot enumerate other users' vote docs. Added emulator coverage
  for nonzero legacy counter backfill and non-author voting on legacy reviews.

### G4. `isPublic` toggle exposes data with no profile viewer or identity (High) - Done

- Evidence: `src/pages/myList/MyList.jsx:431-438,448` only toggles `isPublic` and
  shows email; `src/services/users.js:89-100` supports `displayName`, `bio`,
  `photoURL` but no UI calls them; `refreshStats` is never rendered;
  `src/App.jsx:73-93` has no `/u/:uid` route.
- Fix applied: added `ProfileFormModal` (display name, bio, avatar URL) and
  `/u/:uid` public profile viewer with stats and Library, Diary, Reviews, and
  Lists tabs; private notes/tags are never rendered publicly. Entry points in
  My List (`Edit profile`, `View public profile`, display name) and ReviewCard
  author links. Granular per-section privacy remains in feature #2.

### G5. Rating and status changes create inconsistent watch history (Medium) - Done

- Evidence: `src/services/library.js:185-189,211-216` auto-marks `watched` with
  `watchedAt` on rating and increments `rewatchCount` on repeated
  `setStatus("watched")`, duplicating `src/services/reviews.js:156-158` without a
  diary entry.
- Fix applied: `setStatus` only changes `status`/`updatedAt` and `setRating`
  only changes `rating`/`ratedAt`/`updatedAt`; watch history (`watchedAt`,
  `lastWatchedAt`, `rewatchCount`) is derived solely from diary entries by
  `src/services/reviews.js`, eliminating phantom watches and rewatch
  double-counting.

### G6. Deletes leave orphans and destructive actions lack confirmation (Medium) - Done

- Evidence: `src/services/reviews.js:253-255,273-289` deletes the review doc but
  leaves `reviews/{id}/comments/*` and `votes/*` readable per
  `firestore.rules:255-256`; `src/pages/myList/MyList.jsx:371-386` deletes the
  whole library doc from the Rated tab with no confirmation; `status: null` docs
  with only notes/tags appear in no tab.
- Fix applied: `deleteReviewChildren`/`deleteReviewWithChildren` clean up
  `votes/*` and `comments/*` in chunks of 450 before deleting the review;
  `firestore.rules` adds `isReviewOwner(reviewId)` so the author can delete
  child docs while the parent exists; emulator tests cover author cascade
  deletion. My List adds an "All" tab for `status: null` entries and confirms
  full library/diary deletions and share revocation.

### G7. Provider catalog and lookup errors mislead users (Medium) - Done

- Evidence: `src/services/watchProviders.js:155-174,191-207` swallows proxy
  errors (reported as "not available") and truncates the catalog to 60 movie
  providers; `src/components/watchProviders/MyServicesPicker.jsx:23` never loads
  TV providers; `src/pages/myList/MyList.jsx:323-343` applies the active service
  filter only to the Watchlist tab.
- Fix applied: `fetchWatchProviders` throws and evicts failed cache entries;
  `fetchProviderCatalog` no longer truncates; `fetchCombinedProviderCatalog`
  dedupes full movie + TV catalogs with a Retry control; the "my services"
  filter works on all library tabs and shows errors in My List and
  `WhereToWatch`.

### G8. Details page metadata and error states (Medium) - Done

- Evidence: `src/pages/details/detailsBanner/DetailsBanner.jsx:31-39,58,67,75-78`
  uses `release_date` for TV (shows current year), filters TMDB job
  `"ScreenPlay"` instead of `"Screenplay"`, and builds `url.backdrop +
  data.backdrop_path` without a null check; `src/pages/details/Details.jsx:18-25,40-52`
  ignores fetch errors; `src/App.jsx:75` accepts any `:mediaType`.
- Fix applied: `DetailsBanner` uses `first_air_date` for TV years and dates,
  matches `"Screenplay"` case-insensitively, guards backdrop/poster URLs, and
  shows TV episode runtime; `Details` renders an error state and skips null
  URLs; `useFetch` supports null URLs; `App.jsx` uses explicit `/movie/:id` and
  `/tv/:id` routes.

### G9. Share snapshots are permanent and unranked (Medium) - Done

- Evidence: `src/pages/myList/MyList.jsx:407-419`, `src/services/myList.js:7-36`,
  `src/pages/myList/SharedList.jsx:65` create a new random share on every click
  with no list/update/delete UI and no `share.items` guard.
- Fix applied: `publishShare` writes a deterministic `share_${uid}` snapshot
  with `rank` on each of the top 10 items, `deleteShare` revokes it, My List
  updates or revokes the same link, and `SharedList` sorts by rank and guards
  missing `items`.

### G10. Search/Explore stale pagination and TMDB page cap (Medium) - Done

- Evidence: `src/pages/searchResult/SearchResult.jsx:50-66,89` appends results
  from cancelled queries; `SearchResult.jsx:89` and
  `src/pages/explore/Explore.jsx:210` ignore TMDB's 500-page cap.
- Fix applied: `SearchResult` uses a request id to cancel stale initial and
  pagination responses; both `SearchResult` and `Explore` cap pagination at
  `Math.min(total_pages, 500)`.

### G11. Netlify proxy and AI endpoint hardening (Medium) - Done

- Evidence: `netlify/functions/tmdb.ts:11-22,38,58-72,86` forwards open-ended
  queries with no rate limit and caches 4xx/5xx for 60s;
  `netlify/functions/chat.ts:29-49,97-100` trusts caller `system` prompts;
  `netlify/lib/auth.ts:37-40` skips token verification when `MOCK_AUTH=true`.
- Fix applied: `tmdb.ts` enforces exact endpoint path patterns and a bounded
  query-key allow-list, and sets `Cache-Control: no-store` on errors; `chat.ts`
  ignores caller `system` messages/`body.system` and caps message count/length;
  `env.ts` gates `MOCK_AUTH` to `NETLIFY_DEV`/`CONTEXT=dev` only.

### G12-G14. Low-severity polish - Done

- G12: header has no active-route highlight or account entry, and Enter-only
  search never clears `query` (`src/components/header/Header.jsx:48-57,99-117,132-137`).
- G13: `signOut` has no error handling; region/providers persist across account
  switches (`src/pages/myList/MyList.jsx:480`, `src/context/WatchRegionContext.jsx:13-14`).
- G12 fix: `Header` highlights the active route, adds an account entry, and
  clears the search query on submit/close.
- G13 fix: `MyList` handles `signOut` errors and calls `resetWatchRegion`, which
  clears region/provider preferences on sign-out or account switch.
- G14 fix: `validMedia`, immutable media identity, timestamp `watchedOn`, and
  `validStats` are enforced on library/diary/profile updates; the emulator
  fixture uses a timestamp and adds validation tests (52/52 pass).

### G15. Details route regression after explicit /movie/:id and /tv/:id routes - Fixed

- Evidence: `src/App.jsx` declares `/movie/:id` and `/tv/:id`, so `:mediaType`
  is no longer a route param; `src/pages/details/Details.jsx` and
  `src/pages/details/detailsBanner/DetailsBanner.jsx` still read `mediaType`
  from `useParams()`, producing `validType === false` and "We couldn't find that
  page." for every movie/TV title while Explore and Search worked.
- Fix applied: `Details.jsx` derives `mediaType` from the first path segment and
  passes it as a prop to `DetailsBanner`; `DetailsBanner` uses the prop instead
  of `useParams()`. Verified `npm run lint`, `npm run build`, and CDP: title
  API requests now fire instead of the empty state.

### G16. Diary edit/delete reads queries inside Firestore transactions (High) - Done

- Evidence: `src/services/reviews.ts` `updateWatchEntry` and `deleteWatchEntry`
  passed `query(...)` to `transaction.get()`. Firestore Web SDK 9.23 only
  supports `DocumentReference` reads in transactions, so these paths could fail
  before reconciling library watch history.
- Fix applied: pre-query matching diary document refs with `getDocs`, re-read
  those refs together with the entry, review, and library docs inside the
  transaction, and only then perform writes. The library reconciliation remains
  transactional without unsupported query reads.

## New features (after gaps)

### 1. Curated lists UI - High

- Status: `[x]` (PR #9)
- Why: `src/services/lists.js`, `firestore.rules`, and composite indexes are
  complete, yet zero UI imports them. Public/private curated lists are central
  to Letterboxd and Trakt.
- Shipped: `/lists` (My lists + Discover), `/lists/:listId` (ranked item order,
  notes, reorder, remove), create/edit modals, and entry points in Header,
  My List, and TitleActions.
- Includes: create/edit/delete public/private ranked or unranked lists,
  add/remove/reorder items with per-item notes, list detail route, and entry
  points from Details and My List.
- Acceptance: list and item visibility follows `lists/{listId}.isPublic`; ordering
  persists; signed-out users see public lists only; no new rules/indexes needed.

### 2. Profile identity and granular privacy - Medium

- Status: `[x]`
- Why: `updateProfile` and rules already allow `displayName`, `photoURL`, and
  `bio`, but My List only shows email. Trakt's top roadmap item is granular
  sharing: public profile with private collection, watchlist, or history.
- Includes: profile display name/avatar/bio editor (done in G4), plus
  per-section visibility toggles (library, diary, reviews, lists) instead of one
  all-or-nothing `isPublic` flag.
- Acceptance: public readers only see explicitly allowed sections; rules,
  indexes (if needed), and emulator tests cover every visibility combination.
- Shipped: `PrivacySettingsModal` from My List and `/u/:uid` edits `isPublic`
  and the `visibility` map; `users/{uid}` is public only when `isPublic == true`,
  while library/diary reads also require the matching section flag via
  `canReadSection` (missing keys default visible for legacy profiles). Public
  profile tabs and stats follow the same flags, owners get Hidden badges and a
  private-preview notice, and Reviews/Lists flags hide only the profile tab
  (published reviews and public lists stay readable). Profile writes validate
  the four boolean keys; `ensureProfile` backfills defaults. Emulator coverage
  spans every visibility combination, legacy fallback, invalid maps, and the
  public profile lists query with its new composite index (57 tests).

### 3. Public profile viewer and share polish - Medium

- Status: `[x]`
- Why: `isPublic` profile/library/diary reads and `/list/:shareId` exist, but
  there is no public profile route or author links from reviews.
- Includes: `/u/:uid` profile view (stats, reviews, public library/diary/lists),
  profile links from ReviewCard (done in G4), share empty states (done in G9),
  and mobile spacing.
- Acceptance: private profiles return a clear signed-out/private state; public
  data respects section visibility; no private notes or emails leak.
- Shipped: `/u/:uid` now respects section visibility, renders loading/error
  (with retry), private, empty-section, and empty-tab states, and uses tabpanel
  semantics. Share pages handle revoked/missing links and load failures with
  accurate copy and retry, empty shares, keyboard-accessible cards, and a link
  to the sharer's profile. Lists/ListDetail link owners to `/u/:uid`; mobile
  spacing, wrapping, focus rings, and 40px action targets were checked at
  desktop and 390px widths.

### 4. "What should I watch tonight?" picker - Medium

- Status: `[ ]`
- Why: watchlists get long; a fast personal pick reduces scrolling (Trakt
  Mixtape, Seenit, FlickPicker).
- Includes: pick from the signed-in user's watchlist/library using mood, runtime,
  genre, and optionally provider filters; show one confident suggestion plus a
  few swappable alternatives with reasons.
- Acceptance: works from existing library data, respects watched/dropped state,
  handles empty watchlist, and does not require a new backend unless approved.

### 5. Smarter recommendations with "why this" - Medium

- Status: `[ ]`
- Why: recommendations are more trusted when they explain the match; Trakt
  shipped "Why this?" in 2026.
- Includes: render a "Why this?" panel using the `reason` signals already
  returned by `/api/recommend`, wire `src/services/ai.js` into a UI, and
  optionally add a chat entry point via `/api/chat`.
- Acceptance: each recommendation shows at least one concrete reason; fallback
  works when OpenAI is not configured; no secrets exposed.

### 6. Follows and friends activity feed - Medium

- Status: `[ ]`
- Why: Letterboxd, Trakt, and Serializd are built around following people with
  similar taste; Trakt is actively testing follow suggestions and a social hub.
- Includes: `follows` collection with rules/indexes, follow/unfollow actions on
  public profiles, suggested users based on overlapping ratings, and a friends
  activity feed.
- Acceptance: only public profiles can be followed; no private data in feed or
  suggestions; rules tests cover follow writes and feed reads.

### 7. Shared/collaborative watch planning - Medium

- Status: `[ ]`
- Why: people often pick movies with friends/partners; Trakt added list
  collaborators in 2026.
- Includes: collaborative list membership or a lightweight "watch together"
  session that compares overlapping watchlists and lets participants vote/pick.
- Acceptance: only invited/authenticated participants can modify; public/private
  visibility is explicit; Firestore rules/tests cover access.

### 8. TV episode tracking and release calendar - Medium

- Status: `[ ]`
- Why: TV tracking is a major retention feature in competitors (Trakt, Simkl,
  Serializd) and the biggest functional gap for show viewers.
- Includes: episode/season progress, next-episode state, upcoming episode/release
  calendar, and optional `.ics` export or reminders.
- Acceptance: progress is per-user and queryable; calendar handles time zones and
  missing air dates; rules/indexes/tests added for new collections.

### 9. Stats dashboard and year in review - Medium

- Status: `[x]`
- Why: `refreshStats` computes denormalized counters but My List never renders
  them; annual/all-time stats and Year in Review are standard in Letterboxd,
  Trakt, and Simkl (Letterboxd requires ≥10 dated logs).
- Includes: all-time and yearly stats from diary/library data (counts, hours,
  ratings, genres, decades, streaks), a private year-in-review view, and
  optional list stats.
- Acceptance: stats match stored library/diary entries; handles rewatches and
  missing dates; requires sign-in.
- Implementation: `src/services/stats.js` subscribes to the existing library
  and diary collections and caches TMDB `/movie/:id` and `/tv/:id` details in
  localStorage (30-day TTL) for genres and runtime. `/stats` (`ProtectedRoute`)
  shows all-time/yearly metrics, monthly activity, genre/decade/rating charts,
  library snapshot, and a private Year in Review unlocked at ≥10 dated logs
  with a top-10 ranked recap. No rule, index, or data-model changes.

### 10. Import/export (Letterboxd-compatible CSV) - High

- Status: `[ ]`
- Why: import lowers switching cost and export protects user data. After TV Time's
  July 2026 shutdown and Trakt's VIP-only API app restriction, CSV/ZIP portability
  is table stakes across every 2026 tracker.
- Includes: validated idempotent CSV import by `mediaKey` (diary dates, ratings,
  reviews, tags, watchlist) and full library/diary CSV/ZIP export.
- Acceptance: re-importing the same file creates no duplicates; TMDB matching
  reports unmatched rows; no writes to `media/{mediaKey}`.

### 11. Smart lists and saved filters - Low

- Status: `[ ]`
- Why: users want dynamic lists without manual maintenance (Trakt Smart Lists
  templates and Recipe view).
- Includes: saved filters/templates such as high-rated unwatched, still running,
  recently added, or leaving a selected service; reusable on My List/discover.
- Acceptance: filters are deterministic, persist per user, and handle empty
  results/loading states.

### 12. Watchlist streaming-availability alerts - Low

- Status: `[ ]`
- Why: JustWatch and Letterboxd Pro notify when a watchlist title lands on one
  of your services; we already have region and "my services" preferences.
- Includes: in-app "new on my services" digest/badge backed by cached TMDB
  provider lookups for the user's watchlist, with opt-out.
- Acceptance: no secret leaked to client; bounded TMDB calls; graceful empty and
  error states; user can dismiss or disable alerts.

### 13. Review moderation and reporting - Low

- Status: `[ ]`
- Why: a public feed needs a way to handle abusive reviews and comments.
- Includes: report action, report collection, owner/admin review path, and copy.
- Acceptance: users can report content; reports are queryable; no client-side
  admin bypass.
- Note: needs a product decision on who can moderate.

### 14. Comment counts on review cards - Low

- Status: `[ ]`
- Why: cards should show discussion activity without opening each review.
- Includes: denormalized `commentCount`, transaction or batched updates on
  comment create/delete, and backfill.
- Acceptance: counts match the comment subcollection; rules validate writes.

### 15. Netlify Git linkage and deploy previews - Medium (ops)

- Status: `[ ]`
- Why: production is CLI-deployed, so a Git push does not create a deploy.
- Includes: decide whether to link the repo, configure build settings and env
  contexts, and document the resulting workflow.
- Acceptance: a branch deploy or documented manual workflow is reliable; no
  secrets are exposed to previews.
- Note: requires explicit approval because it changes deployment behavior.

### 16. Incremental TypeScript migration (Medium) - Done

- Status: `[x]`
- Why: frontend JS/JSX modules have no compile-time checking of props, service
  payloads, or shared domain shapes; Netlify functions are already TS.
- Includes: convert frontend `src` from JS/JSX to TS/TSX in scoped increments,
  typing tooling and shared modules first, then services and shared types,
  shared components, feature components, pages, and a final strict cleanup that
  removes `allowJs`.
- Acceptance: each increment keeps `npm run lint` and `npm run build` passing,
  preserves runtime behavior, and never mixes feature changes; the final state
  has all frontend files as `.ts`/`.tsx` with `allowJs` removed.
- Progress:
  - `[x]` Increment 1: TypeScript 6 + ESLint 8.57 + `@typescript-eslint` 8.79;
    `tsconfig.json`, `src/vite-env.d.ts`, local
    `react-lazy-load-image-component` declaration, `typescript-migration` skill;
    converted `src/main.tsx`, `src/utils/*`, `src/store/*`, and
    `src/hooks/useFetch.ts`.
  - `[x]` Increment 2: `src/types/domain.ts` shared domain types,
    `src/services/firestoreUtils.ts` snapshot helpers, and all `src/services/*`
    modules converted from `.js` to `.ts`.
  - `[x]` Increment 3: `src/types/tmdb.ts` shared TMDB list-item type and
    converted shared components (`Img`, `MovieCard`, `Carousel`,
    `ContentWrapper`, `Footer`, `Genres`, `CircleRating`, `RatingStars`,
    `SwitchTabs`, `VideoPopup`, `Spinner`, `LoadingReact`, `ProtectedRoute`,
    `backgroundImage`) from `.jsx` to `.tsx`.
  - `[x]` Increment 4: converted `AuthContext` and review/comment feature
    components (`ReviewCard`, `VotePill`, `TitleReviews`, `CommentThread`,
    `TitleComments`), plus the shared `getErrorMessage` helper in
    `src/utils/errors.ts`.
  - `[x]` Increment 5: converted watch-log, date-picker, library-note, and
    title-action components (`WatchLogModal`, `DatePicker`, `LibraryNoteModal`,
    `TitleActions`) and removed the temporary `onSaved` no-op in `TitleReviews`.
  - `[x]` Increment 6: converted list and watchlist components
    (`AddToListButton`, `AddToListModal`, `ListFormModal`) from `.jsx` to
    `.tsx`.
  - `[x]` Increment 7: converted profile settings components
    (`ProfileFormModal`, `PrivacySettingsModal`) from `.jsx` to `.tsx`.
  - `[x]` Increment 8: converted watch-region context, watch-provider components,
    and header navigation (`WatchRegionContext`, `MyServicesPicker`,
    `WhereToWatch`, `Header`) from `.jsx` to `.tsx`.
  - `[x]` Increment 9: converted the app shell and home page group (`App`,
    `Home`, `HeroBanner`, `Upcoming`, `Popular`, `TopRated`, `Trending`,
    `OnTheAir`) from `.jsx` to `.tsx`, updated entry imports, and made
    `ProtectedRoute` return a fragment for TSX compatibility.
  - `[x]` Increment 10: converted the details page group (`Details`,
    `DetailsBanner`, `Cast`, `Playbtn`, `VideoSection`, `Similar`,
    `Recommendation`) and added shared TMDB detail, credits, and video types.
  - `[x]` Increment 11: converted the public and auth pages (`PageNotFound`,
    `Contact`, `SearchResult`, `Reviews`, `Login`, `SignUp`) from `.jsx` to
    `.tsx` and added the `typewriter-effect` `pauseFor` option augmentation.
  - `[x]` Increment 12: converted the explore and lists pages (`Explore`,
    `Lists`, `ListDetail`, `SharedList`) from `.jsx` to `.tsx` with typed
    TMDB responses, list/share domain state, and react-select handlers.
  - `[x]` Increment 13: converted the library hub and library/diary panels
    (`Library`, `MyList`) from `.jsx` to `.tsx` with typed profile, library,
    diary, watch-status, and account-menu state.
  - `[x]` Increment 14: converted the profile and stats pages (`PublicProfile`,
    `Stats`) from `.jsx` to `.tsx` with typed profile visibility, section
    subscriptions, stats data/details state, and metric components.
  - `[x]` Final cleanup: removed `allowJs` and `checkJs` from `tsconfig.json`;
    no JS/JSX remains under `src`.

## Done

- `[x]` Firebase project, Firestore database, rules, indexes, and emulator tests.
- `[x]` Netlify environment variables, functions bundle, and production deploy.
- `[x]` TMDB server-side proxy verified; token absent from the client bundle.
- `[x]` Private Firestore reads reject anonymous access.
- `[x]` Owner-scoped legacy list to library migration.
- `[x]` `isPublic` profile/library/diary reads, curated list and share data
  layers, reviews, and comments (public profile viewer added in G4).
- `[x]` Reviews feed with Recent/Popular tabs, votes, comments, rules, index,
  and legacy vote-field migration.
- `[x]` Modern themed date picker in the watch log flow.
- `[x]` Where to watch: TMDB watch providers, persisted region and my-services
  selection, detail-page badges, and "on my services" filters in Explore and
  My List.
- `[x]` Complete the core library UX: status selector, likes, private notes and
  tags, Watching/Dropped tabs, and diary/review editing.
- `[x]` Fix case-sensitive import paths and unblock the sign-in migration chain.
- `[x]` Guard watch-entry deletion, chunk vote-field backfill, harden Firestore
  update validation, and fix hidden video player, header scroll, external links,
  and stale async responses.
- `[x]` Deploy hardened Firestore rules and indexes (fixes review-vote 403).
- `[x]` Align where-to-watch service filter semantics (PR #8: OR filters,
  rent/buy matches, preserve genre/sort).
- `[x]` Reconcile library watch state and stats on diary create/edit/delete.
- `[x]` Curated lists UI: public/private ranked and unranked lists, item notes,
  ordering, and Details/My List entry points (PR #9).
- `[x]` Preserve nonzero legacy review vote counters and backfill missing
  `score` safely (G3).
- `[x]` Profile identity editor and `/u/:uid` public profile viewer (G4).
- `[x]` Existing-feature gaps G5-G14: diary-derived watch history and cascade
  review deletion, provider error/catalog fixes and filters, details metadata
  and error states, reusable/rankable/revocable shares, bounded pagination with
  cancellation, hardened TMDB/AI functions and mock-auth gating, header
  navigation polish, account-scoped watch preferences, and stricter Firestore
  validation (52 emulator tests).
- `[x]` Fix details route regression: derive `mediaType` from pathname and pass
  it to `DetailsBanner` so `/movie/:id` and `/tv/:id` load (G15).
- `[x]` Stats dashboard and private Year in Review at `/stats` (#9): all-time
  and yearly counts, runtime estimates, ratings, genres, decades, streaks,
  cached TMDB details, and a ≥10-log top-10 recap.
- `[x]` Profile granular privacy (#2): `PrivacySettingsModal`, per-section
  `visibility` validation/rules/tests, visibility-aware `/u/:uid` with owner
  preview and hidden-section badges, and default backfill for legacy profiles.
- `[x]` Public profile/share/list polish (#3): retryable error states, share
  empty/revoked states, owner profile links, accessible tabpanels/keyboard
  cards, and mobile wrapping/tap-target/focus fixes across PublicProfile,
  SharedList, Lists, and ListDetail, plus header control overflow at 320/390px.
- `[x]` Unified Library hub: `/lists` hosts Library, Diary, My Lists, and
  Discover tabs; `/mylist` redirects into it; Header exposes one Library link;
  profile/privacy controls live in an account menu; watchlist sharing sits in
  the Library toolbar; card watchlist buttons now say Add/In Watchlist.
- `[x]` Multi-language localization (English, Hindi, Japanese, Korean, Simplified
  Chinese, Spanish, French): dependency-free i18n layer, header language
  selector, translated pages/components/services, localized TMDB requests and
  stats/watch-provider caches, localized dates/number plurals, and
  `docs/LOCALIZATION.md`. Review hardening added locale-safe Explore/watch
  provider refreshes, pluralized counts, and an accessible horizontal cast
  carousel.
