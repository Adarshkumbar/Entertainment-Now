import type { LibraryEntry, MediaType } from "../types/domain";
import type { TitleDetails } from "./stats";

export type TonightSource = "watchlist" | "library";

export type TonightMood =
  | "thrilling"
  | "feelgood"
  | "heartfelt"
  | "adventurous"
  | "chilling"
  | "trueStories";

export type TonightMoodFilter = TonightMood | "any";

export type TonightRuntime = "any" | "short" | "medium" | "long";

export type TonightSeedKind = "favorite" | "liked" | "rated";

export interface TonightMoodDefinition {
  id: TonightMood;
  genreIds: readonly number[];
}

export const TONIGHT_MOODS: readonly TonightMoodDefinition[] = [
  { id: "thrilling", genreIds: [53, 9648, 80, 10768] },
  { id: "feelgood", genreIds: [35, 10751, 10762, 16, 10402] },
  { id: "heartfelt", genreIds: [18, 10749, 10402] },
  { id: "adventurous", genreIds: [12, 28, 14, 878, 10759, 10765] },
  { id: "chilling", genreIds: [27, 53, 9648] },
  { id: "trueStories", genreIds: [99, 36, 10763, 10768] },
];

export interface TonightSeed {
  key: string;
  title: string;
  mediaType: MediaType;
  tmdbId: number;
  kind: TonightSeedKind;
  rating: number | null;
}

export interface TonightFilters {
  mood: TonightMoodFilter;
  runtime: TonightRuntime;
  useTaste: boolean;
}

export type TonightReason =
  | { kind: "watchlist" }
  | { kind: "watching" }
  | { kind: "library" }
  | { kind: "mood"; mood: TonightMood; genres: string[] }
  | {
      kind: "taste";
      seedTitle: string;
      seedKind: TonightSeedKind;
      rating: number | null;
    }
  | { kind: "runtime"; minutes: number; mediaType: MediaType }
  | { kind: "tmdbRating"; rating: number };

export interface TonightSuggestion {
  key: string;
  entry: LibraryEntry;
  score: number;
  genres: string[];
  runtimeMinutes: number | null;
  reasons: TonightReason[];
}

export interface TonightMediaRef {
  mediaType: MediaType;
  tmdbId: number;
}

export interface TonightTasteProfile {
  genreWeights: Record<number, number>;
  seedGenres: Record<string, number[]>;
}

export interface TonightBuildInput {
  candidates?: readonly LibraryEntry[];
  details?: ReadonlyMap<string, TitleDetails>;
  seeds?: readonly TonightSeed[];
  filters?: Partial<TonightFilters>;
}

const moodGenreSets = new Map<TonightMood, Set<number>>(
  TONIGHT_MOODS.map((mood) => [mood.id, new Set(mood.genreIds)])
);

export const tonightDetailsKey = (item: {
  mediaType: MediaType;
  tmdbId: number | string;
}): string => `${item.mediaType}_${Number(item.tmdbId)}`;

export const tonightMoodGenreIds = (mood: TonightMood): number[] => [
  ...(moodGenreSets.get(mood) || []),
];

export const isTonightEligible = (entry: LibraryEntry | null | undefined): boolean => {
  if (!entry || !entry.mediaType || !Number.isFinite(Number(entry.tmdbId))) {
    return false;
  }
  if (entry.status === "watched" || entry.status === "dropped") return false;
  if (entry.watchedAt) return false;
  if (Number(entry.rewatchCount) > 0) return false;
  return (
    entry.status === "watchlist" ||
    entry.status === "watching" ||
    entry.status == null
  );
};

export const selectTonightCandidates = (
  library: readonly LibraryEntry[] = [],
  source: TonightSource = "watchlist"
): LibraryEntry[] =>
  library.filter((entry) => {
    if (!isTonightEligible(entry)) return false;
    return source === "library" || entry.status === "watchlist";
  });

const seedPriority = (kind: TonightSeedKind): number => {
  if (kind === "favorite") return 3;
  if (kind === "liked") return 2;
  return 1;
};

const seedWeight = (kind: TonightSeedKind): number => {
  if (kind === "favorite") return 3;
  if (kind === "liked") return 2.5;
  return 2;
};

