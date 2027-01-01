import type {
  DiaryEntry,
  LibraryEntry,
  MediaType,
  RequiredMediaSnapshot,
  WatchStatus,
} from "../types/domain";
import { calendarDate, parseCsvRows, releaseYear } from "../utils/csv";
import { itemKey } from "./media";

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 20000;
export const MAX_REVIEW_LENGTH = 20000;
export const MAX_NOTE_LENGTH = 2000;
export const MAX_TAGS = 10;

export type ImportFileKind =
  | "native-library"
  | "native-diary"
  | "letterboxd-watchlist"
  | "letterboxd-watched"
  | "letterboxd-ratings"
  | "letterboxd-diary"
  | "letterboxd-reviews";

export type DetectedImportFileKind = ImportFileKind | "unsupported";

export type ImportReason =
  | "fileTooLarge"
  | "malformedCsv"
  | "emptyFile"
  | "missingRequiredColumns"
  | "tooManyRows"
  | "missingTitle"
  | "invalidTmdbId"
  | "invalidYear"
  | "invalidRating"
  | "missingRating"
  | "invalidBoolean"
  | "invalidDate"
  | "missingWatchDate"
  | "needsDateFallbackConfirmation"
  | "missingReview"
  | "invalidTags"
  | "invalidStatus"
  | "invalidMediaKey"
  | "invalidEntryId"
  | "invalidTimestamp"
  | "invalidNumber"
  | "noteTooLong"
  | "unmatched"
  | "ambiguous"
  | "lookupFailed"
  | "conflictingFields"
  | "existingConflict"
  | "unsupportedFile";

export type ImportIssueCategory = "invalid" | "unmatched" | "ambiguous" | "conflicts";

export interface ImportSourceFile {
  name: string;
  size: number;
  text: string;
}

export interface ImportFileSummary {
  fileName: string;
  kind: DetectedImportFileKind;
  rowCount: number;
  ignored: boolean;
  error?: ImportReason;
  errorDetail?: string;
}

export interface ImportRowRef {
  fileName: string;
  rowNumber?: number;
}

export interface ImportCandidate {
  tmdbId: number;
  title: string;
  originalTitle: string;
  releaseDate: string;
  posterPath: string;
  voteAverage: number | null;
}

export interface ImportIssue {
  reason: ImportReason;
  detail?: string;
  refs: ImportRowRef[];
  title: string;
  year: number | null;
  resolutionKey?: string;
  candidates?: ImportCandidate[];
}

export interface CsvRecord {
  rowNumber: number;
  values: Record<string, string>;
}

export interface ParsedImportFile {
  name: string;
  size: number;
  kind: DetectedImportFileKind;
  rowCount: number;
  records: CsvRecord[];
  headers: string[];
  error?: ImportReason;
  errorDetail?: string;
  ignored: boolean;
}

export interface ImportNotes {
  hasLetterboxd: boolean;
  hasNative: boolean;
  rating10Chosen: number;
  truncatedReviews: number;
  dateFallbackAvailable: number;
  dateFallbackUsed: number;
}

export interface NativeLibraryMeta {
  favorite: boolean;
  liked: boolean;
  note: string;
  tags: string[];
  addedAt: Date | null;
  watchedAt: Date | null;
  lastWatchedAt: Date | null;
  rewatchCount: number;
}

export interface NormalizedImportRow {
  fileName: string;
  rowNumber: number;
  kind: ImportFileKind;
  tmdbId: number | null;
  title: string;
  year: number | null;
  nativeSnapshot?: RequiredMediaSnapshot;
  libraryStatus?: WatchStatus | null;
  letterboxdStatus?: "watchlist" | "watched";
  libraryMeta?: NativeLibraryMeta;
  rating: number | null;
  rating10Used: boolean;
  isDiary: boolean;
  entryId?: string;
  watchedOn?: Date;
  watchedOnFallback?: boolean;
  rewatch: boolean;
  rewatchSpecified: boolean;
  review: string;
  reviewTruncated: boolean;
  containsSpoilers: boolean;
  tags: string[];
  createdAt?: Date | null;
}

export interface MatchedImportRow extends NormalizedImportRow {
  media: RequiredMediaSnapshot;
}

export interface NormalizeImportOptions {
  useDateFallback?: boolean;
}

export interface ParseImportFilesResult {
  files: ParsedImportFile[];
  fileSummaries: ImportFileSummary[];
  totalRows: number;
  fatalError?: ImportReason;
  invalidIssues: ImportIssue[];
  hasLetterboxd: boolean;
  hasNative: boolean;
}

export interface NormalizeImportResult {
  rows: NormalizedImportRow[];
  invalidIssues: ImportIssue[];
  notes: ImportNotes;
}

export type PlannedReviewAction = "none" | "create" | "update";

export interface PlannedDiaryEntry {
  entryId: string;
  snapshot: RequiredMediaSnapshot;
  mediaKey: string;
  watchedOn: Date;
  rewatch: boolean;
  rating: number | null;
  review: string;
  containsSpoilers: boolean;
  tags: string[];
  hasReview: boolean;
  reviewAction: PlannedReviewAction;
  isUpdate: boolean;
  createdAt: Date | null;
}

export interface PlannedLibrary {
  create: boolean;
  snapshot: RequiredMediaSnapshot;
  status: WatchStatus | null;
  favorite: boolean;
  liked: boolean;
  rating: number | null;
  ratingChanged: boolean;
  watchedAt: Date | null;
  lastWatchedAt: Date | null;
  rewatchCount: number;
  note: string;
  tags: string[];
  addedAt: Date | null;
}

export interface ImportPlanItem {
  mediaKey: string;
  title: string;
  year: number | null;
  library: PlannedLibrary | null;
  diary: PlannedDiaryEntry[];
  overwritesExisting: boolean;
}

export interface ImportPlanCounts {
  rowsFound: number;
  titlesMerged: number;
  matchedRows: number;
  willImport: number;
  alreadyPresent: number;
  overwritesExisting: number;
  conflicts: number;
  unmatched: number;
  ambiguous: number;
  invalid: number;
}

export interface ImportSampleMatch {
  mediaKey: string;
  title: string;
  year: number | null;
}

export interface ImportPlan {
  fileSummaries: ImportFileSummary[];
  items: ImportPlanItem[];
  issues: Record<ImportIssueCategory, ImportIssue[]>;
  counts: ImportPlanCounts;
  notes: ImportNotes;
  sampleMatches: ImportSampleMatch[];
  fatalError?: ImportReason;
}

export interface BuildImportPlanInput {
  rowsFound: number;
  matchedRows: MatchedImportRow[];
  invalidIssues: ImportIssue[];
  unmatchedIssues: ImportIssue[];
  ambiguousIssues: ImportIssue[];
  existingLibrary: LibraryEntry[];
  existingDiary: DiaryEntry[];
  notes: ImportNotes;
  generateId: () => string;
  fileSummaries: ImportFileSummary[];
  fatalError?: ImportReason;
  replaceExisting?: boolean;
}

const LETTERBOXD_FILE_TYPES: Record<string, ImportFileKind> = {
  watchlist: "letterboxd-watchlist",
  watched: "letterboxd-watched",
  ratings: "letterboxd-ratings",
  diary: "letterboxd-diary",
  reviews: "letterboxd-reviews",
};

const EMPTY_NOTES = (): ImportNotes => ({
  hasLetterboxd: false,
  hasNative: false,
  rating10Chosen: 0,
  truncatedReviews: 0,
  dateFallbackAvailable: 0,
  dateFallbackUsed: 0,
});

