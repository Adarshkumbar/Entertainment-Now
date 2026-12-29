# Data Model

Firestore database `(default)` in project `entertainmentnow-588ee`.

## Media identity

Every media reference uses a canonical `mediaKey`:

```text
movie_550
tv_1399
```

Build it with `itemKey(mediaType, tmdbId)` from `src/services/media.ts`. The same
key is used for library document IDs, review `mediaKey` fields, and list item
document IDs.

`normalizeMedia` stores this snapshot shape:

| Field | Type | Notes |
| --- | --- | --- |
| `mediaType` | string | `movie` or `tv`. |
| `tmdbId` | number | TMDB id. |
| `title` | string | Movie title or TV name. |
| `posterPath` | string | TMDB poster path. |
| `voteAverage` | number/null | TMDB average at write time. |
| `releaseDate` | string | Movie release date or TV first air date. |

Ratings are `0.5` to `10` in `0.5` steps. `null` means unrated.

## Collections

### `users/{uid}`

Profile, visibility, and denormalized stats.

| Field | Type | Notes |
| --- | --- | --- |
| `uid` | string | Firebase Auth uid. |
| `displayName` | string | Cached author name. |
| `photoURL` | string | Cached avatar. |
| `bio` | string | Public profile bio. |
| `isPublic` | boolean | Gates public profile reads and public library/diary access. |
| `visibility` | map | Per-section public profile switches: `library`, `diary`, `reviews`, `lists` (booleans; missing keys default `true`; unknown keys rejected). |
| `stats` | map | `watchlist`, `watched`, `favorites`, `ratings`, `reviews`, `lists`; validated int fields on owner writes. |
| `migrations` | map | Example: `{ listToLibrary: true }`. |
| `createdAt` | timestamp | Creation time. |
| `updatedAt` | timestamp | Last profile or stats update. |

Read: owner, or any reader when `isPublic == true`. The public profile document
still exposes identity and aggregate `stats`; `visibility` controls profile tabs
and library/diary reads.
Write: owner only.

### `users/{uid}/library/{mediaKey}`

Per-title watch state. The document id is the `mediaKey`.

| Field | Type | Notes |
| --- | --- | --- |
| media snapshot | fields | `mediaType`, `tmdbId`, `title`, `posterPath`, `voteAverage`, `releaseDate`. |
| `status` | string/null | `watchlist`, `watching`, `watched`, `dropped`, or `null`. |
| `favorite` | boolean | Favorite flag. |
| `liked` | boolean | Like flag. |
| `rating` | number/null | 0.5-10 half steps. |
| `ratedAt` | timestamp/null | Last rating time. |
| `watchedAt` | timestamp/null | First diary watch time; never set by rating/status changes. |
| `lastWatchedAt` | timestamp/null | Most recent diary watch time. |
| `rewatchCount` | number | Derived from diary entries with `rewatch == true`. |
| `note` | string | Private note, truncated to 2000 chars in `library.js`. |
| `tags` | array | Up to 10 strings. |
| `addedAt` | timestamp | First added to library. |
| `updatedAt` | timestamp | Last change. |

Read: owner, or public profile readers when `visibility.library != false`.
Write: owner only.

### `users/{uid}/diary/{entryId}`

Dated watch entry. A review uses the same id as its diary entry.

| Field | Type | Notes |
| --- | --- | --- |
| media snapshot | fields | Canonical snapshot plus `mediaKey`. |
| `watchedOn` | timestamp | User-selected watch date; required timestamp on create/update. |
| `rewatch` | boolean | Whether this was a rewatch. |
| `rating` | number/null | 0.5-10 half steps. |
| `review` | string | Review draft/body, max 20000 chars. |
| `containsSpoilers` | boolean | Spoiler flag. |
| `tags` | array | Up to 10 strings. |
| `hasReview` | boolean | True when `review` is non-empty. |
| `reviewId` | string/null | Same as `entryId` when a public review exists. |
| `createdAt` | timestamp | Creation time. |
| `updatedAt` | timestamp | Last change. |

Read: owner, or public profile readers when `visibility.diary != false`.
Write: owner only.

### `reviews/{reviewId}`

Public review. `reviewId` equals the diary `entryId`.

