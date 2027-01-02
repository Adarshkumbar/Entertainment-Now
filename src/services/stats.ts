import dayjs from "dayjs";
import type { FirestoreError } from "firebase/firestore";

import { fetchDataFromApi } from "../utils/api";
import type {
  DiaryEntry,
  LibraryEntry,
  MediaType,
  ProfileStats,
  TimeValue,
  TvProgress,
  UserProfile,
} from "../types/domain";
import { itemKey, RATING_MAX, RATING_MIN } from "./media";
import { subscribeLibrary } from "./library";
import { subscribeUserDiary } from "./reviews";
import { subscribeAllTvProgress } from "./tvProgress";
import { getDayjsLocale, getLocale, getTmdbLanguage, t } from "../i18n";
import type { Locale } from "../i18n";

const cacheKeyFor = (locale: string) => `enow:titleDetails:v2:${locale}`;
const CACHE_TTL = 30 * 24 * 60 * 60 * 1000;
const DETAIL_CHUNK = 4;
const MAX_ENRICH = 250;
const TV_EPISODES_PER_LOG = 10;
const TV_DEFAULT_EPISODE_MINUTES = 45;
const YEAR_IN_REVIEW_MIN_LOGS = 10;

export interface StatsGenre {
  id?: number;
  name: string;
}

export interface TitleDetails {
  genres: StatsGenre[];
  runtime: number | null;
  episodeRuntime: number[];
}

export interface MediaKeyItem {
  mediaType: MediaType;
  tmdbId: number;
}

type StatsTimeValue = TimeValue | Date | string | number;

export interface StatsMediaRef {
  mediaType?: MediaType | null;
  tmdbId?: number | string | null;
  mediaKey?: string | null;
  watchedOn?: StatsTimeValue;
  addedAt?: StatsTimeValue;
  createdAt?: StatsTimeValue;
  releaseDate?: string | null;
}

export type StatsMediaFilter = "all" | "movie" | "tv";

export interface StatsData {
  library: LibraryEntry[];
  diary: DiaryEntry[];
  tvProgress: TvProgress[];
}

export interface StatsMonthCount {
  label: string;
  count: number;
}

export interface StatsGenreBreakdown {
  name: string;
  count: number;
  percent: number;
}

export interface StatsDecadeCount {
  label: string;
  count: number;
}

export interface StatsRatingBucket {
  rating: number;
  count: number;
}

export interface StatsTopTitle {
  key: string;
  mediaType: MediaType | "";
  tmdbId: number | string | null;
  title: string;
  posterPath: string;
  releaseDate: string;
  rating: number;
  watchedOn: number;
  favorite: boolean;
  genres: string[];
  count: number;
}

export interface StatsWatchMark {
  title: string;
  date: number;
}

export interface StatsStatusCounts {
  watchlist: number;
  watching: number;
  watched: number;
  dropped: number;
}

export interface StatsYearInReview {
  available: boolean;
  eligible: boolean;
  datedLogs: number;
  minLogs: number;
}

export interface StatsSummary {
  year: number | null;
  hasData: boolean;
  watches: number;
  uniqueTitles: number;
  undatedCount: number;
  movieCount: number;
  showCount: number;
  rewatchCount: number;
  reviewCount: number;
  favorites: number;
  watchlist: number;
  ratedCount: number;
  averageRating: number | null;
  hours: number | null;
  hoursEstimated: boolean;
  trackedEpisodes: number;
  longestStreak: number;
  currentStreak: number;
  firstWatch: StatsWatchMark | null;
  lastWatch: StatsWatchMark | null;
  busiestMonth: StatsMonthCount | null;
  mostWatched: { title: string; count: number } | null;
  monthCounts: StatsMonthCount[];
  genres: StatsGenreBreakdown[];
  decades: StatsDecadeCount[];
  histogram: StatsRatingBucket[];
  topTitles: StatsTopTitle[];
  statusCounts: StatsStatusCounts;
  profileStats: ProfileStats | null;
  yearInReview: StatsYearInReview;
}

export interface BuildStatsInput {
  library?: readonly LibraryEntry[];
  diary?: readonly DiaryEntry[];
  tvProgress?: readonly TvProgress[];
  details?: Record<string, TitleDetails>;
  profile?: Pick<UserProfile, "stats"> | null;
  year?: number | null;
  locale?: Locale;
  mediaFilter?: StatsMediaFilter;
}

interface RawTitleDetails {
  genres?: Array<{ id?: number; name?: string | null } | null> | null;
  runtime?: number | string | null;
  episode_run_time?: Array<number | string | null> | null;
}

