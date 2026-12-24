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

Compared with Letterboxd, Trakt, Simkl, Serializd, JustWatch, and Reelgood:

- Table stakes we already have: dated diary, half-point ratings, public reviews
  with votes/comments, watchlist, where-to-watch by region/my services.
- Biggest gaps are **unwired data layers** (curated lists, notes/tags, explicit
  status, likes, profile bio, denormalized stats), **no public profile viewer or
  follows**, **no import/export or stats/year-in-review**, and **no TV episode
  progress or release alerts**.
- 2026 competitor direction: Trakt's "Why this?", Mixtape, Smart Lists templates,
  granular sharing controls, follow suggestions, and opt-in AI/MCP; Letterboxd's
  Year in Review (≥10 dated logs), annual/all-time stats, and streaming alerts.
- Sources: https://roadmap.trakt.tv/roadmap,
  https://roadmap.trakt.tv/changelog/rocket-trakt-product-update-november-2026,
  https://letterboxd.com/journal/2026-year-in-review-faq/,
  https://letterboxd.com/pro/,
  https://www.omniphile.app/blog/best-tv-show-tracker-app,
  https://getrefract.app/best-letterboxd-alternatives,
  https://www.thelimelight.app/best-movie-tracker-apps.

## Priority order

### 1. Curated lists UI - High

- Status: `[ ]`
- Why: `src/services/lists.js`, `firestore.rules`, and composite indexes are
  complete, yet zero UI imports them. Public/private curated lists are central
  to Letterboxd and Trakt.
- Includes: create/edit/delete public/private ranked or unranked lists,
  add/remove/reorder items with per-item notes, list detail route, and entry
  points from Details and My List.
- Acceptance: list and item visibility follows `lists/{listId}.isPublic`; ordering
  persists; signed-out users see public lists only; no new rules/indexes needed.

### 2. Profile identity and granular privacy - Medium

- Status: `[ ]`
- Why: `updateProfile` and rules already allow `displayName`, `photoURL`, and
  `bio`, but My List only shows email. Trakt's top roadmap item is granular
  sharing: public profile with private collection, watchlist, or history.
- Includes: profile display name/avatar/bio editor, plus per-section visibility
  toggles (library, diary, reviews, lists) instead of one all-or-nothing
  `isPublic` flag.
- Acceptance: public readers only see explicitly allowed sections; rules,
  indexes (if needed), and emulator tests cover every visibility combination.

### 3. Public profile viewer and share polish - Medium

- Status: `[ ]`
- Why: `isPublic` profile/library/diary reads and `/list/:shareId` exist, but
  there is no public profile route or author links from reviews.
- Includes: `/u/:uid` profile view (stats, reviews, public library/diary/lists),
  profile links from ReviewCard, share empty states, and mobile spacing.
- Acceptance: private profiles return a clear signed-out/private state; public
  data respects section visibility; no private notes or emails leak.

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

- Status: `[ ]`
- Why: `refreshStats` computes denormalized counters but My List never renders
  them; annual/all-time stats and Year in Review are standard in Letterboxd,
  Trakt, and Simkl (Letterboxd requires ≥10 dated logs).
- Includes: all-time and yearly stats from diary/library data (counts, hours,
  ratings, genres, decades, streaks), a private year-in-review view, and
  optional list stats.
- Acceptance: stats match stored library/diary entries; handles rewatches and
  missing dates; requires sign-in.

### 10. Import/export (Letterboxd-compatible CSV) - Low

- Status: `[ ]`
- Why: import lowers switching cost and export protects user data (Trakt/JustWatch
  outages and TV Time's 2026 shutdown showed the risk).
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
- `[x]` Complete the core library UX: status selector, likes, private notes and
  tags, Watching/Dropped tabs, and diary/review editing.
- `[x]` Fix case-sensitive import paths and unblock the sign-in migration chain.
- `[x]` Guard watch-entry deletion, chunk vote-field backfill, harden Firestore
  update validation, and fix hidden video player, header scroll, external links,
  and stale async responses.
- `[x]` Deploy hardened Firestore rules and indexes (fixes review-vote 403).