const normalizeHeaderKey = (value: string): string =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const fileBaseName = (fileName: string): string =>
  String(fileName || "")
    .replace(/^.*[\\/]/, "")
    .replace(/\.csv$/i, "")
    .replace(/\s*\(\d+\)$/i, "")
    .trim()
    .toLowerCase();

const isLetterboxdKind = (kind: DetectedImportFileKind): boolean =>
  kind.startsWith("letterboxd-");

const isNativeKind = (kind: DetectedImportFileKind): boolean =>
  kind === "native-library" || kind === "native-diary";

const detectFileKind = (
  fileName: string,
  headerKeys: Set<string>
): DetectedImportFileKind => {
  const has = (key: string) => headerKeys.has(key);

  if (has("entryid") || has("watchedon")) {
    return "native-diary";
  }
  if (has("mediakey") || (has("mediatype") && has("tmdbid"))) {
    return "native-library";
  }

  const byName = LETTERBOXD_FILE_TYPES[fileBaseName(fileName)];
  if (byName) return byName;

  const hasTitle = has("title") || has("name");
  const hasRating = has("rating") || has("rating10");
  const hasDate = has("watcheddate") || has("date");
  if (has("review") && hasDate) return "letterboxd-reviews";
  if (hasDate && (hasTitle || has("tmdbid"))) return "letterboxd-diary";
  if (hasRating && (hasTitle || has("tmdbid")) && !hasDate) {
    return "letterboxd-ratings";
  }
  return "unsupported";
};

const validateHeaderRequirements = (
  kind: ImportFileKind,
  headerKeys: Set<string>
): string[] => {
  const has = (key: string) => headerKeys.has(key);
  const hasTitle = has("title") || has("name");
  const hasTmdb = has("tmdbid");
  const hasRating = has("rating") || has("rating10");
  const hasWatchDate = has("watcheddate") || has("date");
  const missing: string[] = [];

  if (kind === "native-library") {
    if (!has("mediakey")) missing.push("mediaKey");
    if (!has("mediatype")) missing.push("mediaType");
    if (!hasTmdb) missing.push("tmdbId");
    return missing;
  }

  if (kind === "native-diary") {
    if (!has("entryid")) missing.push("entryId");
    if (!has("mediakey")) missing.push("mediaKey");
    if (!has("mediatype")) missing.push("mediaType");
    if (!hasTmdb) missing.push("tmdbId");
    if (!has("watchedon")) missing.push("watchedOn");
    return missing;
  }

  if (!hasTitle && !hasTmdb) missing.push("Title or tmdbID");
  if (kind === "letterboxd-ratings" && !hasRating) {
    missing.push("Rating or Rating10");
  }
  if (
    (kind === "letterboxd-diary" || kind === "letterboxd-reviews") &&
    !hasWatchDate
  ) {
    missing.push("WatchedDate or Date");
  }
  if (kind === "letterboxd-reviews" && !has("review")) {
    missing.push("Review");
  }
  return missing;
};

const fileIssue = (
  fileName: string,
  reason: ImportReason,
  detail?: string
): ImportIssue => ({
  reason,
  detail,
  refs: [{ fileName }],
  title: "",
  year: null,
});

const parseImportFilesInternal = (files: ImportSourceFile[]): ParseImportFilesResult => {
  const parsedFiles: ParsedImportFile[] = [];
  const fileSummaries: ImportFileSummary[] = [];
  const invalidIssues: ImportIssue[] = [];
  let totalRows = 0;
  let hasLetterboxd = false;
  let hasNative = false;

  for (const file of files) {
    const name = file.name || "file.csv";
    const isCsv = /\.csv$/i.test(name);

    if (!isCsv) {
      const summary: ImportFileSummary = {
        fileName: name,
        kind: "unsupported",
        rowCount: 0,
        ignored: true,
      };
      fileSummaries.push(summary);
      parsedFiles.push({
        name,
        size: file.size,
        kind: "unsupported",
        rowCount: 0,
        records: [],
        headers: [],
        ignored: true,
      });
      continue;
    }

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      const error: ImportReason = "fileTooLarge";
      invalidIssues.push(fileIssue(name, error));
      fileSummaries.push({
        fileName: name,
        kind: "unsupported",
        rowCount: 0,
        ignored: true,
        error,
      });
      parsedFiles.push({
        name,
        size: file.size,
        kind: "unsupported",
        rowCount: 0,
        records: [],
        headers: [],
        error,
        ignored: true,
      });
      continue;
    }

    let rawRows: string[][];
    try {
      rawRows = parseCsvRows(file.text);
    } catch {
      const error: ImportReason = "malformedCsv";
      invalidIssues.push(fileIssue(name, error));
      fileSummaries.push({
        fileName: name,
        kind: "unsupported",
        rowCount: 0,
        ignored: true,
        error,
      });
      parsedFiles.push({
        name,
        size: file.size,
        kind: "unsupported",
        rowCount: 0,
        records: [],
        headers: [],
        error,
        ignored: true,
      });
      continue;
    }

    const nonEmptyRows = rawRows
      .map((cells, index) => ({ cells, index }))
      .filter(({ cells }) => cells.some((cell) => cell.trim() !== ""));

    if (!nonEmptyRows.length) {
      const error: ImportReason = "emptyFile";
      invalidIssues.push(fileIssue(name, error));
      fileSummaries.push({
        fileName: name,
        kind: "unsupported",
        rowCount: 0,
        ignored: true,
        error,
      });
      parsedFiles.push({
        name,
        size: file.size,
        kind: "unsupported",
        rowCount: 0,
        records: [],
        headers: [],
        error,
        ignored: true,
      });
      continue;
    }

    const headerEntry = nonEmptyRows[0];
    const headers = headerEntry.cells.map(normalizeHeaderKey);
    const headerKeys = new Set(headers.filter(Boolean));
    const kind = detectFileKind(name, headerKeys);
    const dataRows = nonEmptyRows.slice(1);

    const records: CsvRecord[] = dataRows.map(({ cells, index }) => {
      const values: Record<string, string> = {};
      headers.forEach((key, cellIndex) => {
        if (!key) return;
        const value = cells[cellIndex] ?? "";
        if (!(key in values) || values[key] === "") {
          values[key] = value;
        }
      });
      return { rowNumber: index + 1, values };
    });

    const rowCount = records.length;

    let error: ImportReason | undefined;
    let errorDetail: string | undefined;
    let ignored = false;

    if (kind === "unsupported") {
      ignored = true;
      error = undefined;
    } else if (rowCount === 0) {
      error = "emptyFile";
    } else {
      const missing = validateHeaderRequirements(kind, headerKeys);
      if (missing.length) {
        error = "missingRequiredColumns";
        errorDetail = missing.join(", ");
      }
    }

    if (kind !== "unsupported") {
      if (isLetterboxdKind(kind)) hasLetterboxd = true;
      if (isNativeKind(kind)) hasNative = true;
    }

    if (error) {
      invalidIssues.push(fileIssue(name, error, errorDetail));
    }

    if (!ignored && !error && kind !== "unsupported") {
      totalRows += rowCount;
    }

    const parsed: ParsedImportFile = {
      name,
      size: file.size,
      kind,
      rowCount,
      records,
      headers,
      error,
      errorDetail,
      ignored,
    };
    parsedFiles.push(parsed);
    fileSummaries.push({
      fileName: name,
      kind,
      rowCount,
      ignored,
      error,
      errorDetail,
    });
  }

  const fatalError =
    totalRows > MAX_IMPORT_ROWS ? ("tooManyRows" as ImportReason) : undefined;

  return {
    files: parsedFiles,
    fileSummaries,
    totalRows,
    fatalError,
    invalidIssues,
    hasLetterboxd,
    hasNative,
  };
};