interface TitleDetailsCacheFile {
  savedAt?: number;
  items?: Record<string, TitleDetails>;
}

const detailsMemory = new Map<string, Map<string, TitleDetails>>();

const memoryFor = (locale: string): Map<string, TitleDetails> => {
  let memory = detailsMemory.get(locale);
  if (!memory) {
    memory = new Map();
    detailsMemory.set(locale, memory);
  }
  return memory;
};

const readCache = (locale: string): Map<string, TitleDetails> => {
  const result = new Map(memoryFor(locale));
  try {
    const raw = localStorage.getItem(cacheKeyFor(locale));
    if (!raw) return result;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return result;
    const cache = parsed as TitleDetailsCacheFile;
    if (Date.now() - (cache.savedAt || 0) > CACHE_TTL) return result;
    Object.entries(cache.items || {}).forEach(([key, value]) => {
      if (!result.has(key)) result.set(key, value);
    });
  } catch {
    return result;
  }
  return result;
};

const writeCache = (locale: string, cache: Map<string, TitleDetails>): void => {
  const memory = memoryFor(locale);
  memory.clear();
  cache.forEach((value, key) => memory.set(key, value));
  try {
    localStorage.setItem(
      cacheKeyFor(locale),
      JSON.stringify({
        savedAt: Date.now(),
        items: Object.fromEntries(cache),
      })
    );
  } catch {
    return;
  }
};

export const uniqueMediaKeys = (
  library: readonly StatsMediaRef[] = [],
  diary: readonly StatsMediaRef[] = []
): MediaKeyItem[] => {
  const seen = new Map<string, MediaKeyItem>();
  [...library, ...diary].forEach((entry) => {
    const mediaType = entry?.mediaType;
    const tmdbId = Number(entry?.tmdbId);
    if (!mediaType || !Number.isFinite(tmdbId) || tmdbId <= 0) return;
    const key = entry?.mediaKey || itemKey(mediaType, tmdbId);
    if (!seen.has(key)) seen.set(key, { mediaType, tmdbId });
  });
  return [...seen.values()];
};

export interface FetchTitleDetailsOptions {
  onProgress?: (details: Map<string, TitleDetails>) => void;
}

export const readCachedTitleDetails = (
  locale: Locale = getLocale()
): Map<string, TitleDetails> => readCache(locale);

export const fetchTitleDetailsMap = async (
  items: readonly MediaKeyItem[] = [],
  options: FetchTitleDetailsOptions = {}
): Promise<Map<string, TitleDetails>> => {
  const locale = getLocale();
  const cache = readCache(locale);
  const missing: Array<MediaKeyItem & { key: string }> = [];
  const seen = new Set<string>();

  items.forEach((item) => {
    if (!item?.mediaType || !Number.isFinite(Number(item?.tmdbId))) return;
    const tmdbId = Number(item.tmdbId);
    const key = itemKey(item.mediaType, tmdbId);
    if (seen.has(key) || cache.has(key)) return;
    seen.add(key);
    if (missing.length < MAX_ENRICH) {
      missing.push({ key, mediaType: item.mediaType, tmdbId });
    }
  });

  for (let i = 0; i < missing.length; i += DETAIL_CHUNK) {
    const chunk = missing.slice(i, i + DETAIL_CHUNK);
    const results = await Promise.allSettled(
      chunk.map(async ({ key, mediaType, tmdbId }): Promise<
        [string, TitleDetails]
      > => {
        const data = await fetchDataFromApi<RawTitleDetails>(
          `/${mediaType}/${tmdbId}`,
          { language: getTmdbLanguage(locale) }
        );
        return [
          key,
          {
            genres: (data?.genres || [])
              .filter(
                (genre): genre is { id?: number; name: string } =>
                  Boolean(genre?.name)
              )
              .map((genre) => ({ id: genre.id, name: genre.name })),
            runtime: Number(data?.runtime) || null,
            episodeRuntime: (data?.episode_run_time || [])
              .map((value) => Number(value))
              .filter((value) => Number.isFinite(value) && value > 0),
          },
        ];
      })
    );
    let changed = false;
    results.forEach((result) => {
      if (result.status === "fulfilled") {
        const [key, details] = result.value;
        cache.set(key, details);
        changed = true;
      }
    });
    if (changed) {
      writeCache(locale, cache);
      options.onProgress?.(new Map(cache));
    }
  }

  return cache;
};

