import { fetchDataFromApi } from "../utils/api";
import type { MediaType } from "../types/domain";
import { getLocale, getTmdbLanguage, t } from "../i18n";
import type { Locale } from "../i18n";
import type { TranslationKey } from "../i18n/locales/en";

export interface WatchRegion {
  code: string;
  name: string;
}

export interface WatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
  display_priority?: number;
}

export interface ProviderRegionResult {
  link?: string | null;
  flatrate?: WatchProvider[] | null;
  free?: WatchProvider[] | null;
  rent?: WatchProvider[] | null;
  buy?: WatchProvider[] | null;
}

export type WatchProviderResults = Record<string, ProviderRegionResult>;

export interface GroupedProviders {
  link: string;
  flatrate: WatchProvider[];
  free: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
}

const REGION_STORAGE_KEY = "enow_watch_region";
const SERVICES_STORAGE_KEY = "enow_watch_services";
const DEFAULT_REGION = "US";

export const WATCH_REGIONS: WatchRegion[] = [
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

const REGION_NAMES: Record<string, string> = Object.fromEntries(
  WATCH_REGIONS.map((region): [string, string] => [region.code, region.name])
);

const REGION_NAME_KEYS: Record<string, TranslationKey> = {
  US: "watchRegions.US",
  GB: "watchRegions.GB",
  CA: "watchRegions.CA",
  AU: "watchRegions.AU",
  IN: "watchRegions.IN",
  DE: "watchRegions.DE",
  FR: "watchRegions.FR",
  ES: "watchRegions.ES",
  IT: "watchRegions.IT",
  NL: "watchRegions.NL",
  SE: "watchRegions.SE",
  NO: "watchRegions.NO",
  DK: "watchRegions.DK",
  FI: "watchRegions.FI",
  PL: "watchRegions.PL",
  BR: "watchRegions.BR",
  MX: "watchRegions.MX",
  JP: "watchRegions.JP",
  KR: "watchRegions.KR",
  SG: "watchRegions.SG",
  NZ: "watchRegions.NZ",
  IE: "watchRegions.IE",
  ZA: "watchRegions.ZA",
  AE: "watchRegions.AE",
};

const isRegionCode = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Z]{2}$/.test(value);

const readStorage = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private browsing; fall back to in-memory state.
  }
};

const detectRegion = (): string => {
  const locale = typeof navigator !== "undefined" ? navigator.language : "";
  const parts = String(locale || "").split("-");
  const guessed = (parts[1] || parts[0] || "").toUpperCase();
  return REGION_NAMES[guessed] ? guessed : DEFAULT_REGION;
};

export const getRegion = (): string => {
  const saved = readStorage(REGION_STORAGE_KEY);
  return isRegionCode(saved) ? saved : detectRegion();
};

export const saveRegion = (code: string | null | undefined): string => {
  const normalized = String(code || "").toUpperCase();
  if (!isRegionCode(normalized)) return getRegion();
  writeStorage(REGION_STORAGE_KEY, normalized);
  return normalized;
};

export const regionName = (code: string | null | undefined): string => {
  const normalized = code || "";
  const nameKey = REGION_NAME_KEYS[normalized];
  if (nameKey) return t(nameKey);
  return isRegionCode(normalized) ? normalized : t("watchRegions.US");
};

export const getMyProviders = (): number[] => {
  try {
    const parsed: unknown = JSON.parse(
      readStorage(SERVICES_STORAGE_KEY) || "[]"
    );
    if (!Array.isArray(parsed)) return [];
    return [
      ...new Set(
        parsed
          .map((value: unknown) => Number(value))
          .filter((value) => Number.isFinite(value))
      ),
    ];
  } catch {
    return [];
  }
};