export const parseImportFiles = (
  files: ImportSourceFile[]
): ParseImportFilesResult => parseImportFilesInternal(files);

const firstValue = (
  values: Record<string, string>,
  keys: string[]
): string => {
  for (const key of keys) {
    const value = values[key];
    if (value != null && value.trim() !== "") return value;
  }
  return "";
};

const normalizeTags = (raw: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const tag = String(item || "").trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
};

const parseCommaTags = (raw: string): string[] =>
  normalizeTags(String(raw || "").split(","));

const parseNativeTags = (
  raw: string
): { tags: string[]; invalid: boolean } => {
  const text = String(raw ?? "").trim();
  if (!text) return { tags: [], invalid: false };
  try {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) {
      return { tags: [], invalid: true };
    }
    return { tags: normalizeTags(parsed), invalid: false };
  } catch {
    return { tags: [], invalid: true };
  }
};

const parseTmdbId = (
  raw: string
): { value: number | null; invalid: boolean } => {
  const text = String(raw ?? "").trim();
  if (!text) return { value: null, invalid: false };
  if (!/^[1-9]\d*$/.test(text)) return { value: null, invalid: true };
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value > 2000000000) {
    return { value: null, invalid: true };
  }
  return { value, invalid: false };
};

const parseYear = (
  raw: string
): { value: number | null; invalid: boolean } => {
  const text = String(raw ?? "").trim();
  if (!text) return { value: null, invalid: false };
  if (!/^\d{4}$/.test(text)) return { value: null, invalid: true };
  const value = Number(text);
  if (value < 1800 || value > 2100) return { value: null, invalid: true };
  return { value, invalid: false };
};

const isValidAppRating = (value: number): boolean =>
  Number.isFinite(value) &&
  value >= 0.5 &&
  value <= 10 &&
  Math.abs(value * 2 - Math.round(value * 2)) < 1e-9;

const parseAppRating = (
  raw: string
): { value: number | null; invalid: boolean } => {
  const text = String(raw ?? "").trim();
  if (!text) return { value: null, invalid: false };
  if (!/^\d+(\.\d+)?$/.test(text)) return { value: null, invalid: true };
  const value = Number(text);
  if (!isValidAppRating(value)) return { value: null, invalid: true };
  return { value, invalid: false };
};

const parseLetterboxdRating = (
  ratingRaw: string,
  rating10Raw: string
): { rating: number | null; rating10Used: boolean; invalid: boolean } => {
  const ratingText = String(ratingRaw ?? "").trim();
  const rating10Text = String(rating10Raw ?? "").trim();

  let stars: number | null = null;
  let rating10: number | null = null;

  if (ratingText) {
    if (!/^\d+(\.\d+)?$/.test(ratingText)) {
      return { rating: null, rating10Used: false, invalid: true };
    }
    const value = Number(ratingText);
    if (
      !Number.isFinite(value) ||
      value < 0.5 ||
      value > 5 ||
      Math.abs(value * 2 - Math.round(value * 2)) > 1e-9
    ) {
      return { rating: null, rating10Used: false, invalid: true };
    }
    stars = value * 2;
  }

  if (rating10Text) {
    if (!/^\d+$/.test(rating10Text)) {
      return { rating: null, rating10Used: false, invalid: true };
    }
    const value = Number(rating10Text);
    if (!Number.isInteger(value) || value < 1 || value > 10) {
      return { rating: null, rating10Used: false, invalid: true };
    }
    rating10 = value;
  }

  if (rating10 != null) {
    return {
      rating: rating10,
      rating10Used: Boolean(ratingText),
      invalid: false,
    };
  }
  return { rating: stars, rating10Used: false, invalid: false };
};

const parseBoolean = (
  raw: string
): { value: boolean; invalid: boolean } => {
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) return { value: false, invalid: false };
  if (["true", "yes", "1"].includes(text)) return { value: true, invalid: false };
  if (["false", "no", "0"].includes(text)) {
    return { value: false, invalid: false };
  }
  return { value: false, invalid: true };
};

const parseOptionalNumber = (
  raw: string
): { value: number | null; invalid: boolean } => {
  const text = String(raw ?? "").trim();
  if (!text) return { value: null, invalid: false };
  if (!/^-?\d+(\.\d+)?$/.test(text)) return { value: null, invalid: true };
  const value = Number(text);
  if (!Number.isFinite(value)) return { value: null, invalid: true };
  return { value, invalid: false };
};

const parseCalendarDate = (raw: string): Date | null => {
  const match = String(raw ?? "")
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
};

const parseOptionalTimestamp = (
  raw: string
): { value: Date | null; invalid: boolean } => {
  const text = String(raw ?? "").trim();
  if (!text) return { value: null, invalid: false };
  if (!/^\d{4}-\d{2}-\d{2}T/.test(text)) {
    return { value: null, invalid: true };
  }
  const date = new Date(text);
  if (!Number.isFinite(date.getTime())) return { value: null, invalid: true };
  return { value: date, invalid: false };
};

const parseNonNegativeInt = (
  raw: string
): { value: number; invalid: boolean } => {
  const text = String(raw ?? "").trim();
  if (!text) return { value: 0, invalid: false };
  if (!/^\d+$/.test(text)) return { value: 0, invalid: true };
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < 0) {
    return { value: 0, invalid: true };
  }
  return { value, invalid: false };
};

const isValidEntryId = (value: string): boolean =>
  value.length > 0 &&
  value.length <= 1500 &&
  value !== "." &&
  value !== ".." &&
  !value.includes("/") &&
  !/^__.*__$/.test(value);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "-",
  mdash: "-",
  hellip: "...",
  lsquo: "'",
  rsquo: "'",
  ldquo: '"',
  rdquo: '"',
  copy: "(c)",
  reg: "(R)",
  trade: "(TM)",
};

const decodeEntities = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith("#x")) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) && code > 0
        ? String.fromCodePoint(code)
        : match;
    }
    if (lower.startsWith("#")) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) && code > 0
        ? String.fromCodePoint(code)
        : match;
    }
    return NAMED_ENTITIES[lower] ?? match;
  });

const stripTags = (text: string): string => {
  let out = "";
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char !== "<") {
      out += char;
      index += 1;
      continue;
    }
    let cursor = index + 1;
    let quote = "";
    while (cursor < text.length) {
      const current = text[cursor];
      if (quote) {
        if (current === quote) quote = "";
      } else if (current === '"' || current === "'") {
        quote = current;
      } else if (current === ">") {
        break;
      }
      cursor += 1;
    }
    if (cursor >= text.length) {
      out += text.slice(index);
      break;
    }
    const inner = text.slice(index + 1, cursor);
    if (/^[!/?a-zA-Z]/.test(inner)) {
      index = cursor + 1;
    } else {
      out += char;
      index += 1;
    }
  }
  return out;
};

export const stripHtmlToText = (raw: string): string => {
  let text = String(raw ?? "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr)\s*>/gi, "\n\n");
  text = stripTags(text);
  text = decodeEntities(text);
  text = text.replace(/\r\n?/g, "\n");
  const lines = text
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim());
  text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return text;
};

const truncateReview = (
  raw: string
): { review: string; truncated: boolean } => {
  const text = String(raw ?? "").trim();
  if (text.length <= MAX_REVIEW_LENGTH) {
    return { review: text, truncated: false };
  }
  return { review: text.slice(0, MAX_REVIEW_LENGTH), truncated: true };
};

