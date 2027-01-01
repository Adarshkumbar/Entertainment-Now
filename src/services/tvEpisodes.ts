import dayjs from "dayjs";

import { fetchDataFromApi } from "../utils/api";
import { getTmdbLanguage } from "../i18n";
import type {
  TmdbEpisode,
  TmdbMediaDetails,
  TmdbSeasonDetails,
  TmdbSeasonSummary,
} from "../types/tmdb";
import {
  episodeKey,
  isValidEpisodePosition,
  type EpisodePosition,
} from "./tvProgress";

export interface EpisodeInfo extends EpisodePosition {
  id: number | null;
  name: string;
  overview: string;
  airDate: string | null;
  stillPath: string;
  runtime: number | null;
  voteAverage: number | null;
}

export interface SeasonInfo {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airDate: string | null;
  posterPath: string | null;
}

const CACHE_TTL = 5 * 60 * 1000;
const SEASON_TTL = 30 * 60 * 1000;

interface CacheEntry<T> {
  savedAt: number;
  data: T;
}

const detailsCache = new Map<string, CacheEntry<TmdbMediaDetails>>();
const seasonsCache = new Map<string, CacheEntry<TmdbSeasonDetails>>();
const detailsInflight = new Map<string, Promise<TmdbMediaDetails>>();
const seasonsInflight = new Map<string, Promise<TmdbSeasonDetails>>();

const positiveInt = (value: unknown): number | null => {
  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : null;
};

export const isValidAirDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  dayjs(value).isValid() &&
  dayjs(value).format("YYYY-MM-DD") === value;

const normalizeId = (value: number | string): number | null => {
  const numeric = positiveInt(value);
  return numeric ? numeric : null;
};

const detailsKey = (tmdbId: number): string =>
  `${getTmdbLanguage()}:${tmdbId}`;

const seasonKey = (tmdbId: number, seasonNumber: number): string =>
  `${getTmdbLanguage()}:${tmdbId}:${seasonNumber}`;

export const fetchTvDetails = async (
  tmdbId: number | string
): Promise<TmdbMediaDetails> => {
  const id = normalizeId(tmdbId);
  if (!id) throw new Error("Invalid TV id");
  const key = detailsKey(id);
  const cached = detailsCache.get(key);
  if (cached && Date.now() - cached.savedAt < CACHE_TTL) return cached.data;
  const pending = detailsInflight.get(key);
  if (pending) return pending;

  const request = fetchDataFromApi<TmdbMediaDetails>(`/tv/${id}`)
    .then((data) => {
      const result = (
        data && typeof data === "object" ? data : {}
      ) as TmdbMediaDetails;
      detailsCache.set(key, { savedAt: Date.now(), data: result });
      return result;
    })
    .finally(() => {
      detailsInflight.delete(key);
    });
  detailsInflight.set(key, request);
  return request;
};

export const fetchTvSeason = async (
  tmdbId: number | string,
  seasonNumber: number
): Promise<TmdbSeasonDetails> => {
  const id = normalizeId(tmdbId);
  const season = Number(seasonNumber);
  if (!id || !Number.isInteger(season) || season < 0 || season > 1000) {
    throw new Error("Invalid TV season");
  }
  const key = seasonKey(id, season);
  const cached = seasonsCache.get(key);
  if (cached && Date.now() - cached.savedAt < SEASON_TTL) return cached.data;
  const pending = seasonsInflight.get(key);
  if (pending) return pending;

  const request = fetchDataFromApi<TmdbSeasonDetails>(
    `/tv/${id}/season/${season}`
  )
    .then((data) => {
      const result = (
        data && typeof data === "object" ? data : {}
      ) as TmdbSeasonDetails;
      seasonsCache.set(key, { savedAt: Date.now(), data: result });
      return result;
    })
    .finally(() => {
      seasonsInflight.delete(key);
    });
  seasonsInflight.set(key, request);
  return request;
};

const toEpisodeInfo = (
  raw: TmdbEpisode | null | undefined,
  seasonOverride?: number
): EpisodeInfo | null => {
  if (!raw) return null;
  const seasonNumber = positiveInt(raw.season_number ?? seasonOverride);
  const episodeNumber = positiveInt(raw.episode_number);
  if (
    !seasonNumber ||
    !episodeNumber ||
    !isValidEpisodePosition(seasonNumber, episodeNumber)
  ) {
    return null;
  }
  return {
    seasonNumber,
    episodeNumber,
    id: positiveInt(raw.id),
    name: typeof raw.name === "string" ? raw.name : "",
    overview: typeof raw.overview === "string" ? raw.overview : "",
    airDate: isValidAirDate(raw.air_date) ? raw.air_date : null,
    stillPath: typeof raw.still_path === "string" ? raw.still_path : "",
    runtime: positiveInt(raw.runtime),
    voteAverage:
      raw.vote_average != null && Number.isFinite(Number(raw.vote_average))
        ? Number(raw.vote_average)
        : null,
  };
};

export const compareEpisodeRef = (
  first: EpisodePosition,
  second: EpisodePosition
): number =>
  first.seasonNumber - second.seasonNumber ||
  first.episodeNumber - second.episodeNumber;

