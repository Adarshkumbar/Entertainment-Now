import { collection, getDocs, orderBy, query } from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import type {
  DiaryEntry,
  DiaryEntryDocument,
  LibraryDocument,
  LibraryEntry,
} from "../types/domain";
import { listWithIds } from "./firestoreUtils";
import { itemKey } from "./media";
import {
  calendarDate,
  isoUtc,
  jsonArrayCell,
  letterboxdStars,
  releaseYear,
  toCsv,
  utf8ByteLength,
} from "../utils/csv";

export type ExportFileFormat = "native" | "letterboxd";

export type ExportFileId =
  | "native-library"
  | "native-diary"
  | "letterboxd-watchlist"
  | "letterboxd-diary"
  | "letterboxd-ratings"
  | "letterboxd-watched";

export interface ExportFile {
  id: ExportFileId;
  fileName: string;
  format: ExportFileFormat;
  content: string;
  rowCount: number;
  exceedsLimit: boolean;
}

export interface ExportData {
  library: LibraryEntry[];
  diary: DiaryEntry[];
}

export const LETTERBOXD_FILE_LIMIT_BYTES = 1_000_000;

export const NATIVE_LIBRARY_HEADERS = [
  "mediaKey",
  "mediaType",
  "tmdbId",
  "title",
  "releaseDate",
  "posterPath",
  "voteAverage",
  "status",
  "rating",
  "favorite",
  "liked",
  "note",
  "tags",
  "watchedAt",
  "lastWatchedAt",
  "rewatchCount",
  "addedAt",
  "updatedAt",
] as const;

export const NATIVE_DIARY_HEADERS = [
  "entryId",
  "mediaKey",
  "mediaType",
  "tmdbId",
  "title",
  "releaseDate",
  "posterPath",
  "voteAverage",
  "watchedOn",
  "rewatch",
  "rating",
  "review",
  "containsSpoilers",
  "tags",
  "hasReview",
  "reviewId",
  "createdAt",
  "updatedAt",
] as const;

export const LETTERBOXD_WATCHLIST_HEADERS = ["tmdbID", "Title", "Year"] as const;
export const LETTERBOXD_DIARY_HEADERS = [
  "tmdbID",
  "Title",
  "Year",
  "Rating",
  "WatchedDate",
  "Rewatch",
  "Review",
] as const;
export const LETTERBOXD_RATINGS_HEADERS = [
  "tmdbID",
  "Title",
  "Year",
  "Rating",
] as const;
export const LETTERBOXD_WATCHED_HEADERS = ["tmdbID", "Title", "Year"] as const;

const libraryKey = (entry: LibraryEntry): string =>
  entry.id || itemKey(entry.mediaType, entry.tmdbId);

const diaryKey = (entry: DiaryEntry): string =>
  entry.mediaKey || itemKey(entry.mediaType, entry.tmdbId);

const hasPublicReview = (entry: DiaryEntry): boolean =>
  entry.hasReview === true || Boolean(entry.reviewId);

const movieEntries = <T extends { mediaType: string; tmdbId: number | null }>(
  entries: T[]
): T[] =>
  entries.filter(
    (entry) =>
      entry.mediaType === "movie" &&
      entry.tmdbId != null &&
      Number.isFinite(Number(entry.tmdbId))
  );

const exportFile = (
  id: ExportFileId,
  fileName: string,
  format: ExportFileFormat,
  content: string,
  rowCount: number
): ExportFile => ({
  id,
  fileName,
  format,
  content,
  rowCount,
  exceedsLimit:
    format === "letterboxd" &&
    utf8ByteLength(content) > LETTERBOXD_FILE_LIMIT_BYTES,
});

export const buildNativeLibraryCsv = (library: LibraryEntry[]): string =>
  toCsv(
    NATIVE_LIBRARY_HEADERS,
    library.map((entry) => [
      libraryKey(entry),
      entry.mediaType,
      entry.tmdbId,
      entry.title || "",
      entry.releaseDate || "",
      entry.posterPath || "",
      entry.voteAverage ?? "",
      entry.status ?? "",
      entry.rating ?? "",
      entry.favorite === true,
      entry.liked === true,
      entry.note || "",
      jsonArrayCell(entry.tags),
      isoUtc(entry.watchedAt),
      isoUtc(entry.lastWatchedAt),
      entry.rewatchCount ?? 0,
      isoUtc(entry.addedAt),
      isoUtc(entry.updatedAt),
    ])
  );