const rowIssue = (
  fileName: string,
  rowNumber: number,
  reason: ImportReason,
  title: string,
  year: number | null,
  detail?: string
): ImportIssue => ({
  reason,
  detail,
  refs: [{ fileName, rowNumber }],
  title,
  year,
});

interface RowBuildContext {
  file: ParsedImportFile;
  record: CsvRecord;
  headerKeys: Set<string>;
  options: NormalizeImportOptions;
  notes: ImportNotes;
}

const resolveLetterboxdDate = (
  context: RowBuildContext
):
  | { ok: true; date: Date; usedFallback: boolean }
  | { ok: false; reason: ImportReason } => {
  const { record, headerKeys, options, notes } = context;
  const watchedRaw = String(record.values.watcheddate ?? "").trim();
  const dateRaw = String(record.values.date ?? "").trim();
  const hasDateColumn = headerKeys.has("date");

  if (watchedRaw) {
    const parsed = parseCalendarDate(watchedRaw);
    if (!parsed) return { ok: false, reason: "invalidDate" };
    return { ok: true, date: parsed, usedFallback: false };
  }

  if (dateRaw && hasDateColumn) {
    const parsed = parseCalendarDate(dateRaw);
    if (!parsed) return { ok: false, reason: "invalidDate" };
    notes.dateFallbackAvailable += 1;
    if (!options.useDateFallback) {
      return { ok: false, reason: "needsDateFallbackConfirmation" };
    }
    notes.dateFallbackUsed += 1;
    return { ok: true, date: parsed, usedFallback: true };
  }

  return { ok: false, reason: "missingWatchDate" };
};

const buildLetterboxdReview = (
  raw: string,
  notes: ImportNotes
): { review: string; truncated: boolean } => {
  const stripped = stripHtmlToText(raw);
  if (stripped.length > MAX_REVIEW_LENGTH) {
    notes.truncatedReviews += 1;
    return {
      review: stripped.slice(0, MAX_REVIEW_LENGTH),
      truncated: true,
    };
  }
  return { review: stripped, truncated: false };
};

const normalizeRow = (
  context: RowBuildContext
):
  | { ok: true; row: NormalizedImportRow }
  | { ok: false; issue: ImportIssue } => {
  const { file, record, headerKeys, notes } = context;
  const kind = file.kind as ImportFileKind;
  const values = record.values;
  const rowNumber = record.rowNumber;

  const title = firstValue(values, ["title", "name"]).trim();
  const tmdb = parseTmdbId(values.tmdbid ?? "");
  const yearParsed = parseYear(values.year ?? "");
  const issue = (
    reason: ImportReason,
    detail?: string
  ): { ok: false; issue: ImportIssue } => ({
    ok: false,
    issue: rowIssue(
      file.name,
      rowNumber,
      reason,
      title,
      yearParsed.value,
      detail
    ),
  });

  if (tmdb.invalid) return issue("invalidTmdbId");
  if (yearParsed.invalid) return issue("invalidYear");
  if (!title && tmdb.value == null) return issue("missingTitle");

  const year = yearParsed.value;
  const base = {
    fileName: file.name,
    rowNumber,
    kind,
    tmdbId: tmdb.value,
    title,
    year,
  };

  if (kind === "native-library" || kind === "native-diary") {
    const mediaKeyRaw = String(values.mediakey ?? "").trim();
    const mediaTypeRaw = String(values.mediatype ?? "").trim();
    const mediaType =
      mediaTypeRaw === "movie" || mediaTypeRaw === "tv"
        ? (mediaTypeRaw as MediaType)
        : null;
    if (
      !mediaType ||
      tmdb.value == null ||
      !mediaKeyRaw ||
      mediaKeyRaw !== itemKey(mediaType, tmdb.value)
    ) {
      return issue("invalidMediaKey");
    }
    const releaseDate = String(values.releasedate ?? "").trim();
    if (releaseDate && !parseCalendarDate(releaseDate)) {
      return issue("invalidDate");
    }
    const voteAverage = parseOptionalNumber(values.voteaverage ?? "");
    if (voteAverage.invalid) return issue("invalidNumber");
    const rating = parseAppRating(values.rating ?? "");
    if (rating.invalid) return issue("invalidRating");
    const tagsParsed = parseNativeTags(values.tags ?? "[]");
    if (tagsParsed.invalid) return issue("invalidTags");

    const nativeSnapshot: RequiredMediaSnapshot = {
      mediaType,
      tmdbId: tmdb.value,
      title,
      posterPath: String(values.posterpath ?? "").trim(),
      voteAverage: voteAverage.value,
      releaseDate,
    };

    if (kind === "native-library") {
      const statusRaw = String(values.status ?? "").trim();
      if (
        statusRaw &&
        !["watchlist", "watching", "watched", "dropped"].includes(statusRaw)
      ) {
        return issue("invalidStatus");
      }
      const status = (statusRaw || null) as WatchStatus | null;
      const favorite = parseBoolean(values.favorite ?? "");
      if (favorite.invalid) return issue("invalidBoolean");
      const liked = parseBoolean(values.liked ?? "");
      if (liked.invalid) return issue("invalidBoolean");
      const note = String(values.note ?? "");
      if (note.length > MAX_NOTE_LENGTH) return issue("noteTooLong");
      const addedAt = parseOptionalTimestamp(values.addedat ?? "");
      if (addedAt.invalid) return issue("invalidTimestamp");
      const watchedAt = parseOptionalTimestamp(values.watchedat ?? "");
      if (watchedAt.invalid) return issue("invalidTimestamp");
      const lastWatchedAt = parseOptionalTimestamp(values.lastwatchedat ?? "");
      if (lastWatchedAt.invalid) return issue("invalidTimestamp");
      const rewatchCount = parseNonNegativeInt(values.rewatchcount ?? "");
      if (rewatchCount.invalid) return issue("invalidNumber");

      const row: NormalizedImportRow = {
        ...base,
        year: year ?? (releaseDate ? Number(releaseYear(releaseDate)) || null : null),
        nativeSnapshot,
        libraryStatus: status,
        libraryMeta: {
          favorite: favorite.value,
          liked: liked.value,
          note,
          tags: tagsParsed.tags,
          addedAt: addedAt.value,
          watchedAt: watchedAt.value,
          lastWatchedAt: lastWatchedAt.value,
          rewatchCount: rewatchCount.value,
        },
        rating: rating.value,
        rating10Used: false,
        isDiary: false,
        rewatch: false,
        rewatchSpecified: false,
        review: "",
        reviewTruncated: false,
        containsSpoilers: false,
        tags: [],
      };
      return { ok: true, row };
    }

    const entryIdRaw = String(values.entryid ?? "").trim();
    if (!isValidEntryId(entryIdRaw)) return issue("invalidEntryId");
    const watchedOn = parseOptionalTimestamp(values.watchedon ?? "");
    if (watchedOn.invalid || !watchedOn.value) {
      return issue("invalidTimestamp");
    }
    const rewatch = parseBoolean(values.rewatch ?? "");
    if (rewatch.invalid) return issue("invalidBoolean");
    const review = truncateReview(String(values.review ?? ""));
    if (review.truncated) notes.truncatedReviews += 1;
    const containsSpoilers = parseBoolean(values.containsspoilers ?? "");
    if (containsSpoilers.invalid) return issue("invalidBoolean");
    const createdAt = parseOptionalTimestamp(values.createdat ?? "");
    if (createdAt.invalid) return issue("invalidTimestamp");

    const row: NormalizedImportRow = {
      ...base,
      year: year ?? (releaseDate ? Number(releaseYear(releaseDate)) || null : null),
      nativeSnapshot,
      rating: rating.value,
      rating10Used: false,
      isDiary: true,
      entryId: entryIdRaw,
      watchedOn: watchedOn.value,
      rewatch: rewatch.value,
      rewatchSpecified: headerKeys.has("rewatch"),
      review: review.review,
      reviewTruncated: review.truncated,
      containsSpoilers: containsSpoilers.value,
      tags: tagsParsed.tags,
      createdAt: createdAt.value,
    };
    return { ok: true, row };
  }

  if (kind === "letterboxd-watchlist" || kind === "letterboxd-watched") {
    const row: NormalizedImportRow = {
      ...base,
      letterboxdStatus: kind === "letterboxd-watchlist" ? "watchlist" : "watched",
      rating: null,
      rating10Used: false,
      isDiary: false,
      rewatch: false,
      rewatchSpecified: false,
      review: "",
      reviewTruncated: false,
      containsSpoilers: false,
      tags: [],
    };
    return { ok: true, row };
  }

  if (kind === "letterboxd-ratings") {
    const rating = parseLetterboxdRating(
      values.rating ?? "",
      values.rating10 ?? ""
    );
    if (rating.invalid) return issue("invalidRating");
    if (rating.rating == null) return issue("missingRating");
    if (rating.rating10Used) notes.rating10Chosen += 1;
    const row: NormalizedImportRow = {
      ...base,
      letterboxdStatus: "watched",
      rating: rating.rating,
      rating10Used: rating.rating10Used,
      isDiary: false,
      rewatch: false,
      rewatchSpecified: false,
      review: "",
      reviewTruncated: false,
      containsSpoilers: false,
      tags: [],
    };
    return { ok: true, row };
  }

  const rating =
    kind === "letterboxd-diary" || kind === "letterboxd-reviews"
      ? parseLetterboxdRating(values.rating ?? "", values.rating10 ?? "")
      : { rating: null, rating10Used: false, invalid: false };
  if (rating.invalid) return issue("invalidRating");
  if (rating.rating10Used) notes.rating10Chosen += 1;

  const dateResult = resolveLetterboxdDate(context);
  if (!dateResult.ok) return issue(dateResult.reason);

  const rewatch = parseBoolean(values.rewatch ?? "");
  if (rewatch.invalid) return issue("invalidBoolean");
  const rawReview = String(values.review ?? "");
  if (kind === "letterboxd-reviews" && !rawReview.trim()) {
    return issue("missingReview");
  }
  const review = buildLetterboxdReview(rawReview, notes);
  if (kind === "letterboxd-reviews" && !review.review) {
    return issue("missingReview");
  }

  const row: NormalizedImportRow = {
    ...base,
    letterboxdStatus: "watched",
    rating: rating.rating,
    rating10Used: rating.rating10Used,
    isDiary: true,
    watchedOn: dateResult.date,
    watchedOnFallback: dateResult.usedFallback,
    rewatch: rewatch.value,
    rewatchSpecified: headerKeys.has("rewatch"),
    review: review.review,
    reviewTruncated: review.truncated,
    containsSpoilers: false,
    tags: parseCommaTags(values.tags ?? ""),
    createdAt: null,
  };
  return { ok: true, row };
};

