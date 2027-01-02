# Entertainment Now - Agent Guide

This file is the source of truth for AI coding agents. Read it before changing
code. Keep it short and current. Load only the skill and docs needed for the
task.

## Required workflow for coding agents

Follow this for every implementation, bug fix, or refactor, regardless of which
agent or entrypoint starts the work.

1. Read this file and load the routed skill/docs. Inspect the affected files,
   nearby patterns, and existing services before planning.
2. Confirm the task is still needed. If the feature or fix is already
   implemented, update `docs/BACKLOG.md` and remove any obsolete task/spec
   markdown instead of duplicating code.
3. State a short plan: behavior, files, data/rules/indexes, tests, risks, and
   open questions. Ask before proceeding when requirements or scope are unclear.
4. Make the smallest scoped change. Preserve the architecture and conventions
   below; do not refactor unrelated code or add dependencies without approval.
5. Keep Firestore access in `src/services/*`. Update `firestore.rules`,
   `firestore.indexes.json`, and `rules-tests/run.mjs` together when data access
   changes.
6. Add or update regression coverage for bug fixes and behavior changes where
   the repo has a suitable test path.
7. Run `npm run lint` and `npm run build`; run `npm run test:rules` when required
   by the definition of done. For UI, check desktop/mobile and loading, empty,
   error, and signed-out states.
8. Update `docs/BACKLOG.md` and affected docs/specs. Remove completed task
   markdown or stale references. Report the verification results.
9. Do not commit, deploy, rotate credentials, or change production resources
   unless the user explicitly asks.

## Read order and task router

| If the task is... | Read/load first |
| --- | --- |
| Any change | This file and the required workflow above |
| Implementation, bug fix, or refactor | The required workflow above plus the task-specific skill/docs |
| Firestore data, rules, indexes, votes, comments, lists, shares | `.opencode/skills/firestore-data/SKILL.md` and `docs/DATA_MODEL.md` |
| UI, pages, components, SCSS, localization, reviews feed, date picker | `.opencode/skills/frontend-ui/SKILL.md`, `docs/LOCALIZATION.md`; inspect nearby components and `docs/ARCHITECTURE.md` |
| TypeScript conventions, frontend types, tsconfig, ESLint | `.opencode/skills/typescript-migration/SKILL.md` and `docs/ARCHITECTURE.md` |
| Netlify Functions, TMDB proxy, environment variables, deploy | `.opencode/skills/netlify-backend/SKILL.md` and `docs/DEPLOYMENT.md` |
| Architecture or data-flow questions | `docs/ARCHITECTURE.md` |
| Import/export or CSV work | `docs/IMPORT_EXPORT.md` plus the `firestore-data` and `frontend-ui` skills for the layers touched |
| What to build next or competitor context | `docs/BACKLOG.md`, `docs/COMPETITOR_RESEARCH.md`, then `/next-task` |

## Project snapshot

- Product: personal movie and TV tracker with ratings, reviews, comments,
  watchlist, diary, where-to-watch, tonight picker, curated lists, shares, and
  public `isPublic` profile/library/diary viewing at `/u/:uid`.
- Live site: https://entertainmentnow.netlify.app
- Repo: https://github.com/adarshkumbar/Entertainment-Now
- Frontend: React 18, Vite 4, TypeScript 6, SCSS, Redux Toolkit, dayjs.
- Localization: seven UI locales (`en`, `hi`, `ja`, `ko`, `zh`, `es`, `fr`) via
  the dependency-free layer in `src/i18n`; see `docs/LOCALIZATION.md`.
- Backend: Firebase Auth and Firestore; Netlify Functions for TMDB and AI
  proxying.
- Firebase project: `entertainmentnow-588ee`; Firestore database `(default)`.
- Netlify site: `entertainmentnow` (CLI-deployed, not Git-linked by default).
- Auth: email/password, Google, and GitHub. Users also get a public share page
  and a public profile viewer; `MOCK_AUTH` is local-dev only.
