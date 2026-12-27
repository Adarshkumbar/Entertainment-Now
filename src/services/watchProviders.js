import { fetchDataFromApi } from "../utils/api";

const REGION_STORAGE_KEY = "enow_watch_region";
const SERVICES_STORAGE_KEY = "enow_watch_services";
const DEFAULT_REGION = "US";

export const WATCH_REGIONS = [
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "IN", name: "India" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "ES", name: "Spain" },
  { code: "IT", name: "Italy" },
  { code: "NL", name: "Netherlands" },
  { code: "SE", name: "Sweden" },
  { code: "NO", name: "Norway" },
  { code: "DK", name: "Denmark" },
  { code: "FI", name: "Finland" },
  { code: "PL", name: "Poland" },
  { code: "BR", name: "Brazil" },
  { code: "MX", name: "Mexico" },
  { code: "JP", name: "Japan" },
  { code: "KR", name: "South Korea" },
  { code: "SG", name: "Singapore" },
  { code: "NZ", name: "New Zealand" },
  { code: "IE", name: "Ireland" },
  { code: "ZA", name: "South Africa" },
  { code: "AE", name: "United Arab Emirates" },
];

const REGION_NAMES = Object.fromEntries(
  WATCH_REGIONS.map((region) => [region.code, region.name])
);

const isRegionCode = (value) =>
  typeof value === "string" && /^[A-Z]{2}$/.test(value);

const readStorage = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private browsing; fall back to in-memory state.
  }
};

const detectRegion = () => {
  const locale = typeof navigator !== "undefined" ? navigator.language : "";
  const parts = String(locale || "").split("-");
  const guessed = (parts[1] || parts[0] || "").toUpperCase();
  return REGION_NAMES[guessed] ? guessed : DEFAULT_REGION;
};

export const getRegion = () => {
  const saved = readStorage(REGION_STORAGE_KEY);
  return isRegionCode(saved) ? saved : detectRegion();
};

export const saveRegion = (code) => {
  const normalized = String(code || "").toUpperCase();
  if (!isRegionCode(normalized)) return getRegion();
  writeStorage(REGION_STORAGE_KEY, normalized);
  return normalized;
};

export const regionName = (code) =>
  REGION_NAMES[code] || (isRegionCode(code) ? code : DEFAULT_REGION);

export const getMyProviders = () => {
  try {
    const parsed = JSON.parse(readStorage(SERVICES_STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.map(Number).filter(Number.isFinite))];
  } catch {
    return [];
  }
};

export const saveMyProviders = (ids) => {
  const normalized = [...new Set((ids || []).map(Number).filter(Number.isFinite))];
  writeStorage(SERVICES_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
};

const resultsCache = new Map();

export const clearWatchPreferences = () => {
  resultsCache.clear();
  try {
    window.localStorage.removeItem(REGION_STORAGE_KEY);
    window.localStorage.removeItem(SERVICES_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private browsing.
  }
};

const sortProviders = (providers) =>
  [...(providers || [])]
    .filter((provider) => provider?.provider_id != null)
    .sort(
      (a, b) =>
        (a.display_priority ?? 999) - (b.display_priority ?? 999) ||
        String(a.provider_name || "").localeCompare(String(b.provider_name || ""))
    );

const dedupeProviders = (providers) => {
  const seen = new Set();
  return sortProviders(providers).filter((provider) => {
    const key = provider.provider_id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Group TMDB `/watch/providers` results for one region into the standard
 * streaming, free, rent, and buy categories.
 */
export const groupProviders = (regionResult) => ({
  link: regionResult?.link || "",
  flatrate: dedupeProviders(regionResult?.flatrate),
  free: dedupeProviders(regionResult?.free),
  rent: dedupeProviders(regionResult?.rent),
  buy: dedupeProviders(regionResult?.buy),
});

export const hasWatchOptions = (grouped) =>
  Boolean(
    grouped.flatrate.length ||
      grouped.free.length ||
      grouped.rent.length ||
      grouped.buy.length
  );

export const matchesMyProviders = (regionResult, providerIds) => {
  if (!providerIds?.length) return false;
  const grouped = groupProviders(regionResult);
  const owned = new Set(providerIds.map(Number));
  return [
    ...grouped.flatrate,
    ...grouped.free,
    ...grouped.rent,
    ...grouped.buy,
  ].some((provider) => owned.has(Number(provider.provider_id)));
};

export const providerLogoUrl = (logoPath, imageBase) => {
  if (!logoPath) return "";
  const base = (imageBase || "https://image.tmdb.org/t/p/original").replace(
    /original\/?$/,
    "w92"
  );
  return `${base}${logoPath.startsWith("/") ? logoPath : `/${logoPath}`}`;
};

/** Fetch watch providers for a single title; cached for the current session. */
export const fetchWatchProviders = async (mediaType, tmdbId) => {
  if (!mediaType || !tmdbId) return {};
  const key = `${mediaType}_${tmdbId}`;
  if (resultsCache.has(key)) return resultsCache.get(key);

  const request = fetchDataFromApi(`/${mediaType}/${tmdbId}/watch/providers`).then(
    (res) => res?.results || {}
  );

  resultsCache.set(key, request);
  try {
    return await request;
  } catch (error) {
    resultsCache.delete(key);
    throw error;
  }
};

/** Catalog of TMDB watch providers for the "my services" picker. */
export const fetchProviderCatalog = async (mediaType = "movie") => {
  const res = await fetchDataFromApi(`/watch/providers/${mediaType}`);
  return dedupeProviders(res?.results);
};

export const fetchCombinedProviderCatalog = async () => {
  const [movies, tv] = await Promise.all([
    fetchDataFromApi("/watch/providers/movie"),
    fetchDataFromApi("/watch/providers/tv"),
  ]);
  return dedupeProviders([
    ...(movies?.results || []),
    ...(tv?.results || []),
  ]);
};

/**
 * Filter library titles by the user's subscription services. Keeps the order
 * of the input list and bounds concurrent TMDB requests.
 */
export const filterTitlesByMyServices = async (
  items,
  region,
  providerIds,
  concurrency = 4
) => {
  if (!providerIds?.length) return items;

  const queue = [...items];
  const matched = new Set();

  const worker = async () => {
    while (queue.length) {
      const item = queue.shift();
      const results = await fetchWatchProviders(item.mediaType, item.tmdbId);
      if (matchesMyProviders(results?.[region], providerIds)) {
        matched.add(`${item.mediaType}_${item.tmdbId}`);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, queue.length) }, worker)
  );
  return items.filter((item) =>
    matched.has(`${item.mediaType}_${item.tmdbId}`)
  );
};