export const normalizeImportRows = (
  files: ParsedImportFile[],
  options: NormalizeImportOptions = {}
): NormalizeImportResult => {
  const rows: NormalizedImportRow[] = [];
  const invalidIssues: ImportIssue[] = [];
  const notes = EMPTY_NOTES();

  for (const file of files) {
    if (
      file.kind === "unsupported" ||
      file.error ||
      file.ignored ||
      !file.records.length
    ) {
      continue;
    }
    const headerKeys = new Set(file.headers.filter(Boolean));
    if (isLetterboxdKind(file.kind)) notes.hasLetterboxd = true;
    if (isNativeKind(file.kind)) notes.hasNative = true;

    for (const record of file.records) {
      const result = normalizeRow({
        file,
        record,
        headerKeys,
        options,
        notes,
      });
      if (result.ok) {
        rows.push(result.row);
      } else {
        invalidIssues.push(result.issue);
      }
    }
  }

  return { rows, invalidIssues, notes };
};

const existingMediaKey = (entry: {
  mediaKey?: string | null;
  mediaType: MediaType;
  tmdbId: number;
}): string => entry.mediaKey || itemKey(entry.mediaType, entry.tmdbId);

const toDateOrNull = (value: unknown): Date | null => {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value : null;
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    try {
      const date = (value as { toDate: () => Date }).toDate();
      return Number.isFinite(date.getTime()) ? date : null;
    } catch {
      return null;
    }
  }
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date : null;
  }
  return null;
};

const millisOf = (value: unknown): number | null => {
  const date = toDateOrNull(value);
  return date ? date.getTime() : null;
};

const sameMillis = (a: Date | null, b: unknown): boolean => {
  const left = a ? a.getTime() : null;
  const right = millisOf(b);
  return left === right;
};

const sameTags = (
  a: string[] | null | undefined,
  b: string[] | null | undefined
): boolean => {
  const left = normalizeTags(Array.isArray(a) ? a : []).map((tag) =>
    tag.toLowerCase()
  );
  const right = normalizeTags(Array.isArray(b) ? b : []).map((tag) =>
    tag.toLowerCase()
  );
  if (left.length !== right.length) return false;
  const sortedLeft = [...left].sort();
  const sortedRight = [...right].sort();
  return sortedLeft.every((tag, index) => tag === sortedRight[index]);
};

const yearFromRelease = (releaseDate: string): number | null => {
  const year = Number(releaseYear(releaseDate));
  return Number.isFinite(year) && year > 0 ? year : null;
};

interface PlannedGroupResult {
  conflict?: { fields: Set<string>; existing: boolean };
  alreadyPresent?: boolean;
  item?: ImportPlanItem;
}