export const subscribeStatsData = (
  uid: string | null | undefined,
  onData: (data: StatsData) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  const state: {
    library: LibraryEntry[] | null;
    diary: DiaryEntry[] | null;
    tvProgress: TvProgress[] | null;
  } = { library: null, diary: null, tvProgress: null };
  const emit = () => {
    if (state.library && state.diary && state.tvProgress) {
      onData({
        library: state.library,
        diary: state.diary,
        tvProgress: state.tvProgress,
      });
    }
  };
  const unsubLibrary = subscribeLibrary(
    uid,
    (data) => {
      state.library = data;
      emit();
    },
    onError
  );
  const unsubDiary = subscribeUserDiary(
    uid,
    (data) => {
      state.diary = data;
      emit();
    },
    onError
  );
  const unsubProgress = subscribeAllTvProgress(
    uid,
    (data) => {
      state.tvProgress = data;
      emit();
    },
    onError
  );
  return () => {
    unsubLibrary();
    unsubDiary();
    unsubProgress();
  };
};

const millisOf = (value: unknown): number => {
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis?: unknown }).toMillis === "function"
  ) {
    return Number((value as { toMillis: () => number }).toMillis());
  }
  if (value instanceof Date) return value.getTime();
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0) return numeric;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : 0;
};

const ratingOf = (value: unknown): number | null => {
  if (value == null) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) &&
    numeric >= RATING_MIN &&
    numeric <= RATING_MAX
    ? numeric
    : null;
};

const keyOf = (entry: StatsMediaRef | null | undefined): string =>
  entry?.mediaKey || itemKey(entry?.mediaType, entry?.tmdbId);

interface StatsMediaRecord extends StatsMediaRef {
  id?: string;
  title?: string;
  posterPath?: string;
  favorite?: boolean;
  rating?: number | null;
}

export const getStatsYears = (
  library: readonly StatsMediaRef[] = [],
  diary: readonly StatsMediaRef[] = []
): number[] => {
  const years = new Set([dayjs().year()]);
  [...diary, ...library].forEach((entry) => {
    const watched = millisOf(entry?.watchedOn);
    const added = millisOf(entry?.addedAt || entry?.createdAt);
    if (watched) years.add(dayjs(watched).year());
    if (added) years.add(dayjs(added).year());
    const release = millisOf(entry?.releaseDate);
    if (release) years.add(dayjs(release).year());
  });
  return [...years].sort((a, b) => b - a);
};

