/**
 * Shared helpers for normalizing TMDB titles and building document ids.
 *
 * Every user-data document keys a title by `"<mediaType>_<tmdbId>"`, e.g.
 * `"movie_550"` or `"tv_1399"`. The same key is used in the private library,
 * reviews, diary entries and list items so a title can be joined across
 * collections without another lookup.
 */

export const itemKey = (mediaType, id) => `${mediaType}_${id}`;

export const mediaKey = (mediaType, id) => itemKey(mediaType, id);

/** Split a `"<mediaType>_<tmdbId>"` key back into its parts. */
export const parseMediaKey = (key) => {
  const [mediaType, rawId] = String(key || "").split("_");
  return { mediaType, tmdbId: Number(rawId) || null };
};

/** Normalize a raw TMDB object (or our persisted shape) into a snapshot. */
export const normalizeMedia = (media) => {
  const rawId = media?.id ?? media?.tmdbId ?? null;
  return {
    tmdbId: rawId == null ? null : Number(rawId),
    mediaType: media?.mediaType || media?.media_type || null,
    title: media?.title || media?.name || "",
    posterPath: media?.poster_path ?? media?.posterPath ?? "",
    voteAverage:
      media?.vote_average != null
        ? Number(media.vote_average)
        : media?.voteAverage ?? null,
    releaseDate:
      media?.release_date || media?.first_air_date || media?.releaseDate || "",
  };
};

/** The canonical rating scale is 0.5–10 in half-point steps. */
export const RATING_MIN = 0.5;
export const RATING_MAX = 10;

export const isValidRating = (rating) => {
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
export const authorSnapshot = (user) => ({
  displayName:
    user?.displayName || user?.email?.split("@")[0] || "Anonymous",
  photoURL: user?.photoURL || "",
});
