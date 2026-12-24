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

## Priority order

### 1. Netlify Git linkage and deploy previews - Medium

- Status: `[ ]`
- Why: production is CLI-deployed, so a Git push does not create a deploy.
- Includes: decide whether to link the repo, configure build settings and env
  contexts, and document the resulting workflow.
- Acceptance: a branch deploy or documented manual workflow is reliable; no
  secrets are exposed to previews.
- Note: requires explicit approval because it changes deployment behavior.

### 2. Review moderation and reporting - Low

- Status: `[ ]`
- Why: a public feed needs a way to handle abusive reviews and comments.
- Includes: report action, report collection, owner/admin review path, and copy.
- Acceptance: users can report content; reports are queryable; no client-side
  admin bypass.
- Note: needs a product decision on who can moderate.

### 3. Comment counts on review cards - Low

- Status: `[ ]`
- Why: cards should show discussion activity without opening each review.
- Includes: denormalized `commentCount`, transaction or batched updates on
  comment create/delete, and backfill.
- Acceptance: counts match the comment subcollection; rules validate writes.

### 4. Profile and share polish - Low

- Status: `[ ]`
- Why: `isPublic` reads and share pages exist, but there is no public profile
  viewer; shares can be made more discoverable.
- Includes: a `/u/:uid` public profile viewer, profile links from review cards,
  and mobile spacing.
- Acceptance: public/private visibility is respected; signed-out states are
  clear.

### 5. Where to watch (streaming availability) - High

- Status: `[x]`
- Why: users decide what to watch based on services they already pay for; this is
  a common tracker expectation (ReelRifter/WatchWhich/FlickPicker/MoviePick).
- Includes: TMDB watch-provider data via `/api/tmdb`, region selection, provider
  badges on detail pages, and optional "available on my services" filter in
  watchlist/discover.
- Acceptance: detail pages show provider/region availability with graceful empty
  states; no provider secrets/client-direct TMDB calls; region choice persists.

### 6. "What should I watch tonight?" picker - Medium

- Status: `[ ]`
- Why: watchlists get long; a fast personal pick reduces scrolling (Seenit,
  ReelRifter, FlickPicker).
- Includes: pick from the signed-in user's watchlist/library using mood, runtime,
  genre, and optionally provider filters; show one confident suggestion plus a
  few alternatives with reasons.
- Acceptance: works from existing library data, respects watched/dropped state,
  handles empty watchlist, and does not require a new backend unless approved.

### 7. Smarter recommendations with "why this" - Medium

- Status: `[ ]`
- Why: recommendations are more trusted when they explain the match (Trakt).
- Includes: render a "Why this?" panel using the `reason` signals already
  returned by `/api/recommend` (mock and real modes), and wire `src/services/ai.js`
  into a UI.
- Acceptance: each recommendation shows at least one concrete reason; fallback
  works when OpenAI is not configured; no secrets exposed.

### 8. Shared/collaborative watch planning - Medium

- Status: `[ ]`
- Why: people often pick movies with friends/partners; shared lists and voting
  are frequent requests (Trakt, Seenit, FlickPicker, Reddit feedback).
- Includes: collaborative list membership or a lightweight "watch together"
  session that compares overlapping watchlists and lets participants vote/pick.
- Acceptance: only invited/authenticated participants can modify; public/private
  visibility is explicit; Firestore rules/tests cover access.

### 9. TV episode tracking and release calendar - Medium

- Status: `[ ]`
- Why: TV tracking is a major retention feature in competitors (Trakt, ReelRifter,
  WatchWhich, Moviebase).
- Includes: episode/season progress, next-episode state, upcoming episode/release
  calendar, and optional `.ics` export or reminders.
- Acceptance: progress is per-user and queryable; calendar handles time zones and
  missing air dates; rules/indexes/tests added for new collections.

### 10. Smart lists and saved filters - Low

- Status: `[ ]`
- Why: users want dynamic lists without manual maintenance (Trakt smart lists).
- Includes: saved filters/templates such as high-rated unwatched, still running,
  recently added, or leaving a selected service; reusable on My List/discover.
- Acceptance: filters are deterministic, persist per user, and handle empty
  results/loading states.

### 11. Import/export and yearly stats - Low

- Status: `[ ]`
- Why: import lowers switching cost and stats/year-in-review increase engagement
  (MoviePick, Seenit, Letterboxd-style requests).
- Includes: CSV import/export (start with Letterboxd-compatible CSV), watch-count
  stats, genre/rating breakdowns, and a private year-in-review view.
- Acceptance: import is validated and idempotent by `mediaKey`; export includes
  library/diary data; stats match stored entries.

## Done

- `[x]` Firebase project, Firestore database, rules, indexes, and emulator tests.
- `[x]` Netlify environment variables, functions bundle, and production deploy.
- `[x]` TMDB server-side proxy verified; token absent from the client bundle.
- `[x]` Private Firestore reads reject anonymous access.
- `[x]` Owner-scoped legacy list to library migration.
- `[x]` `isPublic` profile/library/diary reads, curated list and share data
  layers, reviews, and comments (no public profile viewer or curated-list UI).
- `[x]` Reviews feed with Recent/Popular tabs, votes, comments, rules, index,
  and legacy vote-field migration.
- `[x]` Modern themed date picker in the watch log flow.
- `[x]` Where to watch: TMDB watch providers, persisted region and my-services
  selection, detail-page badges, and "on my services" filters in Explore and
  My List.
- `[x]` Fix case-sensitive import paths and unblock the sign-in migration chain.
- `[x]` Guard watch-entry deletion, chunk vote-field backfill, harden Firestore
  update validation, and fix hidden video player, header scroll, external links,
  and stale async responses.
- `[x]` Deploy hardened Firestore rules and indexes (fixes review-vote 403).