export const buildNativeDiaryCsv = (diary: DiaryEntry[]): string =>
  toCsv(
    NATIVE_DIARY_HEADERS,
    diary.map((entry) => [
      entry.id,
      diaryKey(entry),
      entry.mediaType,
      entry.tmdbId,
      entry.title || "",
      entry.releaseDate || "",
      entry.posterPath || "",
      entry.voteAverage ?? "",
      isoUtc(entry.watchedOn),
      entry.rewatch === true,
      entry.rating ?? "",
      entry.review || "",
      entry.containsSpoilers === true,
      jsonArrayCell(entry.tags),
      entry.hasReview === true,
      entry.reviewId || "",
      isoUtc(entry.createdAt),
      isoUtc(entry.updatedAt),
    ])
  );

export const buildExportFiles = (
  library: LibraryEntry[],
  diary: DiaryEntry[]
): ExportFile[] => {
  const movies = movieEntries(library);
  const movieDiary = movieEntries(diary);
  const movieDiaryKeys = new Set(movieDiary.map((entry) => diaryKey(entry)));

  const watchlistRows = movies
    .filter((entry) => entry.status === "watchlist")
    .map((entry) => [
      entry.tmdbId,
      entry.title || "",
      releaseYear(entry.releaseDate),
    ]);

  const diaryRows = movieDiary.map((entry) => [
    entry.tmdbId,
    entry.title || "",
    releaseYear(entry.releaseDate),
    letterboxdStars(entry.rating),
    calendarDate(entry.watchedOn),
    entry.rewatch === true,
    hasPublicReview(entry) ? entry.review || "" : "",
  ]);

  const ratingRows = movies
    .filter((entry) => entry.rating != null)
    .map((entry) => [
      entry.tmdbId,
      entry.title || "",
      releaseYear(entry.releaseDate),
      letterboxdStars(entry.rating),
    ]);

  const watchedRows = movies
    .filter(
      (entry) =>
        entry.status === "watched" && !movieDiaryKeys.has(libraryKey(entry))
    )
    .map((entry) => [
      entry.tmdbId,
      entry.title || "",
      releaseYear(entry.releaseDate),
    ]);

  const nativeLibrary = buildNativeLibraryCsv(library);
  const nativeDiary = buildNativeDiaryCsv(diary);
  const watchlist = toCsv(LETTERBOXD_WATCHLIST_HEADERS, watchlistRows);
  const letterboxdDiary = toCsv(LETTERBOXD_DIARY_HEADERS, diaryRows);
  const ratings = toCsv(LETTERBOXD_RATINGS_HEADERS, ratingRows);
  const watched = toCsv(LETTERBOXD_WATCHED_HEADERS, watchedRows);

  return [
    exportFile("native-library", "library.csv", "native", nativeLibrary, library.length),
    exportFile("native-diary", "diary.csv", "native", nativeDiary, diary.length),
    exportFile(
      "letterboxd-watchlist",
      "watchlist.csv",
      "letterboxd",
      watchlist,
      watchlistRows.length
    ),
    exportFile(
      "letterboxd-diary",
      "diary.csv",
      "letterboxd",
      letterboxdDiary,
      diaryRows.length
    ),
    exportFile(
      "letterboxd-ratings",
      "ratings.csv",
      "letterboxd",
      ratings,
      ratingRows.length
    ),
    exportFile(
      "letterboxd-watched",
      "watched.csv",
      "letterboxd",
      watched,
      watchedRows.length
    ),
  ];
};

export const getExportData = async (
  uid: string | null | undefined
): Promise<ExportData> => {
  if (!uid) {
    throw new Error("A signed-in user is required to export data.");
  }
  const [librarySnapshot, diarySnapshot] = await Promise.all([
    getDocs(
      query(
        collection(db, "users", uid, "library"),
        orderBy("updatedAt", "desc")
      )
    ),
    getDocs(
      query(
        collection(db, "users", uid, "diary"),
        orderBy("watchedOn", "desc")
      )
    ),
  ]);
  return {
    library: listWithIds<LibraryDocument>(librarySnapshot.docs),
    diary: listWithIds<DiaryEntryDocument>(diarySnapshot.docs),
  };
};

export const getExportFiles = async (
  uid: string | null | undefined
): Promise<ExportFile[]> => {
  const data = await getExportData(uid);
  return buildExportFiles(data.library, data.diary);
};
