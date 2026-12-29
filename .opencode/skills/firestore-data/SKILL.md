---
name: firestore-data
description: >-
  Use when changing Entertainment Now Firestore behavior: security rules,
  composite indexes, src/services, auth profiles, library/watchlist, diary,
  reviews, review votes, comments, lists, shares, public visibility, or
  migrations. Triggers: firestore.rules, firestore.indexes.json, rules-tests,
   mediaKey, review vote, upvote, downvote, comment, library, diary, backfill,
   cascade, share, validStats, watchedOn.
---

# Firestore Data Workflow

Read `AGENTS.md`, then `docs/DATA_MODEL.md` and inspect the relevant service.

## Invariants

- Canonical media identity is `movie_<tmdbId>` or `tv_<tmdbId>` via
  `src/services/media.ts` (`itemKey`). Never invent a different id.
- Ratings are `0.5` to `10` in `0.5` steps.
- Watch history (`watchedAt`, `lastWatchedAt`, `rewatchCount`) is derived from
  diary entries, never set directly by `setRating` or `setStatus`.
- `users/{uid}.isPublic == true` is the only way another user can read a
  profile. Library and diary docs additionally require the matching
  `users/{uid}.visibility` section (`library`/`diary`) to not be `false`
  (`canReadSection`); missing keys default visible. `visibility.reviews` and
  `visibility.lists` only hide profile tabs; published reviews and public lists
  stay publicly readable.
- Writes to library, diary, lists, shares, and votes are owner-only; reads are
  owner-only or public where allowed (`isPublic` profiles with visible sections,
  public lists, shares).
- Reviews, review comments, and media comments are publicly readable; writes
  require auth and ownership. A review author can delete child votes/comments
  during cascade cleanup while the parent still exists.
- Profile `stats`, `visibility` (only `library`, `diary`, `reviews`, `lists`
  booleans), library/diary media identity, and diary `watchedOn` timestamps are
  validated on writes. Public shares use deterministic `share_${uid}` with
  `rank` on each item. `ensureProfile` backfills visibility defaults for legacy
  profiles.
- Clients never write `media/{mediaKey}` aggregate documents.
- Keep all reads/writes in `src/services/*`; components call services only.

## Where things live

| Concern | Files |
| --- | --- |
| Rules | `firestore.rules` |
| Indexes | `firestore.indexes.json` |
| Emulator tests | `rules-tests/run.mjs`, `npm run test:rules` |
| Domain reads/writes | `src/services/library.ts`, `reviews.ts`, `lists.ts`, `users.ts`, `myList.ts` |
| Auth/profile and migrations | `src/context/AuthContext.jsx` |
| Profile visibility UI | `src/components/profile/PrivacySettingsModal.jsx`, `src/pages/profile/PublicProfile.jsx` |
| Media types and keys | `src/services/media.ts`, `src/types/domain.ts` |

## Change workflow

1. Identify the collections, fields, and query shapes affected.
2. Update the service layer first; keep component changes thin.
3. Update `firestore.rules` for every new read/write path.
4. Add every composite query to `firestore.indexes.json`.
5. Add emulator coverage in `rules-tests/run.mjs` for owner, stranger, anon,
   and invalid payloads.
6. Run `npm run test:rules`.
7. Run `npm run lint` and `npm run build`.
8. Deploy rules/indexes only with explicit approval.

## Review votes

- Vote document: `reviews/{reviewId}/votes/{uid}` with `uid`, `value` (`1` or
  `-1`), `createdAt`, and `updatedAt`.
- Review document keeps `upvoteCount`, `downvoteCount`, and `score`
  (`upvoteCount - downvoteCount`) so Popular is queryable.
- `castVote` and `removeVote` in `src/services/reviews.ts` use a transaction:
  read the prior vote, update or create/delete the vote, then adjust counters by
  the exact delta.
- Rules validate the counter delta with `get()`, `getAfter()`, `exists()`, and
  `existsAfter()`. Do not ship client-writable counters without delta
  validation.
- Popular index: `score` descending, then `createdAt` descending.
- `migrateReviewVoteFields` backfills missing or inconsistent `score` for the
  signed-in owner's reviews from stored `upvoteCount`/`downvoteCount`.
- Votes are owner-only, so clients cannot enumerate all votes on a review.
  `oldScore()` falls back to `upvoteCount - downvoteCount` when `score` is
  missing so non-author votes on legacy nonzero-counter reviews preserve
  counters; the author-only legacy backfill path allows nonzero counters only
  when they remain unchanged and `score` equals their difference.

## Emulator test notes

- Baseline is 57 passing tests (52 before profile visibility coverage).
- Use `assertSucceeds` and `assertFails` for each access path.
- Cover anonymous reads, owner reads/writes, other-user reads/writes, invalid
  ratings, invalid vote values, bad counter deltas, every `isPublic` x section
  visibility combination, legacy visibility fallback, and the public profile
  lists query/index.
- The emulator can print a connection warning after the suite. Trust the exit
  code; remove `firestore-debug.log` afterwards.

## Common failures

- `failed-precondition`: missing composite index. Add it and deploy with
  approval, or test against the emulator.
- `permission-denied`: rules do not match the query shape. Remember that
  Firestore evaluates rules per document and a list query must be provably safe.
- Missing public-profile check: reading a library requires joining the owner's
  `users/{uid}.isPublic` and matching `visibility` section in the rule.
- Public profile lists query: `where uid ==`, `where isPublic == true`,
  `orderBy updatedAt desc` needs the `uid`+`isPublic`+`updatedAt` index.
- Backfill gaps: old documents may lack newly introduced fields. Query with a
  fallback or migrate before relying on ordering.
- Legacy vote migration: `migrateReviewVoteFields` backfills the signed-in
  owner's reviews; rules derive `oldScore()` from counters when `score` is
  missing so non-author votes on legacy nonzero-counter reviews work.
- Cross-collection consistency: diary writes reconcile
  `users/{uid}/library/{mediaKey}` (`addWatchEntry`, `updateWatchEntry`,
  `deleteWatchEntry`). Edit/delete pre-query matching diary document refs and
  re-read them inside the transaction with the entry, review, and library docs;
  Web SDK transactions do not support `transaction.get(query(...))`. Deleting a
  review or clearing its body calls
  `deleteReviewChildren`/`deleteReviewWithChildren` to remove `votes/*` and
  `comments/*` in chunks of 450 while the parent exists.

## Do not

- Do not broaden rules to make a query pass.
- Do not add a new collection without rules tests.
- Do not write vote counts only in client memory.
- Do not run `npm run deploy:rules` without approval.
