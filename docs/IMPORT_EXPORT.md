# Import / Export Specification

Backlog item: **#10 Import/export (Letterboxd-compatible CSV) - High**.

## Status (increment 3 shipped)

- `[x]` Increment 1 export: pure CSV/date/rating helpers live in
  `src/utils/csv.ts`; Firestore reads and file builders live in
  `src/services/exportData.ts`; `DataPortabilityModal`
  (`src/components/dataPortability/`) is reachable from the Library account menu.
- `[x]` Increment 2 import: pure parsing, normalization, validation, merging,
  and planning live in `src/services/importCsv.ts`; TMDB matching and Firestore
  execution live in `src/services/importData.ts`; `DataImportSection` inside
  `DataPortabilityModal` handles file selection, preview, progress/cancel, and
  results. Supports Letterboxd `watchlist.csv`, `watched.csv`, `ratings.csv`,
  `diary.csv`, and `reviews.csv` plus additive native `library.csv` and
  `diary.csv` import. Native additive round-trip and progress/cancel shipped
  with this increment.
- `[x]` Increment 3 polish: native replace mode with explicit destructive
  confirmation and manual ambiguous-match resolution with TMDB candidate
  pickers. Replacing a diary row can update an existing public review's
  content fields without resetting vote counters or deleting comments; a
  review-less native row does not remove an existing reviewed diary entry and
  is reported as a conflict instead.
- Files ship as separate CSV downloads and browser-side reads (no ZIP
  dependency). Native exports are lossless; Letterboxd-shaped exports are
  movie-only and warn above 1,000,000 bytes. ZIP packaging remains optional and
  requires explicit dependency approval.

## Goal

Let a signed-in user bring their movie history into Entertainment Now and take
their data out again without losing ratings, diary dates, reviews, watchlist
entries, or native notes/tags. Letterboxd exports are the primary switch path;
native exports must round-trip without duplicates.

## Non-goals

- No writes to `media/{mediaKey}`.
- No import/export of shares, list comments, votes, or other users' data.
- No server-side file upload; parsing and matching happen in the browser.
- No silent overwrites of newer edits already in the user's library or diary.
- Curated lists and Letterboxd's `lists/` folder are out of scope for the first
  increment.
- No direct TV Time or Trakt history import; Letterboxd's files are movie-only.

## Entry point and access

- Add a **Data import/export** action to the Library account menu, visible only
  when signed in.
- Use a modal or dedicated panel with `Import` and `Export` sections, consistent
  with the existing dark cinematic UI and loading/empty/error states.
- Signed-out users are sent to sign-in. All writes use the current user's uid
  and existing client services; no new backend endpoint is required.

## Export

Export the signed-in user's `library` and `diary` collections, with public review
text included where it corresponds to a diary entry.

### Native export files

Provide CSV downloads that preserve enough information for a lossless
re-import:

- `library.csv`: `mediaKey`, `mediaType`, `tmdbId`, `title`, `releaseDate`,
  `posterPath`, `voteAverage`, `status`, `rating`, `favorite`, `liked`, `note`,
  `tags`, `watchedAt`, `lastWatchedAt`, `rewatchCount`, `addedAt`, `updatedAt`.
- `diary.csv`: `entryId`, `mediaKey`, `mediaType`, `tmdbId`, `title`,
  `releaseDate`, `posterPath`, `voteAverage`, `watchedOn`, `rewatch`, `rating`,
  `review`, `containsSpoilers`, `tags`, `hasReview`, `reviewId`, `createdAt`,
  `updatedAt`.

Arrays are JSON-encoded inside the CSV cell; timestamps use ISO 8601 UTC; media
snapshots stay with each row so exported files are self-contained. Include public
review text in the diary export; private notes and tags remain only in the
native files.

The first increment can offer these as separate file downloads. Packaging them
into a ZIP is desirable, but adding a ZIP dependency requires explicit approval.
Keep the export service decoupled from the download mechanism so a ZIP wrapper
can be added later without changing the file contents.

### Letterboxd-compatible export

Offer Letterboxd import-format CSVs for **movie** rows only. TV rows remain in
the native exports. Use official import column names so the files can be sent
through Letterboxd's importer, and include `tmdbID` so Letterboxd can match films
exactly.