| Field | Type | Notes |
| --- | --- | --- |
| `entryId` | string | Diary entry id. |
| `uid` | string | Author uid. |
| `author` | map | `{ displayName, photoURL }`. |
| media snapshot | fields | Includes `mediaKey`. |
| `rating` | number/null | Rating at review time. |
| `body` | string | Review text, max 20000 chars. |
| `containsSpoilers` | boolean | Spoiler flag. |
| `createdAt` | timestamp | Creation time. |
| `updatedAt` | timestamp | Last change. |
| `upvoteCount` | number | Denormalized; missing on legacy docs until backfilled. |
| `downvoteCount` | number | Denormalized; missing on legacy docs until backfilled. |
| `score` | number | `upvoteCount - downvoteCount`; drives Popular. |

Read: public. Content writes: author only. Vote counters: auth users through the
vote transaction, validated against the vote delta. `visibility.reviews` only
hides the profile tab; published reviews remain public in the feed and on title
pages.

### `reviews/{reviewId}/votes/{uid}`

One vote per user per review.

| Field | Type | Notes |
| --- | --- | --- |
| `uid` | string | Voter uid; must equal the document id. |
| `value` | number | `1` upvote or `-1` downvote. |
| `createdAt` | timestamp | First vote time. |
| `updatedAt` | timestamp | Last change. |

Read: voter only. Create/update/delete: voter only (or review author deleting
during cascade cleanup), with parent review counters changed by the exact vote
delta in the same transaction.

### `reviews/{reviewId}/comments/{commentId}`

Review comments and one-level replies.

| Field | Type | Notes |
| --- | --- | --- |
| `uid` | string | Comment author. |
| `author` | map | `{ displayName, photoURL }`. |
| `body` | string | Max 5000 chars. |
| `containsSpoilers` | boolean | Spoiler flag. |
| `parentId` | string/null | Top-level parent for a reply. |
| `createdAt` | timestamp | Creation time. |
| `updatedAt` | timestamp | Last change. |

Read: public. Create: signed-in author. Update/delete: comment author only, or
the parent review author deleting during cascade cleanup.

### `media/{mediaKey}` and `media/{mediaKey}/comments/{commentId}`

Reserved aggregate/media documents. `media` documents are public reads and deny
all client writes. Title-level comments use the same comment shape as review
comments and are publicly readable.

### `lists/{listId}`

Curated list.

| Field | Type | Notes |
| --- | --- | --- |
| `uid` | string | Owner uid. |
| `owner` | map | `{ displayName, photoURL }`. |
| `title` | string | Max 120 chars. |
| `description` | string | Max 2000 chars. |
| `isPublic` | boolean | Public read switch. |
| `isRanked` | boolean | Ranked vs unordered. |
| `itemCount` | number | Denormalized count. |
| `coverPosterPath` | string | First/cover poster path. |
| `createdAt` | timestamp | Creation time. |
| `updatedAt` | timestamp | Last change. |

Read: owner or `isPublic == true`. Write: owner only. `visibility.lists` only
hides the profile tab; individually public lists remain readable from Discover
and direct links.

### `lists/{listId}/items/{mediaKey}`

Ordered list entry.

| Field | Type | Notes |
| --- | --- | --- |
| media snapshot | fields | Includes `mediaKey`. |
| `order` | number | Sort order. |
| `note` | string | Max 500 chars. |
| `addedAt` | timestamp | Added time. |
| `updatedAt` | timestamp | Last change. |

Read: follows list access. Write: list owner only.

### `shares/{shareId}`

Public top-10 snapshot. Items are embedded, not a subcollection. The share id is
deterministic (`share_${uid}`), so updates keep the same link and delete revokes
it.

| Field | Type | Notes |
| --- | --- | --- |
| `ownerUid` | string | Owner uid. |
| `items` | array | Up to 10 media snapshots, each with `rank` (1-10). |
| `createdAt` | timestamp | Creation time. |
| `updatedAt` | timestamp | Last publish time. |

Read: public. Create/update/delete: owner only.

## Indexes

Current composite indexes in `firestore.indexes.json`:

| Collection | Fields |
| --- | --- |
| `library` | `status` ASC, `addedAt` DESC |
| `library` | `status` ASC, `updatedAt` DESC |
| `library` | `favorite` ASC, `updatedAt` DESC |
| `library` | `rating` DESC, `updatedAt` DESC |
| `reviews` | `uid` ASC, `createdAt` DESC |
| `reviews` | `mediaKey` ASC, `createdAt` DESC |
| `reviews` | `score` DESC, `createdAt` DESC |
| `lists` | `uid` ASC, `updatedAt` DESC |
| `lists` | `isPublic` ASC, `updatedAt` DESC |
| `lists` | `uid` ASC, `isPublic` ASC, `updatedAt` DESC |

## Query patterns

| Use case | Query |
| --- | --- |
| All library entries | `library` order by `updatedAt` DESC |
| Watchlist | `library` where `status == "watchlist"` order by `addedAt` DESC |
| Status tabs | `library` where `status == "watching" / "watched" / "dropped"` (index available; My List filters client-side) |
| Favorites | `library` where `favorite == true` order by `updatedAt` DESC (index available; UI currently filters client-side) |
| Top rated | `library` where `rating >= 0.5` order by `rating` DESC, `updatedAt` DESC (index available; UI currently filters client-side) |
| User reviews | `reviews` where `uid == uid` order by `createdAt` DESC |
| Public lists for a profile | `lists` where `uid == uid` and `isPublic == true` order by `updatedAt` DESC |
| Reviews for a title | `reviews` where `mediaKey == key` order by `createdAt` DESC |
| Recent feed | `reviews` order by `createdAt` DESC |
| Popular feed | `reviews` order by `score` DESC, `createdAt` DESC |

## Migrations and backfills

- `ensureProfile` backfills missing `visibility` sections with `true` so legacy
  public profiles keep their library/diary readable.
- `migrateLegacyList` moves `users/{uid}/list` documents into
  `users/{uid}/library` and sets `migrations.listToLibrary`.
- Existing reviews created before vote tracking lack `upvoteCount`,
  `downvoteCount`, and `score`. `migrateReviewVoteFields` backfills the signed-in
  owner's reviews from the stored counters, deriving `score` from
  `upvoteCount - downvoteCount`. Votes are owner-only, so clients cannot
  enumerate `reviews/{id}/votes/*`; rules derive `oldScore()` from counters when
  `score` is missing so non-author votes on legacy reviews preserve counters.
- There is no trusted server-side admin path. Use owner-scoped client
  migrations or a temporary reviewed script.

## Consistency behavior

All existing-feature gaps G1-G14 in `docs/BACKLOG.md` are fixed:

- `addWatchEntry`, `updateWatchEntry`, and `deleteWatchEntry` reconcile
  `watchedAt`, `lastWatchedAt`, and `rewatchCount` on
  `users/{uid}/library/{mediaKey}` from remaining diary entries in a transaction,
  clear `status: "watched"` when no entries remain, and call `refreshStats`.
  `setRating` and `setStatus` never set watch-history fields directly.
- Deleting `reviews/{reviewId}` or clearing its body first deletes its `comments`
  and `votes` subcollections in chunks of 450 while the parent review exists.
- `users/{uid}.stats` is validated on owner writes; treat it as a denormalized
  cache recomputable from library/diary data via `refreshStats`.

## Security rules

Rules live in `firestore.rules`. Tests live in `rules-tests/run.mjs`; run
`npm run test:rules`.

Key checks:

- Owner: `request.auth.uid == uid`.
- Public profile: `get(users/{uid}).data.isPublic == true`.
- Section visibility: library/diary reads also require
  `get(users/{uid}).data.get('visibility', {}).get(section, true) != false`
  via `canReadSection`; `visibility` writes accept only the four section keys
  with boolean values.
- Public list: `resource.data.isPublic == true`.
- Ratings: number, 0.5-10, half steps.
- Media: `mediaType` is `movie` or `tv`; `tmdbId` is an integer; library/diary
  updates preserve media identity.
- Diary: `watchedOn` is a timestamp; `rewatch` is a boolean.
- Profile: `stats` is a map of six integer counters.
- Votes: owner-only docs with `value` of `1` or `-1`, deletable by the parent
  review author during cascade cleanup; review counter deltas are validated with
  `get()`, `getAfter()`, `exists()`, and `existsAfter()`.
