import {
  collection,
  doc,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import type {
  AuthUserLike,
  RequiredMediaSnapshot,
} from "../types/domain";
import { fetchDataFromApi } from "../utils/api";
import { authorSnapshot } from "./media";
import { getExportData } from "./exportData";
import { refreshStats } from "./users";
import {
  buildImportPlan,
  normalizeImportRows,
  parseImportFiles,
  type ImportCandidate,
  type ImportIssue,
  type ImportNotes,
  type ImportPlan,
  type ImportReason,
  type ImportSourceFile,
  type MatchedImportRow,
  type NormalizedImportRow,
} from "./importCsv";

const MATCH_CONCURRENCY = 6;
const BATCH_OPERATION_LIMIT = 450;

export type ImportSearchCandidate = ImportCandidate;

export interface ImportMatchCache {
  moviesById: Map<number, RequiredMediaSnapshot | null>;
  searchesByKey: Map<string, ImportSearchCandidate[]>;
  pendingMovies: Map<number, Promise<RequiredMediaSnapshot | null>>;
  pendingSearches: Map<string, Promise<ImportSearchCandidate[]>>;
}

export const createImportMatchCache = (): ImportMatchCache => ({
  moviesById: new Map(),
  searchesByKey: new Map(),
  pendingMovies: new Map(),
  pendingSearches: new Map(),
});

export interface AnalyzeImportOptions {
  useDateFallback?: boolean;
  cache?: ImportMatchCache;
  replaceExisting?: boolean;
  resolutions?: Record<string, number>;
}

export interface ImportProgress {
  completedItems: number;
  totalItems: number;
}

export interface ExecuteImportOptions {
  signal?: AbortSignal;
  onProgress?: (progress: ImportProgress) => void;
  onlyItemIndexes?: number[];
}

export interface ImportExecutionResult {
  attemptedItems: number;
  writtenItems: number;
  writtenLibrary: number;
  writtenDiary: number;
  writtenReviews: number;
  failedItemIndexes: number[];
  cancelled: boolean;
}

interface TmdbMovieResponse {
  id?: number | string;
  title?: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
  vote_average?: number | string | null;
}

interface TmdbSearchResponse {
  results?: TmdbMovieResponse[];
}

type MatchOutcome =
  | { ok: true; row: MatchedImportRow }
  | { ok: false; issue: ImportIssue };

const EMPTY_NOTES = (): ImportNotes => ({
  hasLetterboxd: false,
  hasNative: false,
  rating10Chosen: 0,
  truncatedReviews: 0,
  dateFallbackAvailable: 0,
  dateFallbackUsed: 0,
});

const normalizeTitle = (value: string): string =>
  String(value || "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const normalizeTmdbId = (value: unknown): number | null => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 && id <= 2000000000 ? id : null;
};

const finiteNumberOrNull = (value: unknown): number | null => {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const toCandidate = (
  raw: TmdbMovieResponse,
  fallbackId?: number
): ImportSearchCandidate | null => {
  const tmdbId = normalizeTmdbId(raw.id ?? fallbackId);
  if (tmdbId == null) return null;
  return {
    tmdbId,
    title: String(raw.title || ""),
    originalTitle: String(raw.original_title || ""),
    releaseDate: String(raw.release_date || ""),
    posterPath: String(raw.poster_path || ""),
    voteAverage: finiteNumberOrNull(raw.vote_average),
  };
};

const candidateToSnapshot = (
  candidate: ImportSearchCandidate
): RequiredMediaSnapshot => ({
  mediaType: "movie",
  tmdbId: candidate.tmdbId,
  title: candidate.title || candidate.originalTitle,
  posterPath: candidate.posterPath,
  releaseDate: candidate.releaseDate,
  voteAverage: candidate.voteAverage,
});

const loadMovieById = (
  tmdbId: number,
  cache: ImportMatchCache
): Promise<RequiredMediaSnapshot | null> => {
  if (cache.moviesById.has(tmdbId)) {
    return Promise.resolve(cache.moviesById.get(tmdbId) ?? null);
  }
  const pending = cache.pendingMovies.get(tmdbId);
  if (pending) return pending;

  const request = fetchDataFromApi<TmdbMovieResponse>(`/movie/${tmdbId}`)
    .then((raw) => {
      const candidate = toCandidate(raw, tmdbId);
      const snapshot =
        candidate && candidate.tmdbId === tmdbId
          ? candidateToSnapshot(candidate)
          : null;
      cache.moviesById.set(tmdbId, snapshot);
      return snapshot;
    })
    .finally(() => {
      cache.pendingMovies.delete(tmdbId);
    });
  cache.pendingMovies.set(tmdbId, request);
  return request;
};

const loadMovieSearch = (
  title: string,
  year: number | null,
  cache: ImportMatchCache
): Promise<ImportSearchCandidate[]> => {
  const key = `${normalizeTitle(title)}|${year ?? ""}`;
  const cached = cache.searchesByKey.get(key);
  if (cached) return Promise.resolve(cached);
  const pending = cache.pendingSearches.get(key);
  if (pending) return pending;

  const request = fetchDataFromApi<TmdbSearchResponse>("/search/movie", {
    query: title.trim().slice(0, 200),
    ...(year != null ? { year } : {}),
    include_adult: false,
  })
    .then((response) => {
      const seen = new Set<number>();
      const candidates: ImportSearchCandidate[] = [];
      for (const raw of response.results ?? []) {
        const candidate = toCandidate(raw);
        if (!candidate || seen.has(candidate.tmdbId)) continue;
        seen.add(candidate.tmdbId);
        candidates.push(candidate);
      }
      cache.searchesByKey.set(key, candidates);
      return candidates;
    })
    .finally(() => {
      cache.pendingSearches.delete(key);
    });
  cache.pendingSearches.set(key, request);
  return request;
};

const releaseYearOf = (releaseDate: string): number | null => {
  const match = String(releaseDate || "").match(/^(\d{4})/);
  return match ? Number(match[1]) : null;
};

const titleMatchesRow = (
  candidate: ImportSearchCandidate,
  normalizedTitle: string
): boolean =>
  normalizeTitle(candidate.title) === normalizedTitle ||
  normalizeTitle(candidate.originalTitle) === normalizedTitle;

const chooseCandidate = (
  candidates: ImportSearchCandidate[],
  title: string,
  year: number | null
): {
  candidate?: ImportSearchCandidate;
  reason?: "unmatched" | "ambiguous";
  candidates?: ImportSearchCandidate[];
} => {
  const normalized = normalizeTitle(title);
  const exact = candidates.filter((candidate) =>
    titleMatchesRow(candidate, normalized)
  );
  if (!exact.length) return { reason: "unmatched" };

  if (year != null) {
    const dated = exact.filter(
      (candidate) => releaseYearOf(candidate.releaseDate) === year
    );
    if (dated.length === 1) return { candidate: dated[0] };
    if (dated.length > 1) {
      return { reason: "ambiguous", candidates: dated };
    }
    if (
      exact.length === 1 &&
      releaseYearOf(exact[0].releaseDate) == null
    ) {
      return { candidate: exact[0] };
    }
    return { reason: "unmatched" };
  }

  if (exact.length === 1) return { candidate: exact[0] };
  return { reason: "ambiguous", candidates: exact };
};

const rowIssue = (
  row: NormalizedImportRow,
  reason: ImportReason,
  detail?: string
): ImportIssue => ({
  reason,
  detail,
  refs: [{ fileName: row.fileName, rowNumber: row.rowNumber }],
  title:
    row.title ||
    (row.tmdbId != null ? `TMDB ${row.tmdbId}` : "Untitled"),
  year: row.year,
});

const rowResolutionKey = (row: NormalizedImportRow): string =>
  `${row.fileName}::${row.rowNumber}::${row.kind}::${normalizeTitle(
    row.title
  )}::${row.year ?? ""}`;

const matchLetterboxdRow = async (
  row: NormalizedImportRow,
  cache: ImportMatchCache,
  resolutions?: Record<string, number>
): Promise<MatchOutcome> => {
  const selectedTmdbId = normalizeTmdbId(resolutions?.[rowResolutionKey(row)]);
  if (selectedTmdbId != null) {
    try {
      const movie = await loadMovieById(selectedTmdbId, cache);
      if (!movie) {
        return {
          ok: false,
          issue: rowIssue(row, "unmatched", `TMDB ${selectedTmdbId}`),
        };
      }
      return { ok: true, row: { ...row, media: movie } };
    } catch (error) {
      return {
        ok: false,
        issue: rowIssue(
          row,
          "lookupFailed",
          error instanceof Error ? error.message : undefined
        ),
      };
    }
  }

  if (row.tmdbId != null) {
    try {
      const movie = await loadMovieById(row.tmdbId, cache);
      if (!movie) {
        return {
          ok: false,
          issue: rowIssue(row, "unmatched", `TMDB ${row.tmdbId}`),
        };
      }
      return { ok: true, row: { ...row, media: movie } };
    } catch (error) {
      return {
        ok: false,
        issue: rowIssue(
          row,
          "lookupFailed",
          error instanceof Error ? error.message : undefined
        ),
      };
    }
  }

  try {
    const candidates = await loadMovieSearch(row.title, row.year, cache);
    const choice = chooseCandidate(candidates, row.title, row.year);
    if (!choice.candidate) {
      const issue = rowIssue(row, choice.reason ?? "unmatched");
      if (choice.reason === "ambiguous") {
        issue.resolutionKey = rowResolutionKey(row);
        issue.candidates = choice.candidates ?? candidates;
      }
      return { ok: false, issue };
    }
    return {
      ok: true,
      row: { ...row, media: candidateToSnapshot(choice.candidate) },
    };
  } catch (error) {
    return {
      ok: false,
      issue: rowIssue(
        row,
        "lookupFailed",
        error instanceof Error ? error.message : undefined
      ),
    };
  }
};

const matchRows = async (
  rows: NormalizedImportRow[],
  cache: ImportMatchCache,
  resolutions?: Record<string, number>
): Promise<MatchOutcome[]> => {
  const outcomes: Array<MatchOutcome | undefined> = new Array(rows.length);
  let cursor = 0;

  const worker = async () => {
    while (cursor < rows.length) {
      const index = cursor;
      cursor += 1;
      const row = rows[index];
      if (row.nativeSnapshot) {
        outcomes[index] = {
          ok: true,
          row: { ...row, media: row.nativeSnapshot },
        };
      } else {
        outcomes[index] = await matchLetterboxdRow(row, cache, resolutions);
      }
    }
  };

  const workerCount = Math.min(MATCH_CONCURRENCY, rows.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return outcomes.filter((outcome): outcome is MatchOutcome => Boolean(outcome));
};

export const analyzeImport = async (
  uid: string | null | undefined,
  sources: ImportSourceFile[],
  options: AnalyzeImportOptions = {}
): Promise<ImportPlan> => {
  if (!uid) {
    throw new Error("A signed-in user is required to import data.");
  }
  const cache = options.cache ?? createImportMatchCache();
  const parsed = parseImportFiles(sources);
  const generateId = () => doc(collection(db, "users", uid, "diary")).id;

  if (parsed.fatalError) {
    return buildImportPlan({
      rowsFound: parsed.totalRows,
      matchedRows: [],
      invalidIssues: parsed.invalidIssues,
      unmatchedIssues: [],
      ambiguousIssues: [],
      existingLibrary: [],
      existingDiary: [],
      notes: EMPTY_NOTES(),
      generateId,
      fileSummaries: parsed.fileSummaries,
      fatalError: parsed.fatalError,
      replaceExisting: options.replaceExisting,
    });
  }

  const normalized = normalizeImportRows(parsed.files, {
    useDateFallback: options.useDateFallback,
  });

  const invalidIssues = [...parsed.invalidIssues, ...normalized.invalidIssues];

  if (!normalized.rows.length) {
    return buildImportPlan({
      rowsFound: parsed.totalRows,
      matchedRows: [],
      invalidIssues,
      unmatchedIssues: [],
      ambiguousIssues: [],
      existingLibrary: [],
      existingDiary: [],
      notes: normalized.notes,
      generateId,
      fileSummaries: parsed.fileSummaries,
      replaceExisting: options.replaceExisting,
    });
  }

  const [data, outcomes] = await Promise.all([
    getExportData(uid),
    matchRows(normalized.rows, cache, options.resolutions),
  ]);

  const matchedRows: MatchedImportRow[] = [];
  const unmatchedIssues: ImportIssue[] = [];
  const ambiguousIssues: ImportIssue[] = [];
  for (const outcome of outcomes) {
    if (outcome.ok) {
      matchedRows.push(outcome.row);
    } else if (outcome.issue.reason === "ambiguous") {
      ambiguousIssues.push(outcome.issue);
    } else if (
      outcome.issue.reason === "unmatched" ||
      outcome.issue.reason === "lookupFailed"
    ) {
      unmatchedIssues.push(outcome.issue);
    } else {
      invalidIssues.push(outcome.issue);
    }
  }

  return buildImportPlan({
    rowsFound: parsed.totalRows,
    matchedRows,
    invalidIssues,
    unmatchedIssues,
    ambiguousIssues,
    existingLibrary: data.library,
    existingDiary: data.diary,
    notes: normalized.notes,
    generateId,
    fileSummaries: parsed.fileSummaries,
    replaceExisting: options.replaceExisting,
  });
};

export const executeImport = async (
  uid: string | null | undefined,
  user: AuthUserLike | null | undefined,
  plan: ImportPlan,
  options: ExecuteImportOptions = {}
): Promise<ImportExecutionResult> => {
  if (!uid) {
    throw new Error("A signed-in user is required to import data.");
  }

  const allIndexes = plan.items.map((_, index) => index);
  const indexes = options.onlyItemIndexes
    ? options.onlyItemIndexes.filter(
        (index) => Number.isInteger(index) && index >= 0 && index < plan.items.length
      )
    : allIndexes;
  const totalItems = indexes.length;
  const result: ImportExecutionResult = {
    attemptedItems: 0,
    writtenItems: 0,
    writtenLibrary: 0,
    writtenDiary: 0,
    writtenReviews: 0,
    failedItemIndexes: [],
    cancelled: false,
  };

  if (!totalItems) {
    options.onProgress?.({ completedItems: 0, totalItems: 0 });
    return result;
  }

  const runNow = Timestamp.now();
  const author = authorSnapshot(user);
  const timestampOrNull = (date: Date | null): Timestamp | null =>
    date ? Timestamp.fromDate(date) : null;

  interface OperationCounts {
    library: number;
    diary: number;
    reviews: number;
  }

  const ensureCounts = (
    map: Map<number, OperationCounts>,
    index: number
  ): OperationCounts => {
    let counts = map.get(index);
    if (!counts) {
      counts = { library: 0, diary: 0, reviews: 0 };
      map.set(index, counts);
    }
    return counts;
  };

  const attemptedIndexes = new Set<number>();
  const failedIndexes = new Set<number>();
  const itemTotals = new Map<number, OperationCounts>();
  const successOps = new Map<number, OperationCounts>();
  let batch = writeBatch(db);
  let batchOperations = 0;
  let batchStats = new Map<number, OperationCounts>();
  let queuedItems = 0;
  let cancelled = false;

  options.onProgress?.({ completedItems: 0, totalItems });

  const flushBatch = async () => {
    if (!batchStats.size) return;
    const committingBatch = batch;
    const stats = batchStats;
    batch = writeBatch(db);
    batchOperations = 0;
    batchStats = new Map();

    try {
      await committingBatch.commit();
      for (const [index, counts] of stats) {
        const total = ensureCounts(successOps, index);
        total.library += counts.library;
        total.diary += counts.diary;
        total.reviews += counts.reviews;
        result.writtenLibrary += counts.library;
        result.writtenDiary += counts.diary;
        result.writtenReviews += counts.reviews;
      }
    } catch {
      for (const index of stats.keys()) failedIndexes.add(index);
    }
    options.onProgress?.({ completedItems: queuedItems, totalItems });
  };

  const needsFlush = (operations: number): boolean =>
    batchOperations > 0 &&
    batchOperations + operations > BATCH_OPERATION_LIMIT;

  outer: for (const index of indexes) {
    if (options.signal?.aborted) {
      cancelled = true;
      break;
    }
    const item = plan.items[index];
    const library = item.library;
    itemTotals.set(index, {
      library: library ? 1 : 0,
      diary: item.diary.length,
      reviews: item.diary.filter((entry) => entry.reviewAction !== "none")
        .length,
    });

    if (library) {
      if (needsFlush(1)) {
        await flushBatch();
        if (options.signal?.aborted) {
          cancelled = true;
          break;
        }
      }

      const ref = doc(db, "users", uid, "library", item.mediaKey);
      const payload: Record<string, unknown> = {
        mediaType: library.snapshot.mediaType,
        tmdbId: library.snapshot.tmdbId,
        title: library.snapshot.title,
        posterPath: library.snapshot.posterPath,
        releaseDate: library.snapshot.releaseDate,
        voteAverage: library.snapshot.voteAverage,
        status: library.status,
        favorite: library.favorite,
        liked: library.liked,
        rating: library.rating,
        watchedAt: timestampOrNull(library.watchedAt),
        lastWatchedAt: timestampOrNull(library.lastWatchedAt),
        rewatchCount: library.rewatchCount,
        note: library.note,
        tags: library.tags,
        updatedAt: serverTimestamp(),
      };

      if (library.create) {
        payload.ratedAt =
          library.rating != null
            ? library.addedAt
              ? Timestamp.fromDate(library.addedAt)
              : runNow
            : null;
        payload.addedAt = library.addedAt
          ? Timestamp.fromDate(library.addedAt)
          : serverTimestamp();
        batch.set(ref, payload);
      } else {
        if (library.ratingChanged) {
          payload.ratedAt =
            library.rating != null ? serverTimestamp() : null;
        }
        if (library.addedAt) {
          payload.addedAt = Timestamp.fromDate(library.addedAt);
        }
        batch.set(ref, payload, { merge: true });
      }
      attemptedIndexes.add(index);
      ensureCounts(batchStats, index).library += 1;
      batchOperations += 1;
    }

    for (const entry of item.diary) {
      if (options.signal?.aborted) {
        cancelled = true;
        break outer;
      }
      const hasReviewOperation = entry.reviewAction !== "none";
      const entryOperations = hasReviewOperation ? 2 : 1;
      if (needsFlush(entryOperations)) {
        await flushBatch();
        if (options.signal?.aborted) {
          cancelled = true;
          break outer;
        }
      }

      const entryRef = doc(db, "users", uid, "diary", entry.entryId);
      const createdAt = entry.createdAt
        ? Timestamp.fromDate(entry.createdAt)
        : null;
      const entryPayload: Record<string, unknown> = {
        mediaType: entry.snapshot.mediaType,
        tmdbId: entry.snapshot.tmdbId,
        title: entry.snapshot.title,
        posterPath: entry.snapshot.posterPath,
        releaseDate: entry.snapshot.releaseDate,
        voteAverage: entry.snapshot.voteAverage,
        mediaKey: entry.mediaKey,
        watchedOn: Timestamp.fromDate(entry.watchedOn),
        rewatch: entry.rewatch,
        rating: entry.rating,
        review: entry.review,
        containsSpoilers: entry.containsSpoilers,
        tags: entry.tags,
        hasReview: entry.hasReview,
        reviewId: entry.hasReview ? entry.entryId : null,
        updatedAt: serverTimestamp(),
      };
      if (createdAt) {
        entryPayload.createdAt = createdAt;
      } else if (!entry.isUpdate) {
        entryPayload.createdAt = serverTimestamp();
      }
      if (entry.isUpdate) {
        batch.set(entryRef, entryPayload, { merge: true });
      } else {
        batch.set(entryRef, entryPayload);
      }
      attemptedIndexes.add(index);
      ensureCounts(batchStats, index).diary += 1;
      batchOperations += 1;

      if (hasReviewOperation) {
        const reviewRef = doc(db, "reviews", entry.entryId);
        if (entry.reviewAction === "create") {
          batch.set(reviewRef, {
            entryId: entry.entryId,
            uid,
            author,
            mediaType: entry.snapshot.mediaType,
            tmdbId: entry.snapshot.tmdbId,
            title: entry.snapshot.title,
            posterPath: entry.snapshot.posterPath,
            releaseDate: entry.snapshot.releaseDate,
            voteAverage: entry.snapshot.voteAverage,
            mediaKey: entry.mediaKey,
            rating: entry.rating,
            body: entry.review,
            containsSpoilers: entry.containsSpoilers,
            upvoteCount: 0,
            downvoteCount: 0,
            score: 0,
            createdAt: createdAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (entry.reviewAction === "update") {
          batch.set(
            reviewRef,
            {
              rating: entry.rating,
              body: entry.review,
              containsSpoilers: entry.containsSpoilers,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
        ensureCounts(batchStats, index).reviews += 1;
        batchOperations += 1;
      }
    }

    queuedItems += 1;
  }

  if (cancelled) {
    batch = writeBatch(db);
    batchOperations = 0;
    batchStats = new Map();
  } else {
    await flushBatch();
  }

  const attempted = indexes.filter((index) => attemptedIndexes.has(index));
  const failed = attempted.filter((index) => {
    if (failedIndexes.has(index)) return true;
    const total = itemTotals.get(index);
    const done = successOps.get(index);
    if (!total || !done) return true;
    return (
      done.library < total.library ||
      done.diary < total.diary ||
      done.reviews < total.reviews
    );
  });

  result.attemptedItems = attempted.length;
  result.failedItemIndexes = failed;
  result.writtenItems = attempted.length - failed.length;
  result.cancelled = cancelled;

  options.onProgress?.({
    completedItems: cancelled ? queuedItems : totalItems,
    totalItems,
  });

  if (
    result.writtenItems > 0 ||
    result.writtenLibrary > 0 ||
    result.writtenDiary > 0 ||
    result.writtenReviews > 0
  ) {
    try {
      await refreshStats(uid);
    } catch {
      // Data is already written; stats can refresh again on the next app write.
    }
  }

  return result;
};