export const buildImportPlan = (input: BuildImportPlanInput): ImportPlan => {
  const {
    rowsFound,
    matchedRows,
    invalidIssues,
    unmatchedIssues,
    ambiguousIssues,
    existingLibrary,
    existingDiary,
    notes,
    generateId,
    fileSummaries,
    fatalError,
    replaceExisting = false,
  } = input;

  if (fatalError) {
    return {
      fileSummaries,
      items: [],
      issues: {
        invalid: [...invalidIssues],
        unmatched: [],
        ambiguous: [],
        conflicts: [],
      },
      counts: {
        rowsFound,
        titlesMerged: 0,
        matchedRows: 0,
        willImport: 0,
        alreadyPresent: 0,
        overwritesExisting: 0,
        conflicts: 0,
        unmatched: 0,
        ambiguous: 0,
        invalid: invalidIssues.length,
      },
      notes,
      sampleMatches: [],
      fatalError,
    };
  }

  const existingLibraryByKey = new Map<string, LibraryEntry>();
  for (const entry of existingLibrary) {
    existingLibraryByKey.set(
      entry.id || itemKey(entry.mediaType, entry.tmdbId),
      entry
    );
  }

  const existingDiaryById = new Map<string, DiaryEntry>();
  const existingDiaryByNaturalKey = new Map<string, DiaryEntry[]>();
  const existingDiaryByMedia = new Map<string, DiaryEntry[]>();
  for (const entry of existingDiary) {
    const key = existingMediaKey(entry);
    existingDiaryById.set(entry.id, entry);
    const natural = `${key}|${calendarDate(entry.watchedOn)}`;
    const naturalList = existingDiaryByNaturalKey.get(natural) ?? [];
    naturalList.push(entry);
    existingDiaryByNaturalKey.set(natural, naturalList);
    const mediaList = existingDiaryByMedia.get(key) ?? [];
    mediaList.push(entry);
    existingDiaryByMedia.set(key, mediaList);
  }

  const groups = new Map<string, MatchedImportRow[]>();
  for (const row of matchedRows) {
    const key = itemKey(row.media.mediaType, row.media.tmdbId);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const planGroup = (mediaKey: string, rows: MatchedImportRow[]): PlannedGroupResult => {
    const media: RequiredMediaSnapshot = {
      mediaType: rows[0].media.mediaType,
      tmdbId: rows[0].media.tmdbId,
      title: "",
      posterPath: "",
      releaseDate: "",
      voteAverage: null,
    };
    for (const row of rows) {
      if (!media.title && row.media.title) media.title = row.media.title;
      if (!media.posterPath && row.media.posterPath) {
        media.posterPath = row.media.posterPath;
      }
      if (!media.releaseDate && row.media.releaseDate) {
        media.releaseDate = row.media.releaseDate;
      }
      if (media.voteAverage == null && row.media.voteAverage != null) {
        media.voteAverage = row.media.voteAverage;
      }
    }
    const displayTitle = media.title || rows[0].title || mediaKey;
    const displayYear =
      yearFromRelease(media.releaseDate) ??
      rows.find((row) => row.year != null)?.year ??
      null;

    const fields = new Set<string>();
    let existingConflict = false;

    const nativeLibraryRows = rows.filter(
      (row) => row.kind === "native-library" && row.libraryMeta
    );
    const nativeMeta = nativeLibraryRows[0]?.libraryMeta;
    const letterboxdRows = rows.filter((row) =>
      isLetterboxdKind(row.kind)
    );
    const diaryRows = rows.filter((row) => row.isDiary);

    if (nativeLibraryRows.length > 1) {
      const statuses = new Set(
        nativeLibraryRows
          .map((row) => row.libraryStatus ?? null)
          .filter((status): status is WatchStatus => status != null)
      );
      if (statuses.size > 1) fields.add("status");
      const firstMeta = nativeLibraryRows[0].libraryMeta!;
      for (const row of nativeLibraryRows.slice(1)) {
        const meta = row.libraryMeta!;
        if (meta.favorite !== firstMeta.favorite) fields.add("library");
        if (meta.liked !== firstMeta.liked) fields.add("library");
        if (meta.note !== firstMeta.note) fields.add("library");
        if (!sameTags(meta.tags, firstMeta.tags)) fields.add("library");
        if (!sameMillis(meta.addedAt, firstMeta.addedAt)) fields.add("library");
        if (!sameMillis(meta.watchedAt, firstMeta.watchedAt)) {
          fields.add("library");
        }
        if (!sameMillis(meta.lastWatchedAt, firstMeta.lastWatchedAt)) {
          fields.add("library");
        }
        if (meta.rewatchCount !== firstMeta.rewatchCount) {
          fields.add("library");
        }
      }
    }

    const nativeStatuses = new Set(
      nativeLibraryRows
        .map((row) => row.libraryStatus ?? null)
        .filter((status): status is WatchStatus => status != null)
    );
    const nativeStatus = nativeStatuses.size === 1
      ? [...nativeStatuses][0]
      : null;
    const hasNativeLibraryRow = nativeLibraryRows.length > 0;

    const letterboxdWatched = letterboxdRows.some(
      (row) => row.letterboxdStatus === "watched"
    );
    const letterboxdWatchlist = letterboxdRows.some(
      (row) => row.letterboxdStatus === "watchlist"
    );
    const letterboxdStatus: WatchStatus | null = letterboxdWatched
      ? "watched"
      : letterboxdWatchlist
      ? "watchlist"
      : diaryRows.length > 0
      ? "watched"
      : null;

    let desiredStatus: WatchStatus | null = null;
    if (hasNativeLibraryRow) {
      desiredStatus = nativeStatus;
      if (letterboxdStatus != null && letterboxdStatus !== nativeStatus) {
        fields.add("status");
      }
    } else {
      desiredStatus = letterboxdStatus;
    }

    const ratingValues = new Set<number>();
    for (const row of rows) {
      if (
        (row.kind === "letterboxd-ratings" ||
          row.kind === "native-library") &&
        row.rating != null
      ) {
        ratingValues.add(row.rating);
      }
    }
    if (ratingValues.size > 1) fields.add("rating");
    const libraryRating =
      ratingValues.size === 1 ? [...ratingValues][0] : null;

    interface DiaryDraft {
      dateKey: string;
      watchedOn: Date;
      rewatch: boolean;
      rating: number | null;
      review: string;
      containsSpoilers: boolean;
      tags: string[];
      entryId?: string;
      createdAt: Date | null;
      isNative: boolean;
    }

    const diaryGroups = new Map<string, MatchedImportRow[]>();
    for (const row of diaryRows) {
      if (!row.watchedOn) continue;
      const dateKey = calendarDate(row.watchedOn);
      const list = diaryGroups.get(dateKey) ?? [];
      list.push(row);
      diaryGroups.set(dateKey, list);
    }

    const drafts: DiaryDraft[] = [];
    for (const [dateKey, dateRows] of diaryGroups) {
      const ratings = new Set<number>();
      const reviews = new Set<string>();
      const rewatchValues = new Set<boolean>();
      const entryIds = new Set<string>();
      for (const row of dateRows) {
        if (row.rating != null) ratings.add(row.rating);
        if (row.review) reviews.add(row.review);
        if (row.rewatchSpecified) rewatchValues.add(row.rewatch);
        if (row.entryId) entryIds.add(row.entryId);
      }
      if (ratings.size > 1) fields.add("rating");
      if (reviews.size > 1) fields.add("review");
      if (rewatchValues.size > 1) fields.add("rewatch");
      if (entryIds.size > 1) fields.add("diary");

      const nativeDateRow = dateRows.find(
        (row) => row.kind === "native-diary" && row.watchedOn
      );
      const watchedOn = nativeDateRow?.watchedOn ?? dateRows[0].watchedOn!;
      const tagSource = normalizeTags(dateRows.flatMap((row) => row.tags));
      const createdAt =
        dateRows.find((row) => row.createdAt != null)?.createdAt ?? null;
      drafts.push({
        dateKey,
        watchedOn,
        rewatch: rewatchValues.has(true)
          ? true
          : rewatchValues.size === 1
          ? [...rewatchValues][0]
          : false,
        rating: ratings.size === 1 ? [...ratings][0] : null,
        review: reviews.size === 1 ? [...reviews][0] : "",
        containsSpoilers: dateRows.some((row) => row.containsSpoilers),
        tags: tagSource,
        entryId: entryIds.size === 1 ? [...entryIds][0] : undefined,
        createdAt,
        isNative: dateRows.some((row) => row.kind === "native-diary"),
      });
    }

    if (fields.size > 0) {
      return { conflict: { fields, existing: existingConflict } };
    }

    if (libraryRating != null) {
      for (const draft of drafts) {
        if (draft.rating != null && draft.rating !== libraryRating) {
          fields.add("rating");
        } else if (draft.rating == null) {
          draft.rating = libraryRating;
        }
      }
      if (fields.size > 0) {
        return { conflict: { fields, existing: existingConflict } };
      }
    }

    const latestRatedDraft = [...drafts]
      .filter((draft) => draft.rating != null)
      .sort((a, b) => b.watchedOn.getTime() - a.watchedOn.getTime())[0];
    const importRating =
      libraryRating != null
        ? libraryRating
        : latestRatedDraft?.rating ?? null;

    const diaryMatchesExisting = (
      existing: DiaryEntry,
      draft: DiaryDraft
    ): boolean =>
      existingMediaKey(existing) === mediaKey &&
      calendarDate(existing.watchedOn) === draft.dateKey &&
      (existing.rewatch === true) === draft.rewatch &&
      (existing.rating ?? null) === draft.rating &&
      String(existing.review || "") === draft.review &&
      (existing.containsSpoilers === true) === draft.containsSpoilers &&
      sameTags(existing.tags, draft.tags);

    const newDrafts: DiaryDraft[] = [];
    const updatedDrafts: Array<{ draft: DiaryDraft; existing: DiaryEntry }> = [];
    const updatedExistingIds = new Set<string>();
    for (const draft of drafts) {
      const byId = draft.entryId
        ? existingDiaryById.get(draft.entryId)
        : undefined;
      const naturalMatches =
        existingDiaryByNaturalKey.get(`${mediaKey}|${draft.dateKey}`) ?? [];
      const naturalMatch =
        naturalMatches.length === 1 ? naturalMatches[0] : null;
      const match = byId ?? naturalMatch;

      if (byId && existingMediaKey(byId) !== mediaKey) {
        fields.add("diary");
        existingConflict = true;
        continue;
      }
      if (!byId && naturalMatches.length > 1) {
        if (!naturalMatches.every((entry) => diaryMatchesExisting(entry, draft))) {
          fields.add("diary");
          existingConflict = true;
        }
        continue;
      }
      if (match) {
        if (diaryMatchesExisting(match, draft)) {
          continue;
        }
        if (replaceExisting && draft.isNative) {
          const existingHasReview =
            match.hasReview === true || Boolean(match.reviewId);
          if (existingHasReview && draft.review.length === 0) {
            fields.add("diary");
            existingConflict = true;
            continue;
          }
          if (updatedExistingIds.has(match.id)) {
            fields.add("diary");
            existingConflict = true;
            continue;
          }
          updatedExistingIds.add(match.id);
          updatedDrafts.push({ draft, existing: match });
        } else {
          fields.add("diary");
          existingConflict = true;
        }
      } else {
        newDrafts.push(draft);
      }
    }

    if (fields.size > 0) {
      return { conflict: { fields, existing: existingConflict } };
    }

    const hasNativeRows =
      hasNativeLibraryRow || rows.some((row) => row.kind === "native-diary");

    const existing = existingLibraryByKey.get(mediaKey) ?? null;
    const existingStatus: WatchStatus | null = existing?.status ?? null;
    const existingRating: number | null = existing?.rating ?? null;

    let mergedStatus: WatchStatus | null = desiredStatus;
    if (!existing) {
      mergedStatus = desiredStatus;
    } else if (replaceExisting && hasNativeRows) {
      if (hasNativeLibraryRow) {
        mergedStatus = nativeStatus;
      } else if (desiredStatus != null) {
        mergedStatus = desiredStatus;
      } else {
        mergedStatus = existingStatus;
      }
    } else if (desiredStatus == null) {
      mergedStatus = existingStatus;
    } else if (existingStatus == null) {
      mergedStatus = desiredStatus;
    } else if (existingStatus === desiredStatus) {
      mergedStatus = existingStatus;
    } else if (existingStatus === "watchlist" && desiredStatus === "watched") {
      mergedStatus = "watched";
    } else if (existingStatus === "watched" && desiredStatus === "watchlist") {
      mergedStatus = "watched";
    } else {
      fields.add("status");
      existingConflict = true;
    }

    let mergedRating: number | null = existingRating;
    if (replaceExisting && hasNativeRows) {
      const nativeLibraryRating = hasNativeLibraryRow
        ? nativeLibraryRows[0].rating ?? null
        : null;
      const desiredRating = hasNativeLibraryRow
        ? nativeLibraryRating ?? importRating
        : importRating;
      if (desiredRating != null) {
        mergedRating = desiredRating;
      } else if (hasNativeLibraryRow) {
        mergedRating = null;
      }
    } else if (importRating != null) {
      if (existingRating != null && existingRating !== importRating) {
        fields.add("rating");
        existingConflict = true;
      } else {
        mergedRating = existingRating ?? importRating;
      }
    }

    if (fields.size > 0) {
      return { conflict: { fields, existing: existingConflict } };
    }

    const desiredSnapshot: RequiredMediaSnapshot = existing
      ? {
          mediaType: existing.mediaType,
          tmdbId: existing.tmdbId,
          title: existing.title || media.title,
          posterPath: existing.posterPath || media.posterPath,
          releaseDate: existing.releaseDate || media.releaseDate,
          voteAverage: existing.voteAverage ?? media.voteAverage,
        }
      : { ...media };

    const allDiaryMilestones: Array<{ watchedOn: Date; rewatch: boolean }> = [];
    for (const entry of existingDiaryByMedia.get(mediaKey) ?? []) {
      if (updatedExistingIds.has(entry.id)) continue;
      const date = toDateOrNull(entry.watchedOn);
      if (date) {
        allDiaryMilestones.push({ watchedOn: date, rewatch: entry.rewatch === true });
      }
    }
    for (const draft of newDrafts) {
      allDiaryMilestones.push({
        watchedOn: draft.watchedOn,
        rewatch: draft.rewatch,
      });
    }
    for (const { draft } of updatedDrafts) {
      allDiaryMilestones.push({
        watchedOn: draft.watchedOn,
        rewatch: draft.rewatch,
      });
    }
    const computedHistory = (() => {
      if (!allDiaryMilestones.length) {
        return { watchedAt: null as Date | null, lastWatchedAt: null as Date | null, rewatchCount: 0 };
      }
      const sorted = [...allDiaryMilestones].sort(
        (a, b) => a.watchedOn.getTime() - b.watchedOn.getTime()
      );
      return {
        watchedAt: sorted[0].watchedOn,
        lastWatchedAt: sorted[sorted.length - 1].watchedOn,
        rewatchCount: sorted.filter((entry) => entry.rewatch).length,
      };
    })();

    let desiredWatchedAt: Date | null;
    let desiredLastWatchedAt: Date | null;
    let desiredRewatchCount: number;
    if (!existing) {
      if (allDiaryMilestones.length) {
        desiredWatchedAt = computedHistory.watchedAt;
        desiredLastWatchedAt = computedHistory.lastWatchedAt;
        desiredRewatchCount = computedHistory.rewatchCount;
      } else {
        desiredWatchedAt = nativeMeta?.watchedAt ?? null;
        desiredLastWatchedAt = nativeMeta?.lastWatchedAt ?? null;
        desiredRewatchCount = nativeMeta?.rewatchCount ?? 0;
      }
    } else if (newDrafts.length > 0 || updatedDrafts.length > 0) {
      desiredWatchedAt = computedHistory.watchedAt;
      desiredLastWatchedAt = computedHistory.lastWatchedAt;
      desiredRewatchCount = computedHistory.rewatchCount;
    } else if (replaceExisting && hasNativeLibraryRow) {
      desiredWatchedAt = nativeMeta?.watchedAt ?? null;
      desiredLastWatchedAt = nativeMeta?.lastWatchedAt ?? null;
      desiredRewatchCount = nativeMeta?.rewatchCount ?? 0;
    } else {
      desiredWatchedAt =
        toDateOrNull(existing.watchedAt) ?? nativeMeta?.watchedAt ?? null;
      desiredLastWatchedAt =
        toDateOrNull(existing.lastWatchedAt) ??
        nativeMeta?.lastWatchedAt ??
        null;
      desiredRewatchCount =
        existing.rewatchCount != null &&
        !(existing.rewatchCount === 0 && (nativeMeta?.rewatchCount ?? 0) > 0)
          ? existing.rewatchCount
          : nativeMeta?.rewatchCount ?? existing.rewatchCount ?? 0;
    }

    const useNativeLibraryValues =
      replaceExisting && hasNativeLibraryRow && Boolean(nativeMeta);
    const favorite = useNativeLibraryValues
      ? nativeMeta!.favorite
      : existing
      ? existing.favorite ?? nativeMeta?.favorite ?? false
      : nativeMeta?.favorite ?? false;
    const liked = useNativeLibraryValues
      ? nativeMeta!.liked
      : existing
      ? existing.liked ?? nativeMeta?.liked ?? false
      : nativeMeta?.liked ?? false;
    const note = useNativeLibraryValues
      ? nativeMeta!.note
      : existing
      ? existing.note ?? nativeMeta?.note ?? ""
      : nativeMeta?.note ?? "";
    const tags = useNativeLibraryValues
      ? nativeMeta!.tags
      : existing
      ? Array.isArray(existing.tags)
        ? existing.tags
        : nativeMeta?.tags ?? []
      : nativeMeta?.tags ?? [];
    const desiredAddedAt =
      replaceExisting && hasNativeLibraryRow ? nativeMeta?.addedAt ?? null : null;

    const newDiaryEntries: PlannedDiaryEntry[] = newDrafts.map((draft) => {
      const entryId = draft.entryId || generateId();
      return {
        entryId,
        snapshot: desiredSnapshot,
        mediaKey,
        watchedOn: draft.watchedOn,
        rewatch: draft.rewatch,
        rating: draft.rating,
        review: draft.review,
        containsSpoilers: draft.containsSpoilers,
        tags: draft.tags,
        hasReview: draft.review.length > 0,
        reviewAction: draft.review.length > 0 ? "create" : "none",
        isUpdate: false,
        createdAt: draft.createdAt,
      };
    });
    const updatedDiaryEntries: PlannedDiaryEntry[] = updatedDrafts.map(
      ({ draft, existing: existingEntry }) => {
        const existingHasReview =
          existingEntry.hasReview === true || Boolean(existingEntry.reviewId);
        const hasReview = draft.review.length > 0;
        const reviewAction: PlannedReviewAction = hasReview
          ? existingHasReview
            ? "update"
            : "create"
          : "none";
        return {
          entryId: existingEntry.id,
          snapshot: desiredSnapshot,
          mediaKey,
          watchedOn: draft.watchedOn,
          rewatch: draft.rewatch,
          rating: draft.rating,
          review: draft.review,
          containsSpoilers: draft.containsSpoilers,
          tags: draft.tags,
          hasReview,
          reviewAction,
          isUpdate: true,
          createdAt:
            draft.createdAt ?? toDateOrNull(existingEntry.createdAt),
        };
      }
    );
    const plannedDiaryEntries = [
      ...newDiaryEntries,
      ...updatedDiaryEntries,
    ];

    let library: PlannedLibrary | null = null;
    if (!existing) {
      library = {
        create: true,
        snapshot: desiredSnapshot,
        status: mergedStatus,
        favorite,
        liked,
        rating: mergedRating,
        ratingChanged: mergedRating != null,
        watchedAt: desiredWatchedAt,
        lastWatchedAt: desiredLastWatchedAt,
        rewatchCount: desiredRewatchCount,
        note,
        tags,
        addedAt: nativeMeta?.addedAt ?? null,
      };
    } else {
      const snapshotChanged =
        desiredSnapshot.title !== existing.title ||
        desiredSnapshot.posterPath !== (existing.posterPath ?? "") ||
        desiredSnapshot.releaseDate !== (existing.releaseDate ?? "") ||
        desiredSnapshot.voteAverage !== (existing.voteAverage ?? null);
      const statusChanged = mergedStatus !== existingStatus;
      const ratingChanged = mergedRating !== existingRating;
      const favoriteChanged = favorite !== (existing.favorite ?? false);
      const likedChanged = liked !== (existing.liked ?? false);
      const noteChanged = note !== (existing.note ?? "");
      const tagsChanged = !sameTags(tags, existing.tags ?? []);
      const historyChanged =
        !sameMillis(desiredWatchedAt, existing.watchedAt) ||
        !sameMillis(desiredLastWatchedAt, existing.lastWatchedAt) ||
        desiredRewatchCount !== (existing.rewatchCount ?? 0);
      const addedAtChanged =
        desiredAddedAt != null && !sameMillis(desiredAddedAt, existing.addedAt);

      if (
        snapshotChanged ||
        statusChanged ||
        ratingChanged ||
        favoriteChanged ||
        likedChanged ||
        noteChanged ||
        tagsChanged ||
        historyChanged ||
        addedAtChanged
      ) {
        library = {
          create: false,
          snapshot: desiredSnapshot,
          status: mergedStatus,
          favorite,
          liked,
          rating: mergedRating,
          ratingChanged,
          watchedAt: desiredWatchedAt,
          lastWatchedAt: desiredLastWatchedAt,
          rewatchCount: desiredRewatchCount,
          note,
          tags,
          addedAt: desiredAddedAt,
        };
      }
    }

    if (!library && plannedDiaryEntries.length === 0) {
      return { alreadyPresent: true };
    }

    const overwritesExisting =
      (replaceExisting &&
        Boolean(existing) &&
        Boolean(library) &&
        hasNativeRows) ||
      plannedDiaryEntries.some((entry) => entry.isUpdate);

    return {
      item: {
        mediaKey,
        title: displayTitle,
        year: displayYear,
        library,
        diary: plannedDiaryEntries,
        overwritesExisting,
      },
    };
  };

  const items: ImportPlanItem[] = [];
  const conflictIssues: ImportIssue[] = [];
  const sampleMatches: ImportSampleMatch[] = [];
  let alreadyPresent = 0;
  let overwritesExisting = 0;

  for (const [mediaKey, rows] of groups) {
    if (sampleMatches.length < 5) {
      const first = rows[0];
      sampleMatches.push({
        mediaKey,
        title: first.media.title || first.title || mediaKey,
        year:
          yearFromRelease(first.media.releaseDate) ??
          rows.find((row) => row.year != null)?.year ??
          null,
      });
    }

    const result = planGroup(mediaKey, rows);
    if (result.conflict) {
      const detail = [...result.conflict.fields].sort().join(", ");
      const first = rows[0];
      conflictIssues.push({
        reason: result.conflict.existing
          ? "existingConflict"
          : "conflictingFields",
        detail,
        refs: rows.map((row) => ({
          fileName: row.fileName,
          rowNumber: row.rowNumber,
        })),
        title: first.media.title || first.title || mediaKey,
        year:
          yearFromRelease(first.media.releaseDate) ??
          rows.find((row) => row.year != null)?.year ??
          null,
      });
    } else if (result.item) {
      items.push(result.item);
      if (result.item.overwritesExisting) overwritesExisting += 1;
    } else {
      alreadyPresent += 1;
    }
  }

  const issues: Record<ImportIssueCategory, ImportIssue[]> = {
    invalid: [...invalidIssues],
    unmatched: [...unmatchedIssues],
    ambiguous: [...ambiguousIssues],
    conflicts: conflictIssues,
  };

  const counts: ImportPlanCounts = {
    rowsFound,
    titlesMerged: groups.size,
    matchedRows: matchedRows.length,
    willImport: items.length,
    alreadyPresent,
    overwritesExisting,
    conflicts: issues.conflicts.length,
    unmatched: issues.unmatched.length,
    ambiguous: issues.ambiguous.length,
    invalid: issues.invalid.length,
  };

  return {
    fileSummaries,
    items,
    issues,
    counts,
    notes,
    sampleMatches,
  };
};