- `watchlist.csv`: `tmdbID`, `Title`, `Year` for movies with status `watchlist`.
- `diary.csv`: `tmdbID`, `Title`, `Year`, `Rating`, `WatchedDate`, `Rewatch`,
  `Review` for movie diary entries.
- `ratings.csv`: `tmdbID`, `Title`, `Year`, `Rating` for rated movies in the
  library.
- `watched.csv`: `tmdbID`, `Title`, `Year` for movie library entries with status
  `watched` that have no diary row. This preserves undated watches without
  inventing dates.

Mapping details:

- `Rating` uses Letterboxd's 0.5–5 star scale. The app's 0.5–10 scale has twice
  the resolution, so whole-number app ratings map exactly (for example app `7`
  becomes `3.5` stars), while half-point app ratings must be rounded to the
  nearest 0.5 star (ties round up) for the Letterboxd-shaped export. Disclose
  this rounding in the export UI. Native export stays lossless.
- `WatchedDate` uses `YYYY-MM-DD`. `Review` contains public review text only
  when a public review exists; `containsSpoilers` has no Letterboxd equivalent,
  so disclose that it is omitted.
- Never include private notes, private tags, email, or hidden-section data in
  Letterboxd-shaped files. Letterboxd tags are not exported from our private
  tags field; `Tags` is import-only.
- Use UTF-8 with a header row, RFC 4180 quoting, and `YYYY-MM-DD` dates.
- Letterboxd's importer enforces a **1 MB per-file limit**. Show a warning when
  a generated file exceeds it and point users to the native export or future
  splitting/ZIP support; automatic splitting is out of scope for increment 1.

## Import

Accept UTF-8 CSV files selected by the user. Support both native files from this
app and Letterboxd exports (`watched.csv`, `diary.csv`, `ratings.csv`,
`reviews.csv`, `watchlist.csv`). A user can select multiple files for one import
batch; a Letterboxd ZIP can be unpacked by the user until ZIP upload is approved.
Ignore Letterboxd files such as profile, comments, likes, deleted content, and
`lists/` in the first increment and say so in the UI.

### Parsing and validation

- Parse CSV in-browser with proper quoted-field support, including embedded
  commas, quotes, and newlines in review bodies. Accept an optional UTF-8 BOM,
  LF/CRLF line endings, RFC 4180 doubled quotes, and Letterboxd's documented
  backslash-escaped quotes inside quoted fields.
- Validate file size and row count before parsing (proposed limits: 10 MB per
  file and 20,000 rows per batch) and show a clear error when exceeded.
- Validate required columns per file type, dates, ratings, statuses, and field
  lengths before any write.
- Keep the pure parser and normalizer in a testable service/util module separate
  from UI components.
- Review bodies follow the existing 20,000-character limit; tags are trimmed,
  deduplicated, and capped at 10 per entry. Empty ratings remain `null`.

### Header compatibility

Letterboxd's official import format and its exported files use slightly
different headers. Accept aliases case-insensitively:

- `Title` or `Name`; `LetterboxdURI`, `Letterboxd URI`, or `url`.
- `WatchedDate` or `Watched Date` for the diary watch date.
- `tmdbID`, `Rating`, `Rating10`, `Rewatch`, `Tags`, `Review`, and `Date`.
- Exported `Date` is the date added/marked, not necessarily the watch date. Do
  not silently treat it as `watchedOn`; offer the existing confirmation before
  using it as a fallback when `WatchedDate`/`Watched Date` is absent.

### Mapping rules

- Letterboxd `Rating` is 0.5–5 in 0.5 steps; multiply by 2 to produce the app's
  0.5–10 scale. `Rating10` is an integer 1–10 and maps directly to the app
  scale. If both are present and non-empty, prefer `Rating10` and report the
  choice in the preview. Blank ratings are `null`.
- `Rewatch` accepts `true`/`false`, `yes`/`no`, and `1`/`0`
  (case-insensitive); blank means `false`.
- `WatchedDate` (or `Watched Date`) becomes the diary `watchedOn`. Interpret it
  as a calendar date using the existing diary date convention; do not shift the
  day through a timezone conversion. Letterboxd notes that its exported dates
  are in New Zealand time and may appear one day off in another timezone; show
  that note in the import preview.
