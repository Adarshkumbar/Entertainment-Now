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

## Next up

- **#4 "What should I watch tonight?" picker** is implemented in the Library
  hub (`/lists?tab=tonight`): pick from the watchlist or full library, filter by
  mood, runtime, and subscribed services, optionally use taste matching from
  favorites/liked/high-rated titles, and get a primary pick plus swappable
  alternatives with reasons. Backed by existing library subscriptions and
  cached TMDB details only; no new backend, rules, or indexes.
- **#10 Import/export (Letterboxd-compatible CSV)** is in progress (increments
  1-3 shipped: export, Letterboxd/native additive import, native replace mode,
  and manual ambiguous-match resolution; optional ZIP packaging remains pending
  dependency approval). See [`IMPORT_EXPORT.md`](IMPORT_EXPORT.md) for the
  delivery spec and phased increments.
- **#8 TV episode tracking and release calendar** is implemented: per-show
  episode progress and next-up/catch-up controls on TV details, plus a release
  calendar embedded in the Stats page with movie releases, TV episodes, and
  `.ics` export. Stats also supports All/Movies/TV filters, episode-based TV
  hours, and marking library movies watched.

## Research notes (December 2026)

See [`COMPETITOR_RESEARCH.md`](COMPETITOR_RESEARCH.md) for the full
comparison matrix, dated findings, and sources. Key conclusions:

- Table stakes we already have: dated diary, half-point ratings, public reviews
  with votes/comments, watchlist, where-to-watch by region/my services, public
  profiles/lists, and all-time/yearly stats with a private Year in Review.
- 2026 market signals: TV Time shut down after July 15, 2026; Trakt raised VIP
  pricing, capped free lists/watchlists/connected apps and media-server sync, and
  changed third-party API rules; Simkl limits Trakt/TV Time imports to PRO/VIP.
  **Free CSV/ZIP import and export is now table stakes**, so #10 remains the next
  task.
- Largest functional gap: episode/season progress, next-episode state, release
  calendars, and alerts (Trakt, Simkl, Serializd, JustWatch, Reelgood). Letterboxd
  remains films-only. Bump #8 to High.