export const regularSeasons = (
  details: TmdbMediaDetails | null | undefined
): SeasonInfo[] => {
  const rawSeasons = Array.isArray(details?.seasons)
    ? (details.seasons as TmdbSeasonSummary[])
    : [];
  const seen = new Set<number>();
  const result: SeasonInfo[] = [];
  rawSeasons.forEach((raw) => {
    if (!raw) return;
    const seasonNumber = positiveInt(raw.season_number);
    const episodeCount = positiveInt(raw.episode_count);
    if (!seasonNumber || !episodeCount || seen.has(seasonNumber)) return;
    seen.add(seasonNumber);
    result.push({
      seasonNumber,
      name: typeof raw.name === "string" ? raw.name : "",
      episodeCount,
      airDate: isValidAirDate(raw.air_date) ? raw.air_date : null,
      posterPath: typeof raw.poster_path === "string" ? raw.poster_path : null,
    });
  });
  return result.sort((a, b) => a.seasonNumber - b.seasonNumber);
};

export const totalEpisodeCount = (
  details: TmdbMediaDetails | null | undefined
): number => {
  const fromSeasons = regularSeasons(details).reduce(
    (sum, season) => sum + season.episodeCount,
    0
  );
  return fromSeasons || positiveInt(details?.number_of_episodes) || 0;
};

export const lastEpisodeOnShow = (
  details: TmdbMediaDetails | null | undefined
): EpisodeInfo | null => toEpisodeInfo(details?.last_episode_to_air);

export const nextEpisodeOnShow = (
  details: TmdbMediaDetails | null | undefined
): EpisodeInfo | null => toEpisodeInfo(details?.next_episode_to_air);

export const isEpisodeAiredByShow = (
  position: EpisodePosition,
  details: TmdbMediaDetails | null | undefined
): boolean => {
  const last = lastEpisodeOnShow(details);
  if (last) return compareEpisodeRef(position, last) <= 0;
  const next = nextEpisodeOnShow(details);
  if (next) return compareEpisodeRef(position, next) < 0;
  return false;
};

export const isEpisodeAired = (
  episode: EpisodeInfo,
  details: TmdbMediaDetails | null | undefined,
  today = dayjs().format("YYYY-MM-DD")
): boolean => {
  if (isValidAirDate(episode.airDate)) return episode.airDate <= today;
  return isEpisodeAiredByShow(episode, details);
};

export const seasonEpisodes = (
  season: TmdbSeasonDetails | null | undefined,
  seasonNumber: number
): EpisodeInfo[] => {
  const rawEpisodes = Array.isArray(season?.episodes) ? season.episodes : [];
  const seen = new Set<number>();
  const result: EpisodeInfo[] = [];
  rawEpisodes.forEach((raw) => {
    const episode = toEpisodeInfo(raw, seasonNumber);
    if (!episode || seen.has(episode.episodeNumber)) return;
    if (episode.seasonNumber !== seasonNumber) return;
    seen.add(episode.episodeNumber);
    result.push(episode);
  });
  return result.sort((a, b) => a.episodeNumber - b.episodeNumber);
};

export const nextUnwatchedEpisode = (
  details: TmdbMediaDetails | null | undefined,
  watchedEpisodes: Record<string, true> | null | undefined
): EpisodePosition | null => {
  const watched = watchedEpisodes || {};
  for (const season of regularSeasons(details)) {
    for (
      let episodeNumber = 1;
      episodeNumber <= season.episodeCount;
      episodeNumber += 1
    ) {
      if (!watched[episodeKey(season.seasonNumber, episodeNumber)]) {
        const position = {
          seasonNumber: season.seasonNumber,
          episodeNumber,
        };
        if (!isEpisodeAiredByShow(position, details)) continue;
        return position;
      }
    }
  }
  return null;
};

export const latestAiredEpisodes = (
  details: TmdbMediaDetails | null | undefined
): EpisodePosition[] => {
  const last = lastEpisodeOnShow(details);
  if (!last) return [];
  const result: EpisodePosition[] = [];
  const seasons = regularSeasons(details);
  let includedLastSeason = false;

  for (const season of seasons) {
    if (season.seasonNumber < last.seasonNumber) {
      for (
        let episodeNumber = 1;
        episodeNumber <= season.episodeCount;
        episodeNumber += 1
      ) {
        result.push({
          seasonNumber: season.seasonNumber,
          episodeNumber,
        });
      }
    } else if (season.seasonNumber === last.seasonNumber) {
      includedLastSeason = true;
      for (
        let episodeNumber = 1;
        episodeNumber <= last.episodeNumber;
        episodeNumber += 1
      ) {
        result.push({
          seasonNumber: season.seasonNumber,
          episodeNumber,
        });
      }
    } else {
      break;
    }
  }

  if (!includedLastSeason) {
    for (
      let episodeNumber = 1;
      episodeNumber <= last.episodeNumber;
      episodeNumber += 1
    ) {
      result.push({
        seasonNumber: last.seasonNumber,
        episodeNumber,
      });
    }
  }

  return result;
};

export const episodeCode = (seasonNumber: number, episodeNumber: number) =>
  `S${seasonNumber}E${episodeNumber}`;