export const saveMyProviders = (
  ids: readonly (number | string)[] | null | undefined
): number[] => {
  const normalized = [
    ...new Set(
      (ids || [])
        .map((value) => Number(value))
        .filter((value) => Number.isFinite(value))
    ),
  ];
  writeStorage(SERVICES_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
};

const resultsCache = new Map<string, Promise<WatchProviderResults>>();

export const clearWatchPreferences = (): void => {
  resultsCache.clear();
  try {
    window.localStorage.removeItem(REGION_STORAGE_KEY);
    window.localStorage.removeItem(SERVICES_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private browsing.
  }
};

const sortProviders = (
  providers: WatchProvider[] | null | undefined
): WatchProvider[] =>
  [...(providers || [])]
    .filter((provider) => provider?.provider_id != null)
    .sort(
      (a, b) =>
        (a.display_priority ?? 999) - (b.display_priority ?? 999) ||
        String(a.provider_name || "").localeCompare(
          String(b.provider_name || "")
        )
    );

const dedupeProviders = (
  providers: WatchProvider[] | null | undefined
): WatchProvider[] => {
  const seen = new Set<number>();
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
export const groupProviders = (
  regionResult: ProviderRegionResult | null | undefined
): GroupedProviders => ({
  link: regionResult?.link || "",
  flatrate: dedupeProviders(regionResult?.flatrate),
  free: dedupeProviders(regionResult?.free),
  rent: dedupeProviders(regionResult?.rent),
  buy: dedupeProviders(regionResult?.buy),
});

export const hasWatchOptions = (grouped: GroupedProviders): boolean =>
  Boolean(
    grouped.flatrate.length ||
      grouped.free.length ||
      grouped.rent.length ||
      grouped.buy.length
  );

export const matchesMyProviders = (
  regionResult: ProviderRegionResult | null | undefined,
  providerIds: readonly (number | string)[] | null | undefined
): boolean => {
  if (!providerIds?.length) return false;
  const grouped = groupProviders(regionResult);
  const owned = new Set(providerIds.map((value) => Number(value)));
  return [
    ...grouped.flatrate,
    ...grouped.free,
    ...grouped.rent,
    ...grouped.buy,
  ].some((provider) => owned.has(Number(provider.provider_id)));
};

export const providerLogoUrl = (
  logoPath: string | null | undefined,
  imageBase?: string | null
): string => {
  if (!logoPath) return "";
  const base = (imageBase || "https://image.tmdb.org/t/p/original").replace(
    /original\/?$/,
    "w92"
  );
  return `${base}${logoPath.startsWith("/") ? logoPath : `/${logoPath}`}`;
};

/** Fetch watch providers for a single title; cached for the current session. */
export const fetchWatchProviders = async (
  mediaType: MediaType | string | null | undefined,
  tmdbId: number | string | null | undefined,
  locale: Locale = getLocale()
): Promise<WatchProviderResults> => {
  if (!mediaType || !tmdbId) return {};
  const key = `${locale}_${mediaType}_${tmdbId}`;
  const cached = resultsCache.get(key);
  if (cached) return cached;

  const request = fetchDataFromApi<{ results?: WatchProviderResults }>(
    `/${mediaType}/${tmdbId}/watch/providers`,
    { language: getTmdbLanguage(locale) }
  ).then((res) => res?.results || {});

  resultsCache.set(key, request);
  try {
    return await request;
  } catch (error) {
    resultsCache.delete(key);
    throw error;
  }
};

/** Catalog of TMDB watch providers for the "my services" picker. */
export const fetchProviderCatalog = async (
  mediaType: MediaType = "movie"
): Promise<WatchProvider[]> => {
  const res = await fetchDataFromApi<{ results?: WatchProvider[] }>(
    `/watch/providers/${mediaType}`
  );
  return dedupeProviders(res?.results);
};

export const fetchCombinedProviderCatalog = async (
  locale: Locale = getLocale()
): Promise<WatchProvider[]> => {
  const language = getTmdbLanguage(locale);
  const [movies, tv] = await Promise.all([
    fetchDataFromApi<{ results?: WatchProvider[] }>("/watch/providers/movie", {
      language,
    }),
    fetchDataFromApi<{ results?: WatchProvider[] }>("/watch/providers/tv", {
      language,
    }),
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
export const filterTitlesByMyServices = async <
  T extends { mediaType: string; tmdbId: number | string }
>(
  items: T[],
  region: string,
  providerIds: readonly (number | string)[] | null | undefined,
  concurrency = 4
): Promise<T[]> => {
  if (!providerIds?.length) return items;

  const queue = [...items];
  const matched = new Set<string>();

  const worker = async () => {
    while (queue.length) {
      const item = queue.shift();
      if (!item) continue;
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