export const buildStats = ({
  library = [],
  diary = [],
  tvProgress = [],
  details = {},
  profile = null,
  year = null,
  locale = getLocale(),
  mediaFilter = "all",
}: BuildStatsInput = {}): StatsSummary => {
  const scopedLibrary =
    mediaFilter === "all"
      ? library
      : library.filter((entry) => entry?.mediaType === mediaFilter);
  const scopedDiary =
    mediaFilter === "all"
      ? diary
      : diary.filter((entry) => entry?.mediaType === mediaFilter);
  const scopedProgress =
    mediaFilter === "movie"
      ? []
      : tvProgress.filter((item) => item?.mediaType === "tv");
  const progressByKey = new Map<string, TvProgress>();
  scopedProgress.forEach((item) => {
    const key =
      item.mediaKey ||
      (item.mediaType && item.tmdbId
        ? itemKey(item.mediaType, item.tmdbId)
        : item.id);
    if (key) progressByKey.set(key, item);
  });

  const mediaByKey = new Map<string, StatsMediaRecord>();
  scopedLibrary.forEach((entry) => {
    const key = entry?.id || keyOf(entry);
    if (key) mediaByKey.set(key, entry);
  });
  scopedDiary.forEach((entry) => {
    const key = keyOf(entry);
    if (key && !mediaByKey.has(key)) mediaByKey.set(key, entry);
  });

  const inYear: readonly DiaryEntry[] =
    year == null
      ? scopedDiary
      : scopedDiary.filter((entry) => {
          const watched = millisOf(entry?.watchedOn);
          return watched > 0 && dayjs(watched).year() === year;
        });
  const dated = inYear.filter((entry) => millisOf(entry?.watchedOn) > 0);
  const undatedCount = inYear.length - dated.length;

  const effectiveRating = (entry: DiaryEntry): number | null => {
    const own = ratingOf(entry?.rating);
    if (own != null) return own;
    return ratingOf(mediaByKey.get(keyOf(entry))?.rating);
  };
  const rated = inYear
    .map((entry) => ({ entry, rating: effectiveRating(entry) }))
    .filter(
      (item): item is { entry: DiaryEntry; rating: number } =>
        item.rating != null
    );
  const averageRating = rated.length
    ? Math.round(
        (rated.reduce((sum, item) => sum + item.rating, 0) / rated.length) * 10
      ) / 10
    : null;

  let minutes = 0;
  let hoursEstimated = false;
  let trackedEpisodes = 0;
  dated.forEach((entry) => {
    const key = keyOf(entry);
    const detail = details[key];
    if (entry?.mediaType === "movie") {
      const runtime = detail?.runtime;
      if (runtime != null && runtime > 0) {
        minutes += runtime;
      } else {
        hoursEstimated = true;
      }
    } else if (entry?.mediaType === "tv") {
      if (year == null && (progressByKey.get(key)?.watchedCount || 0) > 0) {
        return;
      }
      hoursEstimated = true;
      const episodeMinutes =
        detail?.episodeRuntime?.[0] || TV_DEFAULT_EPISODE_MINUTES;
      minutes += episodeMinutes * TV_EPISODES_PER_LOG;
    }
  });
  if (year == null) {
    progressByKey.forEach((item, key) => {
      const count = Number(item.watchedCount) || 0;
      if (count <= 0) return;
      trackedEpisodes += count;
      const runtime = details[key]?.episodeRuntime?.[0];
      if (runtime != null && runtime > 0) {
        minutes += runtime * count;
      } else {
        hoursEstimated = true;
        minutes += TV_DEFAULT_EPISODE_MINUTES * count;
      }
    });
  }
  const hours = minutes ? Math.round((minutes / 60) * 10) / 10 : null;

  const uniqueWatched = new Map<string, DiaryEntry>();
  const titleCounts = new Map<string, number>();
  const genreCounts = new Map<string, number>();
  const decadeCounts = new Map<string, number>();
  const monthCounts: StatsMonthCount[] = Array.from(
    { length: 12 },
    (_, index) => ({
      label: dayjs().locale(getDayjsLocale(locale)).month(index).format("MMM"),
      count: 0,
    })
  );
  let genreEntries = 0;
  let movieCount = 0;
  let showCount = 0;
  let rewatchCount = 0;
  let reviewCount = 0;
  let favoritesInScope = 0;

  inYear.forEach((entry) => {
    const key = keyOf(entry);
    if (!uniqueWatched.has(key)) uniqueWatched.set(key, entry);
    titleCounts.set(key, (titleCounts.get(key) || 0) + 1);
    if (entry?.mediaType === "movie") movieCount += 1;
    if (entry?.mediaType === "tv") showCount += 1;
    if (entry?.rewatch === true) rewatchCount += 1;
    if (entry?.hasReview || String(entry?.review || "").trim()) reviewCount += 1;
    if (mediaByKey.get(key)?.favorite === true) favoritesInScope += 1;

    const genres = details[key]?.genres || [];
    if (genres.length) {
      genreEntries += 1;
      genres.forEach((genre) => {
        genreCounts.set(genre.name, (genreCounts.get(genre.name) || 0) + 1);
      });
    }

    const releaseDate = entry?.releaseDate || mediaByKey.get(key)?.releaseDate;
    const releaseMillis = millisOf(releaseDate);
    const decade = releaseMillis
      ? `${Math.floor(dayjs(releaseMillis).year() / 10) * 10}s`
      : "Unknown";
    decadeCounts.set(decade, (decadeCounts.get(decade) || 0) + 1);
  });

  dated.forEach((entry) => {
    monthCounts[dayjs(millisOf(entry.watchedOn)).month()].count += 1;
  });

  const dayKeys = [
    ...new Set(
      dated.map((entry) => dayjs(millisOf(entry.watchedOn)).format("YYYY-MM-DD"))
    ),
  ].sort();
  let longestStreak = 0;
  let run = 0;
  let previousDay: string | null = null;
  dayKeys.forEach((day) => {
    const diff = previousDay
      ? dayjs(day).diff(dayjs(previousDay), "day")
      : Infinity;
    run = diff === 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    previousDay = day;
  });
  let currentStreak = 0;
  if (year == null && dayKeys.length) {
    const today = dayjs().format("YYYY-MM-DD");
    const yesterday = dayjs().subtract(1, "day").format("YYYY-MM-DD");
    let anchor: string | null = dayKeys.includes(today)
      ? today
      : dayKeys.includes(yesterday)
      ? yesterday
      : null;
    while (anchor && dayKeys.includes(anchor)) {
      currentStreak += 1;
      anchor = dayjs(anchor).subtract(1, "day").format("YYYY-MM-DD");
    }
  }

  const sortedByDate = [...dated].sort(
    (a, b) => millisOf(a.watchedOn) - millisOf(b.watchedOn)
  );
  const histogram: StatsRatingBucket[] = Array.from(
    { length: 10 },
    (_, index) => ({
      rating: index + 1,
      count: 0,
    })
  );
  rated.forEach(({ rating }) => {
    const bucket = Math.min(10, Math.max(1, Math.round(rating)));
    histogram[bucket - 1].count += 1;
  });

  const genres: StatsGenreBreakdown[] = [...genreCounts.entries()]
    .map(([name, count]) => ({
      name,
      count,
      percent: genreEntries
        ? Math.round((count / genreEntries) * 100)
        : 0,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 8);

  const decades: StatsDecadeCount[] = [...decadeCounts.entries()]
    .sort((a, b) => {
      if (a[0] === "Unknown") return 1;
      if (b[0] === "Unknown") return -1;
      return Number(b[0].replace("s", "")) - Number(a[0].replace("s", ""));
    })
    .map(([label, count]) => ({ label, count }));

  const topTitles: StatsTopTitle[] = [...uniqueWatched.entries()]
    .map(([key, entry]): StatsTopTitle | null => {
      const lib = mediaByKey.get(key);
      const detail = details[key];
      const rating = effectiveRating(entry);
      if (rating == null) return null;
      return {
        key,
        mediaType: entry?.mediaType || lib?.mediaType || "",
        tmdbId: entry?.tmdbId ?? lib?.tmdbId ?? null,
        title: entry?.title || lib?.title || t("common.untitled"),
        posterPath: entry?.posterPath || lib?.posterPath || "",
        releaseDate: entry?.releaseDate || lib?.releaseDate || "",
        rating,
        watchedOn: millisOf(entry?.watchedOn),
        favorite: lib?.favorite === true,
        genres: (detail?.genres || []).map((genre) => genre.name),
        count: titleCounts.get(key) || 0,
      };
    })
    .filter((item): item is StatsTopTitle => item != null)
    .sort((a, b) => b.rating - a.rating || b.watchedOn - a.watchedOn)
    .slice(0, 10);

  const mostWatched = [...titleCounts.entries()]
    .map(([key, count]) => ({
      title:
        mediaByKey.get(key)?.title ||
        uniqueWatched.get(key)?.title ||
        t("common.untitled"),
      count,
    }))
    .sort((a, b) => b.count - a.count)[0];

  const busiestMonth = monthCounts.reduce(
    (best, month) => (month.count > best.count ? month : best),
    monthCounts[0]
  );

  const statusCounts = scopedLibrary.reduce<StatsStatusCounts>(
    (counts, entry) => {
      if (entry?.status && counts[entry.status] != null) {
        counts[entry.status] += 1;
      }
      return counts;
    },
    { watchlist: 0, watching: 0, watched: 0, dropped: 0 }
  );

  return {
    year,
    hasData:
      scopedDiary.length > 0 ||
      scopedLibrary.length > 0 ||
      (year == null && trackedEpisodes > 0),
    watches: inYear.length,
    uniqueTitles: uniqueWatched.size,
    undatedCount,
    movieCount,
    showCount,
    rewatchCount,
    reviewCount,
    favorites:
      year == null
        ? scopedLibrary.filter((entry) => entry?.favorite === true).length
        : favoritesInScope,
    watchlist: statusCounts.watchlist,
    ratedCount: rated.length,
    averageRating,
    hours,
    hoursEstimated,
    trackedEpisodes,
    longestStreak,
    currentStreak,
    firstWatch: sortedByDate[0]
      ? {
          title: sortedByDate[0].title || t("common.untitled"),
          date: millisOf(sortedByDate[0].watchedOn),
        }
      : null,
    lastWatch: sortedByDate.length
      ? {
          title: sortedByDate[sortedByDate.length - 1].title || t("common.untitled"),
          date: millisOf(sortedByDate[sortedByDate.length - 1].watchedOn),
        }
      : null,
    busiestMonth: busiestMonth.count ? busiestMonth : null,
    mostWatched: mostWatched?.count > 1 ? mostWatched : null,
    monthCounts,
    genres,
    decades,
    histogram,
    topTitles,
    statusCounts,
    profileStats: profile?.stats || null,
    yearInReview: {
      available: year != null,
      eligible: year != null && dated.length >= YEAR_IN_REVIEW_MIN_LOGS,
      datedLogs: dated.length,
      minLogs: YEAR_IN_REVIEW_MIN_LOGS,
    },
  };
};
