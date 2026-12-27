import dayjs from "dayjs";

import { fetchDataFromApi } from "../utils/api";
import { itemKey, RATING_MAX, RATING_MIN } from "./media";
import { subscribeLibrary } from "./library";
import { subscribeUserDiary } from "./reviews";

const CACHE_KEY = "enow:titleDetails:v1";
const CACHE_TTL = 30 * 24 * 60 * 60 * 1000;
const DETAIL_CHUNK = 4;
const MAX_ENRICH = 250;
const TV_EPISODES_PER_LOG = 10;
const TV_DEFAULT_EPISODE_MINUTES = 45;
const YEAR_IN_REVIEW_MIN_LOGS = 10;

const detailsMemory = new Map();

const readCache = () => {
  const result = new Map(detailsMemory);
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw);
    if (Date.now() - (parsed?.savedAt || 0) > CACHE_TTL) return result;
    Object.entries(parsed?.items || {}).forEach(([key, value]) => {
      if (!result.has(key)) result.set(key, value);
    });
  } catch {
    return result;
  }
  return result;
};

const writeCache = (cache) => {
  detailsMemory.clear();
  cache.forEach((value, key) => detailsMemory.set(key, value));
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        items: Object.fromEntries(cache),
      })
    );
  } catch {
    return;
  }
};

export const uniqueMediaKeys = (library = [], diary = []) => {
  const seen = new Map();
  [...library, ...diary].forEach((entry) => {
    const mediaType = entry?.mediaType;
    const tmdbId = Number(entry?.tmdbId);
    if (!mediaType || !Number.isFinite(tmdbId) || tmdbId <= 0) return;
    const key = entry?.mediaKey || itemKey(mediaType, tmdbId);
    if (!seen.has(key)) seen.set(key, { mediaType, tmdbId });
  });
  return [...seen.values()];
};

export const fetchTitleDetailsMap = async (items = []) => {
  const cache = readCache();
  const missing = [];
  const seen = new Set();

  items.forEach((item) => {
    if (!item?.mediaType || !Number.isFinite(Number(item?.tmdbId))) return;
    const key = itemKey(item.mediaType, Number(item.tmdbId));
    if (seen.has(key) || cache.has(key)) return;
    seen.add(key);
    if (missing.length < MAX_ENRICH) {
      missing.push({ key, mediaType: item.mediaType, tmdbId: Number(item.tmdbId) });
    }
  });

  for (let i = 0; i < missing.length; i += DETAIL_CHUNK) {
    const chunk = missing.slice(i, i + DETAIL_CHUNK);
    const results = await Promise.allSettled(
      chunk.map(async ({ key, mediaType, tmdbId }) => {
        const data = await fetchDataFromApi(`/${mediaType}/${tmdbId}`);
        return [
          key,
          {
            genres: (data?.genres || [])
              .filter((genre) => genre?.name)
              .map((genre) => ({ id: genre.id, name: genre.name })),
            runtime: Number(data?.runtime) || null,
            episodeRuntime: (data?.episode_run_time || [])
              .map(Number)
              .filter((value) => Number.isFinite(value) && value > 0),
          },
        ];
      })
    );
    let changed = false;
    results.forEach((result) => {
      if (result.status === "fulfilled") {
        cache.set(result.value[0], result.value[1]);
        changed = true;
      }
    });
    if (changed) writeCache(cache);
  }

  return cache;
};