- `watchlist.csv` rows become `library` entries with `status: "watchlist"`.
- `watched.csv` rows ensure a `library` entry with `status: "watched"`, but they
  do not create watch history. Only diary rows create
  `watchedAt`/`lastWatchedAt`/`rewatchCount`.
- `ratings.csv` rows ensure a `library` entry, set the rating, and ensure
  `status: "watched"` unless a stronger row in the same batch says otherwise.
  They do not create watch history.
- `diary.csv` rows create/update a diary entry and set `status: "watched"`.
  Watch history follows the normal service reconciliation rules. If a diary row
  has a public review body, create/update the corresponding public review.
- `reviews.csv` rows with a review body create/update a diary entry and public
  review when the row has a usable watch date. An undated review can use the
  `Date` fallback only after confirmation; otherwise report it as invalid so we
  do not invent a date.
- `Tags` (comma-delimited inside the CSV cell) import as the app's private diary
  tags. Letterboxd has no spoiler flag, so default `containsSpoilers` to `false`
  and disclose that in the preview.
- `Review` can contain HTML. Convert it to safe plain text (paragraph and line
  breaks preserved, tags stripped, common entities decoded, script/style content
  removed) and never inject raw HTML. Truncate to 20,000 characters and report
  truncation.
- Notes are never imported from Letterboxd files. Native files can restore
  native notes and fields.
- `Directors`, `LetterboxdURI`, and `imdbID` are not used for matching in the
  first increment; `tmdbID` is preferred when present, otherwise match by title
  and year. Imported rows never write to `media/{mediaKey}` and never overwrite
  public votes, comments, or list data.

### Cross-file merging

A Letterboxd export repeats the same film across `watched.csv`, `diary.csv`,
`ratings.csv`, `reviews.csv`, and `watchlist.csv`. Merge matched rows by
`mediaKey` within one batch before previewing and writing:

- Diary rows take precedence for diary fields and watch history.
- A diary rating wins when non-empty; otherwise `ratings.csv` can fill a missing
  rating. Differing non-empty ratings are reported as a conflict rather than
  silently overwritten.
- `watched.csv` and `ratings.csv` set `status: "watched"`; `watchlist.csv` only
  applies `status: "watchlist"` when the film has no watched, rated, or diary
  row in the batch.
- Multiple Letterboxd lines for the same film and `WatchedDate` are combined the
  way Letterboxd combines them. Report conflicts in the preview instead of
  guessing.

### TMDB matching

- Letterboxd rows with a valid `tmdbID` match the exact movie id. Skip fuzzy
  search, validate the id, and fetch `/movie/{id}` through the existing
  `/api/tmdb` client to populate the canonical media snapshot.
- Rows without `tmdbID` identify titles by `Name`/`Title` and `Year`. Resolve
  them through the existing `/api/tmdb` search endpoint via the existing client
  helper; do not call TMDB directly.
- Match movies only for Letterboxd files. Prefer an exact normalized title +
  year match; accept a year-less exact match only when unambiguous. Normalize
  case and surrounding whitespace; do not guess when titles only partially
  overlap.
- Use bounded concurrency with an in-memory cache per query and per `tmdbID` so
  repeated titles do not repeat requests.
- Rows with no match, an invalid id, or multiple equally good matches are
  reported as unmatched/ambiguous/invalid and are not written. Ambiguous rows
  expose their TMDB search candidates in the preview so the user can choose a
  match and re-analyze before confirming; unresolved rows are skipped rather
  than guessed.
- Native exports with `mediaKey`/`tmdbId` skip TMDB search and validate the
  canonical key shape instead.

### Idempotency and write safety

- Imports must be safe to run twice. Library docs use the canonical `mediaKey`,
  so repeated library/watchlist/rating writes are naturally idempotent.
- For imported diary rows, use `mediaKey` plus the local calendar `watchedOn`
  date as the natural key. Check the current diary query for an entry with that
  key before creating one. Identical existing entries are reported as already
  present; a same-key entry with different content is a conflict and is skipped
  by default. Re-importing the same file must create zero duplicate diary
  entries, library entries, reviews, or stat changes.
- Native rows carry `entryId`; match an existing native diary entry by that id
  first, then by the natural key. Do not overwrite a newer native edit unless
  the user explicitly chooses replace mode.