- Package manager: npm. Shell: Windows PowerShell.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server. |
| `npm run build` | Typecheck frontend + server and production frontend build. |
| `npm run lint` | ESLint on `src/` only (TypeScript/TSX). |
| `npm run test:tonight` | Node regression tests for Tonight picker logic. |
| `npm run test:rules` | Firestore rules tests against the emulator (needs Java). |
| `npm run deploy:rules` | Deploy `firestore.rules` and `firestore.indexes.json`. |
| `npx netlify-cli@latest dev --site entertainmentnow` | Local app plus functions. |
| `npx netlify-cli@latest deploy --build --prod --context production --site entertainmentnow` | Deploy production. |

The build must pass before a deploy. Do not run deploy commands without explicit
user approval.

## Architecture map

```text
src/pages/*                 route-level pages
src/components/*            UI components grouped by feature
src/components/profile/*    profile identity and section privacy modals
src/components/tvProgress/* TV episode progress and next-up UI
src/components/releaseCalendar/* release calendar panel embedded in Stats
src/components/tonight/*    Tonight picker container and presentational view
src/services/*              all Firestore reads/writes and domain logic
src/services/tvEpisodes.ts  cached TMDB TV details/season helpers
src/services/releaseCalendar.ts release events and .ics export
src/services/tonight.ts     deterministic Tonight picker scoring and filters
src/context/AuthContext.tsx auth state, user profile, migrations
src/context/WatchRegionContext.tsx region and "my services" state, reset on sign-out
src/hooks/*                 small reusable hooks
src/i18n/*                  locale state, detection, catalogs, t/tp helpers
src/utils/api.ts            client for /api/tmdb
src/utils/authErrors.ts     Firebase auth error copy
src/utils/firebaseConfig.ts Firebase app/auth/Firestore initialization
src/types/*                 shared frontend types and module declarations
tsconfig.json               frontend TypeScript config
tsconfig.server.json        server TypeScript config
netlify/functions/*         server endpoints
netlify/lib/*               server helpers
firestore.rules             security rules
firestore.indexes.json      composite indexes
rules-tests/run.mjs         emulator security tests
```

Routes are declared in `src/App.tsx` (including explicit `/movie/:id` and
`/tv/:id`); global navigation is `src/components/header/Header.tsx`. Check both
before adding a page.

The `/reviews` feed is public. Signed-in users can vote and comment; signed-out
users are prompted to sign in.

## Data-model summary

| Collection | Read access | Write access | Purpose |
| --- | --- | --- | --- |
| `users/{uid}` | owner or `isPublic == true` | owner | Profile, bio, per-section `visibility`, stats, migrations |
| `users/{uid}/library/{mediaKey}` | owner, or public profile when `visibility.library != false` | owner | Per-title watch state, rating, favorite, note, tags |
| `users/{uid}/diary/{entryId}` | owner, or public profile when `visibility.diary != false` | owner | Dated watch entries and review drafts |
| `users/{uid}/tvProgress/{mediaKey}` | owner only | owner | Per-show watched-episode map and count |
| `reviews/{reviewId}` | public | author only | Review documents and denormalized vote counts |
| `reviews/{reviewId}/comments/{commentId}` | public | comment author, or review author on cascade | Comments on a review |
| `reviews/{reviewId}/votes/{uid}` | owner only | voter, or review author on cascade | Per-user vote, value `1` or `-1` |
| `media/{mediaKey}` | public | deny client writes | Reserved aggregate/media docs |
| `media/{mediaKey}/comments/{commentId}` | public | author only | Title-level discussion threads |
| `lists/{listId}` | owner or `isPublic == true` | owner | Curated lists |
| `lists/{listId}/items/{mediaKey}` | follows list access | owner | Ordered list entries |
| `shares/{shareId}` | public | owner | Public top-10 snapshot, max 10 items |

Watch history (`watchedAt`, `lastWatchedAt`, `rewatchCount`) is derived from
diary entries, never set by `setRating` or `setStatus`. TV episode progress
lives only in owner-only `tvProgress` docs (`watchedEpisodes` sparse map plus
`watchedCount`) and does not create diary entries or watch dates. Public shares
use the deterministic id `share_${uid}` with `rank` on each item.

Canonical media identity uses `mediaKey`: `movie_<tmdbId>` or `tv_<tmdbId>`
(for example, `movie_550`). Use `src/services/media.ts`; never invent IDs.

## Security invariants

- `TMDB_TOKEN` and any AI key are server-only. Never put them in `VITE_*` or
  any client bundle.
