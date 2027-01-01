import dayjs from "dayjs";

import { itemKey } from "./media";
import {
  episodeCode,
  fetchTvDetails,
  fetchTvSeason,
  isValidAirDate,
  nextEpisodeOnShow,
  seasonEpisodes,
  type EpisodeInfo,
} from "./tvEpisodes";
import type { LibraryEntry, MediaType } from "../types/domain";
import type { TmdbMediaDetails, TmdbSeasonDetails } from "../types/tmdb";

export interface ReleaseCalendarEvent {
  id: string;
  mediaType: MediaType;
  tmdbId: number;
  title: string;
  posterPath: string;
  date: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  episodeName: string;
}

export interface ReleaseCalendarResult {
  events: ReleaseCalendarEvent[];
  failedTvShows: number;
}

const TV_CHUNK = 4;

const localToday = (): string => dayjs().format("YYYY-MM-DD");

const tvEvent = (
  entry: LibraryEntry,
  episode: EpisodeInfo | null,
  date: string | null,
  suffix?: string
): ReleaseCalendarEvent => ({
  id:
    episode != null
      ? `tv_${entry.tmdbId}_s${episode.seasonNumber}e${episode.episodeNumber}`
      : `tv_${entry.tmdbId}_${suffix || "tba"}`,
  mediaType: "tv",
  tmdbId: Number(entry.tmdbId),
  title: entry.title,
  posterPath: entry.posterPath || "",
  date,
  seasonNumber: episode?.seasonNumber ?? null,
  episodeNumber: episode?.episodeNumber ?? null,
  episodeName: episode?.name || "",
});

const movieEvent = (
  entry: LibraryEntry,
  date: string | null
): ReleaseCalendarEvent => ({
  id: `movie_${entry.tmdbId}`,
  mediaType: "movie",
  tmdbId: Number(entry.tmdbId),
  title: entry.title,
  posterPath: entry.posterPath || "",
  date,
  seasonNumber: null,
  episodeNumber: null,
  episodeName: "",
});

const upcomingTvEvents = async (
  entry: LibraryEntry,
  details: TmdbMediaDetails,
  today: string
): Promise<ReleaseCalendarEvent[]> => {
  const next = nextEpisodeOnShow(details);
  const events: ReleaseCalendarEvent[] = [];

  if (next) {
    let season: TmdbSeasonDetails | null = null;
    try {
      season = await fetchTvSeason(Number(entry.tmdbId), next.seasonNumber);
    } catch {
      season = null;
    }
    const episodes = seasonEpisodes(season, next.seasonNumber);
    const includedEpisodes = new Set<number>();
    episodes.forEach((episode) => {
      if (episode.episodeNumber < next.episodeNumber) return;
      if (!episode.airDate || episode.airDate < today) return;
      includedEpisodes.add(episode.episodeNumber);
      events.push(tvEvent(entry, episode, episode.airDate));
    });

    const nextDate =
      next.airDate && next.airDate >= today ? next.airDate : null;
    if (
      !includedEpisodes.has(next.episodeNumber) &&
      (nextDate || !next.airDate)
    ) {
      events.push(tvEvent(entry, next, nextDate));
    }
    return events;
  }

  if (details.in_production === true) {
    events.push(tvEvent(entry, null, null));
  }
  return events;
};

export const buildReleaseCalendar = async (
  library: readonly LibraryEntry[] = [],
  today = localToday()
): Promise<ReleaseCalendarResult> => {
  const seen = new Set<string>();
  const entries = library.filter((entry) => {
    const tmdbId = Number(entry?.tmdbId);
    if (!entry?.mediaType || !Number.isFinite(tmdbId) || tmdbId <= 0) {
      return false;
    }
    const key = itemKey(entry.mediaType, tmdbId);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const events: ReleaseCalendarEvent[] = [];
  const tvEntries = entries.filter(
    (entry) => entry.mediaType === "tv" && entry.status !== "dropped"
  );
  let failedTvShows = 0;

  for (let i = 0; i < tvEntries.length; i += TV_CHUNK) {
    const chunk = tvEntries.slice(i, i + TV_CHUNK);
    const chunkEvents = await Promise.all(
      chunk.map(async (entry) => {
        try {
          const details = await fetchTvDetails(entry.tmdbId);
          return await upcomingTvEvents(entry, details, today);
        } catch {
          failedTvShows += 1;
          return [];
        }
      })
    );
    chunkEvents.forEach((items) => events.push(...items));
  }

  entries.forEach((entry) => {
    if (entry.mediaType !== "movie") return;
    if (entry.status === "dropped" || entry.status === "watched") return;
    if (!isValidAirDate(entry.releaseDate)) {
      if (entry.status === "watchlist") {
        events.push(movieEvent(entry, null));
      }
      return;
    }
    if (entry.releaseDate >= today) {
      events.push(movieEvent(entry, entry.releaseDate));
    }
  });

  events.sort((a, b) => {
    if (a.date && b.date) {
      return (
        a.date.localeCompare(b.date) ||
        a.title.localeCompare(b.title) ||
        (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0) ||
        (a.episodeNumber ?? 0) - (b.episodeNumber ?? 0)
      );
    }
    if (a.date) return -1;
    if (b.date) return 1;
    return a.title.localeCompare(b.title);
  });

  return { events, failedTvShows };
};

const escapeIcsText = (value: string): string =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");

const foldIcsLine = (line: string): string => {
  if (line.length <= 73) return line;
  const chunks: string[] = [];
  let remaining = line;
  while (remaining.length > 73) {
    chunks.push(remaining.slice(0, 73));
    remaining = remaining.slice(73);
    remaining = ` ${remaining}`;
  }
  chunks.push(remaining);
  return chunks.join("\r\n");
};

const pad2 = (value: number): string => String(value).padStart(2, "0");

const utcStamp = (date: Date): string =>
  `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(
    date.getUTCDate()
  )}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(
    date.getUTCSeconds()
  )}Z`;

export const buildCalendarIcs = (
  events: readonly ReleaseCalendarEvent[],
  now = new Date()
): string => {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Entertainment Now//Release Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Entertainment Now Releases",
  ];
  const stamp = utcStamp(now);
  events.forEach((event) => {
    if (!isValidAirDate(event.date)) return;
    const start = event.date.replace(/-/g, "");
    const end = dayjs(event.date).add(1, "day").format("YYYYMMDD");
    const summary =
      event.mediaType === "tv"
        ? `${event.title}${
            event.seasonNumber != null && event.episodeNumber != null
              ? ` - ${episodeCode(event.seasonNumber, event.episodeNumber)}`
              : ""
          }${event.episodeName ? ` - ${event.episodeName}` : ""}`
        : `${event.title} release`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(event.id)}@entertainmentnow`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      "END:VEVENT"
    );
  });
  lines.push("END:VCALENDAR");
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
};