- Native replace mode updates matching existing library fields and native diary
  entries, merges existing public review content without touching vote counters
  or comments, and is blocked by an explicit destructive confirmation. A
  review-less row does not delete an existing reviewed diary entry; that case is
  reported as a conflict to protect votes and comments. Letterboxd conflicts
  continue to skip.
- Preference when an equivalent entry exists: skip it and report it as already
  present. Native round-trip imports may update only empty/missing fields unless
  the user explicitly chooses replace mode.
- Keep all Firestore writes in `src/services/*` (a dedicated import/export
  service is preferred), reuse service helpers for library/diary/review writes
  where possible, and refresh profile stats once at the end of a batch rather
  than once per row.
- Process in bounded batches to stay under Firestore batch limits and avoid
  blocking the UI; show progress and support cancellation between batches.
- Confirm destructive replace-mode imports before writing. The default is
  additive/merge-only.

### Preview report

Before committing an import, show:

- counts of rows found, merged, matched, will-import, already-present,
  existing entries to overwrite, conflicts, unmatched, ambiguous, and invalid;
- file names and detected file types, including ignored unsupported files;
- a compact sample of resolved matches;
- disclosure of Letterboxd limitations (rating scale, missing spoiler flag, NZ
  date caveat, HTML stripped to text);
- a native-only replace-mode toggle and explicit confirmation before destructive
  writes;
- expandable lists of conflict/unmatched/ambiguous/invalid rows with reasons and
  TMDB candidate pickers for ambiguous rows.

The confirm button is disabled when there is nothing importable. After the run,
show a summary with counts and a way to dismiss or retry failed writes.

## Data, rules, and indexes

- No new collections or fields are required; imports write the existing
  `library`, `diary`, and `reviews` shapes.
- No new Firestore composite indexes are expected; existing owner-scoped
  subscriptions already cover export and duplicate checks.
- No rules changes are expected. Reuse existing owner-only write paths and do not
  add public-facing views that render private notes or tags. If an implementation
  needs a new field, update `firestore.rules`, `firestore.indexes.json`,
  `docs/DATA_MODEL.md`, and `rules-tests/run.mjs` together and run
  `npm run test:rules`.

## Acceptance criteria

- Signed-in users can export library and diary data and re-import native files
  without creating duplicate entries or reviews.
- Letterboxd `watchlist.csv`, `diary.csv`, `ratings.csv`, `reviews.csv`, and
  `watched.csv` import with the mappings above, including official import
  headers, export-style header aliases, `tmdbID` exact matching, rating
  conversion, tags, rewatch flags, and HTML review conversion.
- Repeated films across Letterboxd files are merged by `mediaKey`; conflicting
  rows are reported and not silently overwritten.
- Re-running the same import is idempotent; existing newer edits are not
  overwritten in default mode.
- Unmatched, ambiguous, conflict, and invalid rows are reported with reasons and
  are not written; matched rows show a preview before confirmation.
- Empty, malformed, oversized, signed-out, loading, partial-failure, and success
  states are handled at desktop and mobile widths.
- No secrets, `media/{mediaKey}` writes, or server uploads are introduced.
- `npm run lint` and `npm run build` pass; `npm run test:rules` is run if rules or
  data access change.

## Suggested delivery increments

1. **Export + CSV utilities:** native CSV export downloads, Letterboxd-shaped
   export with rating rounding and 1 MB warnings, pure CSV/date/rating helpers,
   and the account-menu entry point.
2. **Letterboxd import:** multi-file parsing, cross-file merging, `tmdbID` and
   title/year matching with bounded concurrency, preview report, idempotent
   additive writes, additive native round-trip, and progress/cancel handling.
3. **Replace mode + polish:** native replace-mode confirmation, manual ambiguous
   TMDB match resolution, and optional ZIP packaging if a dependency is
   approved. Native replace mode and manual resolution shipped; ZIP packaging
   remains optional pending approval.

## Open questions

- Approve a small ZIP dependency for one-click export/import, or ship separate
  CSV downloads and manual ZIP extraction first?
- Do we want a spoiler prompt for imported Letterboxd reviews, or is defaulting
  to `false` with disclosure sufficient?
- If users hit the 1 MB importer limit on large Letterboxd-shaped exports, should
  a later increment add automatic splitting or prioritize ZIP support?
- Should TV watch history from other apps use a separate mapping in a later
  increment? Letterboxd exports are movie-only; TV Time and Trakt imports need a
  separate episode-level design.