- Retention and discovery patterns: recurring Year/Month in Review (Letterboxd,
  Trakt, Simkl), explainable recommendations and mood mixing (Trakt's "Why
  this?" and Mixtape), smart-list templates/recipes, and watchlist availability
  alerts. These map to #18, #5, #4, #11, and #12.
- Social/planning patterns: follows/activity feeds, reviews at episode and season
  level, list collaboration, and group "what should we watch" decisions. These
  keep #6 and #7 at Medium.
- Avoid copying subscription gating or building automatic scrobbling first:
  scrobbling needs a separate backend/security design, so #17 is Low for now.

## Existing-feature gaps (fix before new features)

Cross-checked the shipped features against the code. These data/UI
inconsistencies were fixed first; G1-G18 are fixed.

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

### G17. Details trailer used the first TMDB video instead of the main trailer (High) - Fixed

- Evidence: `Details` passed `videos.results[0]` to the banner and rendered raw
  `/videos` results unsorted. TMDB returns trailers mixed with clips, featurettes,
  teasers, and other languages, so the "Watch Trailer" button often opened a
  clip or featurette.
- Fix applied: `src/services/videos.ts` filters to playable YouTube videos,
  orders trailers before teasers/clips/featurettes, prefers official videos then
  the UI language/English/original language, and picks the newest matching
  trailer. The banner and video list share the same ordered result; the button
  only appears for a trailer/teaser, and empty video lists hide the section.

### G18. Navbar overflowed and clipped the brand between 768px and 1180px - Fixed

- Evidence: desktop navigation appeared at 768px and squeezed the brand title to
  a clipped fragment while the language selector, account button, and search
  icon crowded the same row. The SVG logo also rendered at an incorrect 3:1
  aspect ratio, hiding it at narrow widths and leaving a large gap beside the
  brand.
- Fix applied: the desktop navigation now appears at 1280px, with the compact
  menu used below that. The account/profile entry moves into the compact menu
  below 1280px, and compact menus close when resizing to desktop. Brand and logo
  dimensions scale cleanly, the logo SVG is square, mobile spacing/account
  padding is reduced, the language selector is no longer hidden by
  `:last-child`, Stats stays available in the menu, and the search bar is a
  responsive dark dropdown with a visible close button and autofocus. Checked
  desktop/mobile widths and menu/search states with browser layout measurements.

## New features (after gaps)

### 1. Curated lists UI - High

- Status: `[x]` (PR #9)
- Why: `src/services/lists.ts`, `firestore.rules`, and composite indexes existed,
  but no UI imported them. Public/private curated lists are central to
  Letterboxd and Trakt.
- Shipped: My Lists and Discover tabs in the Library hub, `/lists/:listId`
  (ranked item order, notes, reorder, remove), create/edit modals, and entry
  points in Header, the Library hub, and TitleActions.
- Includes: create/edit/delete public/private ranked or unranked lists,
  add/remove/reorder items with per-item notes, list detail route, and entry
  points from Details and the Library hub.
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

- Status: `[x]`
- Why: watchlists get long; a fast personal pick reduces scrolling (Trakt
  Mixtape, Reelgood Roulette, FlickPicker). Trakt's 2026 Mixtape mixes a few
  liked titles into swappable suggestions rather than only filtering a list.
- Includes: pick from the signed-in user's watchlist/library using mood, runtime,
  genre, and optionally provider filters; show one confident suggestion plus a
  few swappable alternatives with reasons; allow starting from a few liked
  titles.
- Acceptance: works from existing library data, respects watched/dropped state,
  handles empty watchlist, and does not require a new backend unless approved.
- Delivered: `/lists?tab=tonight` adds a signed-in Tonight tab backed by
  `src/services/tonight.ts` and `TonightPicker`/`TonightPickerView`. It reads the
  existing owner-scoped library subscription, excludes watched/dropped/logged
  titles, and supports Watchlist vs Whole library, six mood genre mixes, runtime
  buckets (movie runtime or average TV episode runtime), "On my services" via
  existing provider filtering, and optional taste matching from favorite, liked,
  and 8+ rated seeds. Suggestions are deterministic, explain status/mood/taste/
  runtime/TMDB-rating reasons, and show a primary pick with swappable
  alternatives. Mood/runtime details reuse `stats.ts`'s localized 30-day cache
  with progress callbacks. Includes loading, error/retry, empty watchlist
  fallback, empty library, no-filter-match, and no-services states, seven-locale
  copy, responsive styling, and 15 Node tests in `tests/tonight.test.mjs`
  (`npm run test:tonight`). No new backend, Firestore rules, or indexes.

### 5. Smarter recommendations with "why this" - Medium

- Status: `[ ]`
- Why: recommendations are more trusted when they explain the match; Trakt's
  November 2026 update expanded "Why this?" to directors, actors, creators, and
  example titles from the user's history, alongside disliked-genre preferences.
- Includes: render a "Why this?" panel using the `reason` signals already
  returned by `/api/recommend`, wire `src/services/ai.ts` into a UI, and
  optionally add a chat entry point via `/api/chat`. Keep the existing
  deterministic mock path usable without an AI key.
- Acceptance: each recommendation shows at least one concrete reason or example
  from the user's history; fallback works when OpenAI is not configured; no
  secrets exposed.

### 6. Follows and friends activity feed - Medium

- Status: `[ ]`
- Why: Letterboxd, Trakt, Simkl, and Serializd are built around following people
  with similar taste. Serializd shows demand for a review-first TV community;
  Trakt continues to invest in social discovery and sharing controls.
- Includes: `follows` collection with rules/indexes, follow/unfollow actions on
  public profiles, suggested users based on overlapping ratings, and a friends
  activity feed.
- Acceptance: only public profiles can be followed; no private data in feed or
  suggestions; rules tests cover follow writes and feed reads.

### 7. Shared/collaborative watch planning - Medium

- Status: `[ ]`
- Why: people often pick movies with friends or partners; Trakt has shared and
  collaborative lists plus "Watch with", Simkl has "Watch with friends", and
  FlickPicker builds group voting around the decision itself.
- Includes: collaborative list membership or a lightweight "watch together"
  session that compares overlapping watchlists and lets participants vote/pick.
  Reuse the #4 picker logic where possible.
- Acceptance: only invited/authenticated participants can modify; public/private
  visibility is explicit; Firestore rules/tests cover access.

### 8. TV episode tracking and release calendar - High

- Status: `[x]`
- Why: TV episode progress, next-episode state, and calendars are standard in
  Trakt, Simkl, Serializd, JustWatch, and Reelgood, and are the biggest
  functional gap for show viewers. TV Time's July 2026 shutdown left a large
  audience looking for episode-level replacements; Letterboxd remains films-only.
- Delivered: TV details show per-season episode progress, next-up, and catch-up
  controls backed by owner-only `users/{uid}/tvProgress/{mediaKey}` docs with
  `mediaType` + `updatedAt` index and emulator rules tests. The Stats page hosts
  the release calendar (no standalone route) with upcoming movie releases, TV
  episode air dates, date/TBA handling, media filters, and `.ics` export. Stats
  adds All/Movies/TV filters, episode-based TV hours, and a movie watch check-off
  that writes through the normal diary flow.
- Acceptance: progress is per-user and queryable; calendar handles time zones and
  missing air dates; rules/indexes/tests added for new collections. TMDB episode
  calls go through the allow-listed `/api/tmdb` proxy.

### 9. Stats dashboard and year in review - Medium

- Status: `[x]`
- Why: `refreshStats` computes denormalized counters but the Library hub did not
  render them; annual/all-time stats and Year in Review are standard in Letterboxd,
  Trakt, and Simkl (Letterboxd requires ≥10 dated logs).
- Includes: all-time and yearly stats from diary/library data (counts, hours,
  ratings, genres, decades, streaks), a private year-in-review view, and
  optional list stats.
- Acceptance: stats match stored library/diary entries; handles rewatches and
  missing dates; requires sign-in.
- Implementation: `src/services/stats.ts` subscribes to the existing library
  and diary collections and caches TMDB `/movie/:id` and `/tv/:id` details in
  locale-scoped localStorage (30-day TTL) for genres and runtime. `/stats`
  (`ProtectedRoute`)
  shows all-time/yearly metrics, monthly activity, genre/decade/rating charts,
  library snapshot, and a private Year in Review unlocked at ≥10 dated logs
  with a top-10 ranked recap. No rule, index, or data-model changes.

### 10. Import/export (Letterboxd-compatible CSV) - High

- Status: `[~]` (increments 1-3 shipped; optional ZIP pending approval)
- Progress:
  - `[x]` Increment 1: `src/utils/csv.ts` CSV/date/rating helpers,
    `src/services/exportData.ts` native (`library.csv`, `diary.csv`) and
    Letterboxd-shaped (`watchlist.csv`, `diary.csv`, `ratings.csv`,
    `watched.csv`) movie exports, and the `DataPortabilityModal` (loading, empty,
    error/retry, row counts, 1 MB warnings, letterboxd limitation notes) in the
    Library account menu.
  - `[x]` Increment 2: `src/services/importCsv.ts` parsing, validation,
    cross-file merging, and planning; `src/services/importData.ts` bounded TMDB
    matching and idempotent additive Firestore writes; `DataImportSection`
    preview/report, date-fallback confirmation, progress/cancel, retry, and
    results; all seven locales. Supports Letterboxd multi-file import plus
    additive native `library.csv`/`diary.csv` round-trip.
  - `[x]` Increment 3: native replace-mode import with explicit destructive
    confirmation, manual ambiguous-match resolution with TMDB candidate pickers,
    and review-content merge that preserves votes/comments. Optional ZIP
    packaging remains pending dependency approval.
- Spec: [`IMPORT_EXPORT.md`](IMPORT_EXPORT.md)
- Why: import lowers switching cost and export protects user data. After TV
  Time's July 2026 shutdown, Simkl's PRO/VIP gate on Trakt/TV Time imports, and
  tighter third-party API rules, CSV/ZIP portability is table stakes across every
  2026 tracker.
- Includes: validated idempotent CSV import by `mediaKey` (diary dates, ratings,
  reviews, tags, watchlist) and full library/diary CSV/ZIP export.
- Acceptance: re-importing the same file creates no duplicates; TMDB matching
  reports unmatched rows; no writes to `media/{mediaKey}`.
- Delivery: native/Letterboxd export and CSV utilities first; Letterboxd import
  with bounded TMDB matching and preview report second; native round-trip,
  replace-mode confirmation, and optional ZIP packaging last.

### 11. Smart lists and saved filters - Medium

- Status: `[ ]`
- Why: users want dynamic lists without manual maintenance. Trakt's November
  2026 update added official Smart Lists templates (such as Still Running and
  Best of the Year) and a Recipe view that exposes the active filters.
- Includes: saved filters/templates such as high-rated unwatched, still running,
  recently added, or leaving a selected service; a readable filter summary;
  reusable in the Library hub and Discover.
- Acceptance: filters are deterministic, persist per user, and handle empty
  results/loading states. Keep rule definitions understandable and avoid hidden
  ranking logic.

### 12. Watchlist streaming-availability alerts - Medium

- Status: `[ ]`
- Why: Letterboxd Pro notifies when a watchlist film arrives on a favorite
  service, and JustWatch/Reelgood treat new-episode and new-title alerts as core
  retention features. Entertainment Now already stores region and "my services"
  preferences.
- Includes: in-app "new on my services" digest/badge backed by cached TMDB
  provider lookups for the user's watchlist, with opt-out. Evaluate whether
  email/push is worth a later backend increment after the in-app digest ships.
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

### 17. Automatic tracking and media-server scrobbling - Low (future)

- Status: `[ ]`
- Why: Trakt (Plex/Jellyfin), Simkl, and newer trackers automatically log plays
  from media servers and streaming services. This removes manual logging, but it
  is a large backend/security project rather than a UI feature.
- Includes: decide the integration model (for example Plex/Jellyfin webhooks or
  polling), server-side credential/token handling, opt-in per user, deduplication
  against manual diary entries, and a revocable connection.
- Acceptance: a user can connect and revoke access; each play creates at most one
  diary entry; retries are idempotent; secrets stay server-side; rules/indexes
  and tests cover any new collections.
- Note: requires a separate design and explicit approval. Do not fold this into
  #8 episode tracking; manual progress must work first.

### 18. Shareable annual recap card - Low

- Status: `[ ]`
- Why: Letterboxd, Trakt, and Simkl all invest in Year/Month in Review because
  recurring recaps bring users back and give them something to share. #9 already
  computes a private Year in Review at `/stats`.
- Includes: an opt-in shareable recap from the existing Year in Review (top
  titles, watch count, ratings, genres, decades) with privacy-safe preview/OG
  metadata or a downloadable image. Reuse existing stats data; do not recompute
  in a separate pipeline.
- Acceptance: recap stays private until the user shares it; figures match
  `/stats`; no private notes, tags, email, or hidden-section data leaks; any
  image-rendering dependency needs approval.
- Note: prefer a lightweight CSS/HTML card or existing stack before adding a
  screenshot/canvas dependency.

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
- `[x]` December 2026 competitor research: documented Letterboxd, Trakt, Simkl,
  Serializd, JustWatch, and Reelgood findings in `docs/COMPETITOR_RESEARCH.md`
  and refreshed priorities (#8 High; #11/#12 Medium; added #17/#18).
- `[x]` Profile granular privacy (#2): `PrivacySettingsModal`, per-section
  `visibility` validation/rules/tests, visibility-aware `/u/:uid` with owner
  preview and hidden-section badges, and default backfill for legacy profiles.
- `[x]` Public profile/share/list polish (#3): retryable error states, share
  empty/revoked states, owner profile links, accessible tabpanels/keyboard
  cards, and mobile wrapping/tap-target/focus fixes across PublicProfile,
  SharedList, Lists, and ListDetail, plus header control overflow at 320/390px.
- `[x]` "What should I watch tonight?" picker (#4): Library hub Tonight tab with
  watchlist/library sources, mood/runtime/service filters, taste matching,
  explainable primary and alternative suggestions, localized empty/error/loading
  states, cached TMDB detail reuse, and Node coverage (`npm run test:tonight`).
- `[x]` Unified Library hub: `/lists` hosts Library, Tonight, Diary, My Lists,
  and Discover tabs; `/mylist` redirects into it; Header exposes one Library
  link;
  profile/privacy controls live in an account menu; watchlist sharing sits in
  the Library toolbar; card watchlist buttons now say Add/In Watchlist.
- `[x]` Multi-language localization (English, Hindi, Japanese, Korean, Simplified
  Chinese, Spanish, French): dependency-free i18n layer, header language
  selector, translated pages/components/services, localized TMDB requests and
  stats/watch-provider caches, localized dates/number plurals, and
  `docs/LOCALIZATION.md`. Review hardening added locale-safe Explore/watch
  provider refreshes, pluralized counts, and an accessible horizontal cast
  carousel.