export const subscribeStatsData = (uid, onData, onError) => {
  if (!uid) return () => {};
  const state = { library: null, diary: null };
  const emit = () => {
    if (state.library && state.diary) {
      onData({ library: state.library, diary: state.diary });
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
  return () => {
    unsubLibrary();
    unsubDiary();
  };
};

const millisOf = (value) => {
  if (value?.toMillis) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0) return numeric;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const ratingOf = (value) => {
  if (value == null) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) &&
    numeric >= RATING_MIN &&
    numeric <= RATING_MAX
    ? numeric
    : null;
};

const keyOf = (entry) =>
  entry?.mediaKey || itemKey(entry?.mediaType, entry?.tmdbId);

export const getStatsYears = (library = [], diary = []) => {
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
  details = {},
  profile = null,
  year = null,
} = {}) => {
  const mediaByKey = new Map();
  library.forEach((entry) => {
    const key = entry?.id || keyOf(entry);
    if (key) mediaByKey.set(key, entry);
  });
  diary.forEach((entry) => {
    const key = keyOf(entry);
    if (key && !mediaByKey.has(key)) mediaByKey.set(key, entry);
  });

  const inYear = year == null
    ? diary
    : diary.filter((entry) => {
        const watched = millisOf(entry?.watchedOn);
        return watched > 0 && dayjs(watched).year() === year;
      });
  const dated = inYear.filter((entry) => millisOf(entry?.watchedOn) > 0);
  const undatedCount = inYear.length - dated.length;

  const effectiveRating = (entry) => {
    const own = ratingOf(entry?.rating);
    if (own != null) return own;
    return ratingOf(mediaByKey.get(keyOf(entry))?.rating);
  };
  const rated = inYear
    .map((entry) => ({ entry, rating: effectiveRating(entry) }))
    .filter((item) => item.rating != null);
  const averageRating = rated.length
    ? Math.round(
        (rated.reduce((sum, item) => sum + item.rating, 0) / rated.length) * 10
      ) / 10
    : null;

  let minutes = 0;
  let hoursEstimated = false;
  dated.forEach((entry) => {
    const detail = details[keyOf(entry)];
    if (entry?.mediaType === "movie") {
      if (detail?.runtime > 0) {
        minutes += detail.runtime;
      } else {
        hoursEstimated = true;
      }
    } else if (entry?.mediaType === "tv") {
      hoursEstimated = true;
      const episodeMinutes =
        detail?.episodeRuntime?.[0] || TV_DEFAULT_EPISODE_MINUTES;
      minutes += episodeMinutes * TV_EPISODES_PER_LOG;
    }
  });
  const hours = minutes
    ? Math.round((minutes / 60) * 10) / 10
    : null;

  const uniqueWatched = new Map();
  const titleCounts = new Map();
  const genreCounts = new Map();
  const decadeCounts = new Map();
  const monthCounts = Array.from({ length: 12 }, (_, index) => ({
    label: dayjs().month(index).format("MMM"),
    count: 0,
  }));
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
  let previousDay = null;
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
    let anchor = dayKeys.includes(today)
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
  const histogram = Array.from({ length: 10 }, (_, index) => ({
    rating: index + 1,
    count: 0,
  }));
  rated.forEach(({ rating }) => {
    const bucket = Math.min(10, Math.max(1, Math.round(rating)));
    histogram[bucket - 1].count += 1;
  });

  const genres = [...genreCounts.entries()]
    .map(([name, count]) => ({
      name,
      count,
      percent: genreEntries
        ? Math.round((count / genreEntries) * 100)
        : 0,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 8);

  const decades = [...decadeCounts.entries()]
    .sort((a, b) => {
      if (a[0] === "Unknown") return 1;
      if (b[0] === "Unknown") return -1;
      return Number(b[0].replace("s", "")) - Number(a[0].replace("s", ""));
    })
    .map(([label, count]) => ({ label, count }));

  const topTitles = [...uniqueWatched.entries()]
    .map(([key, entry]) => {
      const lib = mediaByKey.get(key);
      const detail = details[key];
      return {
        key,
        mediaType: entry?.mediaType || lib?.mediaType || "",
        tmdbId: entry?.tmdbId ?? lib?.tmdbId,
        title: entry?.title || lib?.title || "Untitled",
        posterPath: entry?.posterPath || lib?.posterPath || "",
        releaseDate: entry?.releaseDate || lib?.releaseDate || "",
        rating: effectiveRating(entry),
        watchedOn: millisOf(entry?.watchedOn),
        favorite: lib?.favorite === true,
        genres: (detail?.genres || []).map((genre) => genre.name),
        count: titleCounts.get(key) || 0,
      };
    })
    .filter((item) => item.rating != null)
    .sort((a, b) => b.rating - a.rating || b.watchedOn - a.watchedOn)
    .slice(0, 10);

  const mostWatched = [...titleCounts.entries()]
    .map(([key, count]) => ({
      title: mediaByKey.get(key)?.title || uniqueWatched.get(key)?.title || "Untitled",
      count,
    }))
    .sort((a, b) => b.count - a.count)[0];

  const busiestMonth = monthCounts.reduce(
    (best, month) => (month.count > best.count ? month : best),
    monthCounts[0]
  );

  const statusCounts = library.reduce(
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
    hasData: diary.length > 0 || library.length > 0,
    watches: inYear.length,
    uniqueTitles: uniqueWatched.size,
    undatedCount,
    movieCount,
    showCount,
    rewatchCount,
    reviewCount,
    favorites: year == null
      ? library.filter((entry) => entry?.favorite === true).length
      : favoritesInScope,
    watchlist: statusCounts.watchlist,
    ratedCount: rated.length,
    averageRating,
    hours,
    hoursEstimated,
    longestStreak,
    currentStreak,
    firstWatch: sortedByDate[0]
      ? {
          title: sortedByDate[0].title || "Untitled",
          date: millisOf(sortedByDate[0].watchedOn),
        }
      : null,
    lastWatch: sortedByDate.length
      ? {
          title: sortedByDate[sortedByDate.length - 1].title || "Untitled",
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