- Never print, log, or commit `.env` values, tokens, cookies, or API keys.
- Public profile reads are allowed only when `users/{uid}.isPublic == true`.
- Library and diary are owner-only, or readable when the profile is public and
  the matching `users/{uid}.visibility` section is not `false` (missing keys
  default visible). Section flags hide profile tabs; reviews and public lists
  remain publicly readable.
- Lists are owner-only, or readable when `isPublic == true`.
- Reviews, review comments, media comments, and shares are public reads; writes
  require auth and ownership. Votes are owner-only; a review author may delete
  child votes/comments during cascade cleanup.
- Ratings are 0.5 to 10 in 0.5 steps.
- Profile `stats`, library/diary media identity, and diary `watchedOn`
  timestamps are validated on writes.
- Firestore clients must not write `media/{mediaKey}` aggregates.
- Deploy and token rotation require explicit approval.

## Conventions

- Keep all Firestore access in `src/services/*`; components should not call
  `getDocs`, `setDoc`, or `runTransaction` directly.
- Reuse existing components: `MovieCard`, `RatingStars`, `CommentThread`,
  `Img`, `ContentWrapper`, `SwitchTabs`, `VideoPopup`, `AddToListButton`,
  `TitleActions`, `WatchLogModal`.
- Match the existing dark cinematic SCSS theme and shared SCSS variables
  (`var(--pink)`, `var(--gradient)`). Avoid hard-coded colors when a variable
  exists.
- Use `dayjs` for dates and follow the formatting patterns already used in
  `ReviewCard` and `MyList`.
- Use `mediaKey` and `itemKey`/`normalizeMedia` from `src/services/media.ts` for
  TMDB/library identity.
- Frontend and Netlify Functions are TypeScript. Follow
  `.opencode/skills/typescript-migration/SKILL.md` for typing conventions; do
  not add `.js`/`.jsx` files under `src/`.
- Keep changes small and scoped. Do not refactor unrelated code.
- Do not add dependencies without approval.
- Do not add comments unless the surrounding code uses them.

## Definition of done

1. `npm run lint` passes.
2. `npm run build` passes (it includes the typecheck).
3. `npm run test:rules` passes if rules, indexes, services, votes, comments, or
   access control changed.
4. UI changes are manually checked at desktop and mobile widths, including
   loading, empty, error, and signed-out states.
5. `docs/BACKLOG.md` is updated. Completed task/spec markdown is removed or
   marked done, and relevant docs/specs are updated when behavior or data
   changes.
6. Do not commit or deploy unless the user explicitly asks.

## Gotchas

- The Netlify site is CLI-deployed. A Git push does not guarantee a deploy.
- `npm run lint` does not typecheck. `npm run build` does.
- TypeScript 6 is pinned for frontend/server because `@typescript-eslint` 8.x
  needs classic TypeScript's JS API; do not upgrade to TypeScript 7 native until
  ESLint support lands.
- `tsconfig.json` checks all of `src` with `strict: true` and no `allowJs`;
  `tsconfig.server.json` checks server code and `vite.config.ts`.
- `VITE_*` values are baked into the bundle. Changing them requires a redeploy.
- Netlify environment variable changes also require a redeploy.
- Firestore composite indexes must exist before queries run; a missing index
  fails with `failed-precondition`.
- Rules tests use the emulator and can print a connection error after the suite.
  Exit code `0` is success; remove generated `firestore-debug.log`.
- The TMDB proxy can be slow. Test the live endpoint or the browser network tab
  before assuming a code failure.
- There is no trusted server-side admin path for migrations. Use owner-scoped
  client migrations or a temporary, reviewed script.
- A production review from before vote tracking may lack `score`,
  `upvoteCount`, and `downvoteCount`. `migrateReviewVoteFields` backfills the
  signed-in owner's reviews; Popular omits any remaining unmigrated docs.

## Do not

- Do not expose secrets or add `VITE_` server secrets.
- Do not deploy, commit, or rotate production resources without approval.
- Do not rewrite Firestore rules without adding or updating emulator tests.
- Do not add heavy dependencies or a new state library.
- Do not store derived vote counts only in memory; keep them queryable.
- Do not use the old TMDB token; it must stay revoked.
