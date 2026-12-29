/**
 * Shared helpers for normalizing TMDB titles and building document ids.
 *
 * Every user-data document keys a title by `"<mediaType>_<tmdbId>"`, e.g.
 * `"movie_550"` or `"tv_1399"`. The same key is used in the private library,
 * reviews, diary entries and list items so a title can be joined across
 * collections without another lookup.
 */

import type {
  AuthUserLike,
  AuthorSnapshot,
  MediaInput,
  MediaSnapshot,
  MediaType,
  RequiredMediaSnapshot,
} from "../types/domain";

export const itemKey = (
  mediaType: MediaType | string | null | undefined,
  id: number | string | null | undefined
): string => `${mediaType}_${id}`;

export const mediaKey = (
  mediaType: MediaType | string | null | undefined,
  id: number | string | null | undefined
): string => itemKey(mediaType, id);

/** Split a `"<mediaType>_<tmdbId>"` key back into its parts. */
export const parseMediaKey = (
  key: string | null | undefined
): { mediaType: string | undefined; tmdbId: number | null } => {
  const [mediaType, rawId] = String(key || "").split("_");
  return { mediaType, tmdbId: Number(rawId) || null };
};

/** Normalize a raw TMDB object (or our persisted shape) into a snapshot. */
export const normalizeMedia = (
  media: MediaInput | MediaSnapshot | null | undefined
): MediaSnapshot => {
  const input = (media || {}) as MediaInput;
  const rawId = input.id ?? input.tmdbId ?? null;
  return {
    tmdbId: rawId == null ? null : Number(rawId),
    mediaType: (input.mediaType || input.media_type || null) as MediaType | null,
    title: input.title || input.name || "",
    posterPath: input.poster_path ?? input.posterPath ?? "",
    voteAverage:
      input.vote_average != null
        ? Number(input.vote_average)
        : input.voteAverage ?? null,
    releaseDate:
      input.release_date || input.first_air_date || input.releaseDate || "",
  };
};

export const isResolvedMedia = (
  media: MediaSnapshot
): media is RequiredMediaSnapshot =>
  Boolean(media.tmdbId && media.mediaType);

/** The canonical rating scale is 0.5–10 in half-point steps. */
export const RATING_MIN = 0.5;
export const RATING_MAX = 10;

export const isValidRating = (rating: unknown): boolean => {
  if (rating == null) return true;
  const value = Number(rating);
  return (
    Number.isFinite(value) &&
    value >= RATING_MIN &&
    value <= RATING_MAX &&
    (value * 2) % 1 === 0
  );
};

/** Denormalized author snapshot stored on reviews and comments. */
export const authorSnapshot = (
  user: AuthUserLike | null | undefined
): AuthorSnapshot => ({
  displayName:
    user?.displayName || user?.email?.split("@")[0] || "Anonymous",
  photoURL: user?.photoURL || "",
});
