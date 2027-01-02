import type { TmdbVideo } from "../types/tmdb";

export interface VideoPreferences {
  language?: string | null;
  originalLanguage?: string | null;
}

const TYPE_PRIORITY: Record<string, number> = {
  trailer: 0,
  teaser: 1,
  clip: 2,
  featurette: 3,
  "behind the scenes": 4,
  bloopers: 5,
  "opening credits": 6,
  recap: 7,
};

const normalizeText = (value?: string | null): string =>
  String(value || "").trim().toLowerCase();

const languageCode = (value?: string | null): string =>
  normalizeText(value).split(/[-_]/)[0] || "";

const regionCode = (value?: string | null): string => {
  const parts = normalizeText(value).split(/[-_]/);
  return parts.length > 1 ? parts[1] : "";
};

const typePriority = (type?: string | null): number => {
  const normalized = normalizeText(type);
  if (!normalized) return 8;
  if (normalized in TYPE_PRIORITY) return TYPE_PRIORITY[normalized];
  if (normalized.includes("trailer")) return 0;
  if (normalized.includes("teaser")) return 1;
  if (normalized.includes("clip")) return 2;
  if (normalized.includes("featurette")) return 3;
  return 8;
};

const publishTime = (value?: string | null): number => {
  if (!value) return 0;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
};

const isPlayable = (video: TmdbVideo | null | undefined): video is TmdbVideo =>
  Boolean(
    video &&
      normalizeText(video.site) === "youtube" &&
      typeof video.key === "string" &&
      video.key.trim()
  );

const rankVideos = (
  videos: readonly (TmdbVideo | null | undefined)[] | null = [],
  preferences: VideoPreferences = {}
): TmdbVideo[] => {
  const preferredLanguage = languageCode(preferences.language) || "en";
  const originalLanguage = languageCode(preferences.originalLanguage);
  const preferredRegion = regionCode(preferences.language);

  const languageRank = (video: TmdbVideo): number => {
    const code = languageCode(video.iso_639_1);
    if (!code) return 3;
    if (code === preferredLanguage) return 0;
    if (code === "en") return 1;
    if (originalLanguage && code === originalLanguage) return 2;
    return 3;
  };

  const regionRank = (video: TmdbVideo): number => {
    if (!preferredRegion) return 0;
    return regionCode(video.iso_3166_1) === preferredRegion ? 0 : 1;
  };

  const sorted = (videos || [])
    .filter(isPlayable)
    .slice()
    .sort((first, second) => {
      const typeDiff =
        typePriority(first.type) - typePriority(second.type);
      if (typeDiff) return typeDiff;

      const officialDiff =
        Number(Boolean(second.official)) - Number(Boolean(first.official));
      if (officialDiff) return officialDiff;

      const languageDiff = languageRank(first) - languageRank(second);
      if (languageDiff) return languageDiff;

      const regionDiff = regionRank(first) - regionRank(second);
      if (regionDiff) return regionDiff;

      const publishedDiff =
        publishTime(second.published_at) - publishTime(first.published_at);
      if (publishedDiff) return publishedDiff;

      return normalizeText(first.name).localeCompare(normalizeText(second.name));
    });

  const seen = new Set<string>();
  return sorted.filter((video) => {
    const key = video.key.trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const getPlayableVideos = (
  videos: readonly (TmdbVideo | null | undefined)[] | null = [],
  preferences: VideoPreferences = {}
): TmdbVideo[] => rankVideos(videos, preferences);

export const selectPrimaryTrailer = (
  videos: readonly (TmdbVideo | null | undefined)[] | null = [],
  preferences: VideoPreferences = {}
): TmdbVideo | null =>
  rankVideos(videos, preferences).find(
    (video) => typePriority(video.type) <= 1
  ) ?? null;