export const selectTonightSeeds = (
  library: readonly LibraryEntry[] = [],
  limit = 6
): TonightSeed[] => {
  const seeds: Array<{
    entry: LibraryEntry;
    kind: TonightSeedKind;
    priority: number;
    rating: number;
  }> = [];

  library.forEach((entry) => {
    if (!entry || !entry.mediaType || !Number.isFinite(Number(entry.tmdbId))) {
      return;
    }
    let kind: TonightSeedKind | null = null;
    if (entry.favorite) kind = "favorite";
    else if (entry.liked) kind = "liked";
    else if (entry.rating != null && Number(entry.rating) >= 8) kind = "rated";
    if (!kind) return;
    seeds.push({
      entry,
      kind,
      priority: seedPriority(kind),
      rating: entry.rating == null ? 0 : Number(entry.rating),
    });
  });

  seeds.sort(
    (a, b) =>
      b.priority - a.priority ||
      b.rating - a.rating ||
      String(a.entry.title || "").localeCompare(String(b.entry.title || ""))
  );

  return seeds.slice(0, Math.max(0, limit)).map(({ entry, kind }) => ({
    key: entry.id || tonightDetailsKey(entry),
    title: entry.title || "",
    mediaType: entry.mediaType,
    tmdbId: Number(entry.tmdbId),
    kind,
    rating: entry.rating == null ? null : Number(entry.rating),
  }));
};

export const tonightEnrichmentItems = (
  candidates: readonly LibraryEntry[] = [],
  seeds: readonly TonightSeed[] = []
): TonightMediaRef[] => {
  const seen = new Set<string>();
  const items: TonightMediaRef[] = [];
  const add = (mediaType: MediaType, tmdbId: number | string) => {
    const numericId = Number(tmdbId);
    if (!mediaType || !Number.isFinite(numericId) || numericId <= 0) return;
    const key = tonightDetailsKey({ mediaType, tmdbId: numericId });
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ mediaType, tmdbId: numericId });
  };

  seeds.forEach((seed) => add(seed.mediaType, seed.tmdbId));
  candidates.forEach((entry) => add(entry.mediaType, entry.tmdbId));
  return items;
};

const validGenreIds = (details: TitleDetails | undefined): number[] => {
  const ids: number[] = [];
  const seen = new Set<number>();
  (details?.genres || []).forEach((genre) => {
    const id = Number(genre?.id);
    if (!Number.isFinite(id) || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  });
  return ids;
};

export const tonightRuntimeMinutes = (
  entry: Pick<LibraryEntry, "mediaType" | "tmdbId">,
  details: ReadonlyMap<string, TitleDetails>
): number | null => {
  const detail = details.get(tonightDetailsKey(entry));
  if (!detail) return null;
  if (entry.mediaType === "tv") {
    const episodeRuntimes = (detail.episodeRuntime || [])
      .map((value) => Number(value))
      .filter((value) => Number.isFinite(value) && value > 0);
    if (!episodeRuntimes.length) return null;
    const total = episodeRuntimes.reduce((sum, value) => sum + value, 0);
    return Math.round(total / episodeRuntimes.length);
  }
  const runtime = Number(detail.runtime);
  return Number.isFinite(runtime) && runtime > 0 ? Math.round(runtime) : null;
};

export const tonightRuntimeFits = (
  minutes: number | null,
  runtime: TonightRuntime
): boolean => {
  if (runtime === "any") return true;
  if (minutes == null) return false;
  if (runtime === "short") return minutes <= 100;
  if (runtime === "medium") return minutes > 100 && minutes <= 130;
  return minutes > 130;
};

export const buildTonightTasteProfile = (
  seeds: readonly TonightSeed[] = [],
  details: ReadonlyMap<string, TitleDetails> = new Map()
): TonightTasteProfile => {
  const genreWeights: Record<number, number> = {};
  const seedGenres: Record<string, number[]> = {};

  seeds.forEach((seed) => {
    const ids = validGenreIds(details.get(tonightDetailsKey(seed)));
    seedGenres[seed.key] = ids;
    const weight = seedWeight(seed.kind);
    ids.forEach((id) => {
      genreWeights[id] = (genreWeights[id] || 0) + weight;
    });
  });

  return { genreWeights, seedGenres };
};

const findTasteMatch = (
  candidateKey: string,
  genreIds: readonly number[],
  seeds: readonly TonightSeed[],
  profile: TonightTasteProfile
): { seed: TonightSeed; overlap: number; score: number } | null => {
  let best: { seed: TonightSeed; overlap: number; score: number } | null = null;
  seeds.forEach((seed) => {
    if (seed.key === candidateKey) return;
    const seedGenres = profile.seedGenres[seed.key] || [];
    const overlap = seedGenres.filter((id) => genreIds.includes(id)).length;
    if (overlap <= 0) return;
    const score = overlap * seedWeight(seed.kind);
    if (
      !best ||
      score > best.score ||
      (score === best.score && overlap > best.overlap)
    ) {
      best = { seed, overlap, score };
    }
  });
  return best;
};

export const buildTonightSuggestions = ({
  candidates = [],
  details = new Map(),
  seeds = [],
  filters = {},
}: TonightBuildInput = {}): TonightSuggestion[] => {
  const mood: TonightMoodFilter = filters.mood ?? "any";
  const runtime: TonightRuntime = filters.runtime ?? "any";
  const useTaste = filters.useTaste ?? true;
  const moodIds = mood === "any" ? null : moodGenreSets.get(mood) || new Set<number>();
  const tasteSeeds = useTaste ? seeds : [];
  const tasteProfile = buildTonightTasteProfile(tasteSeeds, details);
  const suggestions: TonightSuggestion[] = [];

  candidates.forEach((entry) => {
    if (!entry) return;
    const key = entry.id || tonightDetailsKey(entry);
    const detail = details.get(tonightDetailsKey(entry));
    const genrePairs = (detail?.genres || [])
      .map((genre) => ({ id: Number(genre?.id), name: String(genre?.name || "") }))
      .filter((genre) => Number.isFinite(genre.id));
    const genreIds: number[] = [];
    const genreNames: string[] = [];
    genrePairs.forEach(({ id, name }) => {
      if (!genreIds.includes(id)) genreIds.push(id);
      if (name && !genreNames.includes(name)) genreNames.push(name);
    });

    let moodGenres: string[] = [];
    if (moodIds) {
      if (!genreIds.length) return;
      moodGenres = genrePairs
        .filter(({ id }) => moodIds.has(id))
        .map(({ name }) => name)
        .filter((name, index, list) => Boolean(name) && list.indexOf(name) === index);
      if (!moodGenres.length) return;
    }

    const runtimeMinutes = tonightRuntimeMinutes(entry, details);
    if (!tonightRuntimeFits(runtimeMinutes, runtime)) return;

    const tasteMatch = useTaste
      ? findTasteMatch(key, genreIds, tasteSeeds, tasteProfile)
      : null;
    const tmdbRating = Number(entry.voteAverage);
    const hasTmdbRating = Number.isFinite(tmdbRating) && tmdbRating > 0;

    let score = 0;
    if (entry.status === "watchlist") score += 4;
    else if (entry.status === "watching") score += 3;
    else score += 1;
    if (entry.favorite) score += 2.5;
    if (entry.liked) score += 1.5;
    if (hasTmdbRating) score += Math.min(5, tmdbRating / 2);
    if (entry.rating != null && Number(entry.rating) >= 8) score += 1;
    if (mood !== "any") score += 20 + Math.min(3, moodGenres.length);
    if (runtime !== "any") score += 4;
    if (useTaste) {
      const affinity = genreIds.reduce(
        (sum, id) => sum + Number(tasteProfile.genreWeights[id] || 0),
        0
      );
      score += Math.min(12, affinity * 0.5);
      if (tasteMatch) score += Math.min(10, tasteMatch.score);
    }

    const reasons: TonightReason[] = [];
    if (entry.status === "watchlist") reasons.push({ kind: "watchlist" });
    else if (entry.status === "watching") reasons.push({ kind: "watching" });
    else reasons.push({ kind: "library" });

    if (mood !== "any") {
      reasons.push({ kind: "mood", mood, genres: moodGenres.slice(0, 3) });
    }
    if (tasteMatch) {
      reasons.push({
        kind: "taste",
        seedTitle: tasteMatch.seed.title,
        seedKind: tasteMatch.seed.kind,
        rating: tasteMatch.seed.rating,
      });
    }
    if (runtime !== "any" && runtimeMinutes != null) {
      reasons.push({
        kind: "runtime",
        minutes: runtimeMinutes,
        mediaType: entry.mediaType,
      });
    }
    if (hasTmdbRating && tmdbRating >= 7.5) {
      reasons.push({
        kind: "tmdbRating",
        rating: Math.round(tmdbRating * 10) / 10,
      });
    }

    suggestions.push({
      key,
      entry,
      score: Math.round(score * 100) / 100,
      genres: genreNames.slice(0, 3),
      runtimeMinutes,
      reasons: reasons.slice(0, 3),
    });
  });

  suggestions.sort(
    (a, b) =>
      b.score - a.score ||
      String(a.entry.title || "").localeCompare(String(b.entry.title || "")) ||
      a.key.localeCompare(b.key)
  );

  return suggestions;
};
