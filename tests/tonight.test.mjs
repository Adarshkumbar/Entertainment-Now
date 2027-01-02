import { test } from "node:test";
import assert from "node:assert/strict";

import {
  TONIGHT_MOODS,
  buildTonightSuggestions,
  buildTonightTasteProfile,
  isTonightEligible,
  selectTonightCandidates,
  selectTonightSeeds,
  tonightDetailsKey,
  tonightEnrichmentItems,
  tonightMoodGenreIds,
  tonightRuntimeFits,
  tonightRuntimeMinutes,
} from "../src/services/tonight.ts";

const entry = (overrides = {}) => ({
  id: "movie_1",
  mediaType: "movie",
  tmdbId: 1,
  title: "Alpha",
  posterPath: "/alpha.jpg",
  voteAverage: 7,
  releaseDate: "2020-01-01",
  status: "watchlist",
  favorite: false,
  liked: false,
  rating: null,
  ratedAt: null,
  watchedAt: null,
  lastWatchedAt: null,
  rewatchCount: 0,
  note: "",
  tags: [],
  addedAt: null,
  updatedAt: null,
  ...overrides,
});

const detailsMap = (items) => new Map(Object.entries(items));

const detail = (genres, runtime = 110, episodeRuntime = []) => ({
  genres: genres.map(([id, name]) => ({ id, name })),
  runtime,
  episodeRuntime,
});

const suggestionKeys = (suggestions) => suggestions.map((item) => item.key);

test("tonightDetailsKey normalizes ids and keeps media types separate", () => {
  assert.equal(tonightDetailsKey({ mediaType: "movie", tmdbId: 550 }), "movie_550");
  assert.equal(tonightDetailsKey({ mediaType: "tv", tmdbId: "1399" }), "tv_1399");
  assert.notEqual(
    tonightDetailsKey({ mediaType: "movie", tmdbId: 1 }),
    tonightDetailsKey({ mediaType: "tv", tmdbId: 1 })
  );
});

test("isTonightEligible excludes finished titles and invalid input", () => {
  assert.equal(isTonightEligible(entry({ status: "watchlist" })), true);
  assert.equal(isTonightEligible(entry({ status: "watching" })), true);
  assert.equal(isTonightEligible(entry({ status: null })), true);
  assert.equal(isTonightEligible(entry({ status: "watched" })), false);
  assert.equal(isTonightEligible(entry({ status: "dropped" })), false);
  assert.equal(isTonightEligible(entry({ watchedAt: "2024-01-01" })), false);
  assert.equal(isTonightEligible(entry({ rewatchCount: 1 })), false);
  assert.equal(isTonightEligible(entry({ tmdbId: "not-a-number" })), false);
  assert.equal(isTonightEligible(entry({ mediaType: "" })), false);
  assert.equal(isTonightEligible(null), false);
  assert.equal(isTonightEligible(undefined), false);
});

test("selectTonightCandidates respects the requested source and order", () => {
  const library = [
    entry({ id: "movie_1", tmdbId: 1, status: "watchlist" }),
    entry({ id: "tv_2", mediaType: "tv", tmdbId: 2, status: "watching" }),
    entry({ id: "movie_3", tmdbId: 3, status: null }),
    entry({ id: "movie_4", tmdbId: 4, status: "watched" }),
    entry({ id: "movie_5", tmdbId: 5, status: "dropped" }),
    entry({ id: "movie_6", tmdbId: 6, status: "watchlist", watchedAt: "2024-01-01" }),
    entry({ id: "movie_7", tmdbId: 7, status: "watchlist", rewatchCount: 2 }),
  ];

  assert.deepEqual(
    suggestionKeys(selectTonightCandidates(library, "watchlist").map((item) => ({ key: item.id }))),
    ["movie_1"]
  );
  assert.deepEqual(
    suggestionKeys(selectTonightCandidates(library, "library").map((item) => ({ key: item.id }))),
    ["movie_1", "tv_2", "movie_3"]
  );
  assert.deepEqual(selectTonightCandidates([], "watchlist"), []);
  assert.deepEqual(selectTonightCandidates(undefined, "library"), []);
});

test("selectTonightSeeds prioritizes favorites, likes, and high ratings", () => {
  const library = [
    entry({ id: "rated-8", tmdbId: 1, rating: 8, title: "Rated Eight" }),
    entry({ id: "rated-low", tmdbId: 2, rating: 7.5, title: "Too Low" }),
    entry({ id: "liked-10", tmdbId: 3, liked: true, rating: 10, title: "Liked Ten" }),
    entry({ id: "fav-5", tmdbId: 4, favorite: true, rating: 5, title: "Fav Five" }),
    entry({ id: "both", tmdbId: 5, favorite: true, liked: true, rating: 9, title: "Both" }),
    entry({ id: "plain", tmdbId: 6, title: "Plain" }),
  ];

  const seeds = selectTonightSeeds(library);
  assert.deepEqual(
    seeds.map((seed) => seed.key),
    ["both", "fav-5", "liked-10", "rated-8"]
  );
  assert.deepEqual(
    seeds.map((seed) => seed.kind),
    ["favorite", "favorite", "liked", "rated"]
  );
  assert.equal(seeds[3].rating, 8);
  assert.equal(selectTonightSeeds(library, 2).length, 2);
  assert.equal(selectTonightSeeds(library, 0).length, 0);
  assert.deepEqual(selectTonightSeeds(undefined), []);
});

test("tonightEnrichmentItems orders seeds first and deduplicates", () => {
  const candidates = [
    entry({ id: "movie_1", tmdbId: 1 }),
    entry({ id: "movie_1-dup", tmdbId: 1 }),
    entry({ id: "tv_2", mediaType: "tv", tmdbId: 2 }),
    entry({ id: "bad", tmdbId: 0 }),
  ];
  const seeds = [
    { key: "tv_2", title: "Show", mediaType: "tv", tmdbId: 2, kind: "favorite", rating: 10 },
    { key: "movie_3", title: "Seed", mediaType: "movie", tmdbId: 3, kind: "liked", rating: 9 },
  ];

  assert.deepEqual(tonightEnrichmentItems(candidates, seeds), [
    { mediaType: "tv", tmdbId: 2 },
    { mediaType: "movie", tmdbId: 3 },
    { mediaType: "movie", tmdbId: 1 },
  ]);
  assert.deepEqual(tonightEnrichmentItems(), []);
});

test("runtime helpers use movie runtime and average TV episode runtime", () => {
  const details = detailsMap({
    movie_1: detail([], 121.4),
    tv_2: detail([], null, [42, 50, 0, "bad"]),
    tv_3: detail([], null, []),
    movie_4: detail([], 0),
  });

  assert.equal(tonightRuntimeMinutes({ mediaType: "movie", tmdbId: 1 }, details), 121);
  assert.equal(tonightRuntimeMinutes({ mediaType: "tv", tmdbId: 2 }, details), 46);
  assert.equal(tonightRuntimeMinutes({ mediaType: "tv", tmdbId: 3 }, details), null);
  assert.equal(tonightRuntimeMinutes({ mediaType: "movie", tmdbId: 4 }, details), null);
  assert.equal(tonightRuntimeMinutes({ mediaType: "movie", tmdbId: 99 }, details), null);
});

test("tonightRuntimeFits handles bucket boundaries", () => {
  assert.equal(tonightRuntimeFits(null, "any"), true);
  assert.equal(tonightRuntimeFits(null, "short"), false);
  assert.equal(tonightRuntimeFits(100, "short"), true);
  assert.equal(tonightRuntimeFits(101, "short"), false);
  assert.equal(tonightRuntimeFits(101, "medium"), true);
  assert.equal(tonightRuntimeFits(130, "medium"), true);
  assert.equal(tonightRuntimeFits(100, "medium"), false);
  assert.equal(tonightRuntimeFits(131, "medium"), false);
  assert.equal(tonightRuntimeFits(131, "long"), true);
  assert.equal(tonightRuntimeFits(130, "long"), false);
});

test("mood definitions return defensive genre id copies", () => {
  assert.equal(TONIGHT_MOODS.length, 6);
  assert.deepEqual(tonightMoodGenreIds("thrilling"), [53, 9648, 80, 10768]);
  assert.deepEqual(tonightMoodGenreIds("feelgood"), [35, 10751, 10762, 16, 10402]);
  assert.deepEqual(tonightMoodGenreIds("heartfelt"), [18, 10749, 10402]);
  assert.deepEqual(tonightMoodGenreIds("adventurous"), [12, 28, 14, 878, 10759, 10765]);
  assert.deepEqual(tonightMoodGenreIds("chilling"), [27, 53, 9648]);
  assert.deepEqual(tonightMoodGenreIds("trueStories"), [99, 36, 10763, 10768]);
  const copy = tonightMoodGenreIds("chilling");
  copy.push(999);
  assert.deepEqual(tonightMoodGenreIds("chilling"), [27, 53, 9648]);
});

test("buildTonightSuggestions includes status and rating reasons and caps reasons at three", () => {
  const movie = entry({
    id: "movie_1",
    tmdbId: 1,
    status: "watchlist",
    voteAverage: 8.2,
    favorite: true,
  });
  const details = detailsMap({
    movie_1: detail([[53, "Thriller"], [18, "Drama"]], 105),
  });
  const seeds = [
    { key: "movie_9", title: "Seed", mediaType: "movie", tmdbId: 9, kind: "favorite", rating: 10 },
  ];
  const detailsWithSeed = new Map(details);
  detailsWithSeed.set("movie_9", detail([[53, "Thriller"]], 100));

  const [suggestion] = buildTonightSuggestions({
    candidates: [movie],
    details: detailsWithSeed,
    seeds,
    filters: { mood: "thrilling", runtime: "medium", useTaste: true },
  });

  assert.equal(suggestion.key, "movie_1");
  assert.equal(suggestion.genres.length, 2);
  assert.equal(suggestion.runtimeMinutes, 105);
  assert.equal(suggestion.reasons.length, 3);
  assert.deepEqual(
    suggestion.reasons.map((reason) => reason.kind),
    ["watchlist", "mood", "taste"]
  );
  assert.deepEqual(suggestion.reasons[1], {
    kind: "mood",
    mood: "thrilling",
    genres: ["Thriller"],
  });
  assert.equal(suggestion.reasons[2].seedTitle, "Seed");
  assert.ok(suggestion.score > 20);
});

test("buildTonightSuggestions applies base status ordering and TMDB rating reasons", () => {
  const watchlist = entry({ id: "movie_1", tmdbId: 1, title: "B Watchlist", status: "watchlist" });
  const watching = entry({ id: "tv_2", mediaType: "tv", tmdbId: 2, title: "A Watching", status: "watching" });
  const plain = entry({
    id: "movie_3",
    tmdbId: 3,
    title: "C Plain",
    status: null,
    voteAverage: 8.1,
  });
  const lowRated = entry({ id: "movie_4", tmdbId: 4, title: "D Low", status: null, voteAverage: 7.4 });
  const details = detailsMap({
    movie_1: detail([], 100),
    tv_2: detail([], null, [30]),
    movie_3: detail([], 100),
    movie_4: detail([], 100),
  });

  const suggestions = buildTonightSuggestions({
    candidates: [lowRated, plain, watching, watchlist],
    details,
    seeds: [],
  });

  assert.deepEqual(suggestionKeys(suggestions), ["movie_1", "tv_2", "movie_3", "movie_4"]);
  const map = new Map(suggestions.map((item) => [item.key, item]));
  assert.deepEqual(map.get("movie_1").reasons, [{ kind: "watchlist" }]);
  assert.deepEqual(map.get("tv_2").reasons, [{ kind: "watching" }]);
  assert.deepEqual(map.get("movie_3").reasons, [
    { kind: "library" },
    { kind: "tmdbRating", rating: 8.1 },
  ]);
  assert.deepEqual(map.get("movie_4").reasons, [{ kind: "library" }]);
  assert.ok(map.get("movie_1").score > map.get("tv_2").score);
  assert.ok(map.get("tv_2").score > map.get("movie_3").score);
});

test("buildTonightSuggestions filters by mood and skips titles without details or matching genres", () => {
  const thriller = entry({ id: "movie_1", tmdbId: 1, title: "Thriller" });
  const comedy = entry({ id: "movie_2", tmdbId: 2, title: "Comedy" });
  const missing = entry({ id: "movie_3", tmdbId: 3, title: "Missing" });
  const empty = entry({ id: "movie_4", tmdbId: 4, title: "Empty" });
  const details = detailsMap({
    movie_1: detail([[53, "Thriller"], [80, "Crime"]], 100),
    movie_2: detail([[35, "Comedy"]], 100),
    movie_4: detail([], 100),
  });

  const suggestions = buildTonightSuggestions({
    candidates: [thriller, comedy, missing, empty],
    details,
    seeds: [],
    filters: { mood: "thrilling" },
  });

  assert.deepEqual(suggestionKeys(suggestions), ["movie_1"]);
  assert.deepEqual(suggestions[0].reasons.find((reason) => reason.kind === "mood"), {
    kind: "mood",
    mood: "thrilling",
    genres: ["Thriller", "Crime"],
  });
});

test("buildTonightSuggestions filters by runtime and reports rounded runtime reasons", () => {
  const short = entry({ id: "movie_1", tmdbId: 1, title: "Short" });
  const long = entry({ id: "movie_2", tmdbId: 2, title: "Long" });
  const unknown = entry({ id: "movie_3", tmdbId: 3, title: "Unknown" });
  const shortTv = entry({ id: "tv_4", mediaType: "tv", tmdbId: 4, title: "Short TV" });
  const details = detailsMap({
    movie_1: detail([], 98),
    movie_2: detail([], 145),
    tv_4: detail([], null, [25, 25]),
  });

  const suggestions = buildTonightSuggestions({
    candidates: [long, unknown, short, shortTv],
    details,
    seeds: [],
    filters: { runtime: "short" },
  });

  assert.deepEqual(suggestionKeys(suggestions), ["movie_1", "tv_4"]);
  const map = new Map(suggestions.map((item) => [item.key, item]));
  assert.deepEqual(map.get("movie_1").reasons.at(-1), {
    kind: "runtime",
    minutes: 98,
    mediaType: "movie",
  });
  assert.deepEqual(map.get("tv_4").reasons.at(-1), {
    kind: "runtime",
    minutes: 25,
    mediaType: "tv",
  });
});

test("taste matching uses favorite/liked/rated seeds, details, and excludes the candidate itself", () => {
  const candidate = entry({ id: "movie_2", tmdbId: 2, title: "Candidate" });
  const seedFavorite = entry({
    id: "movie_1",
    tmdbId: 1,
    title: "Fav Seed",
    favorite: true,
    rating: 10,
  });
  const seedLiked = entry({
    id: "movie_3",
    tmdbId: 3,
    title: "Liked Seed",
    liked: true,
    rating: 7,
  });
  const seedRated = entry({
    id: "movie_4",
    tmdbId: 4,
    title: "Rated Seed",
    rating: 8.5,
  });
  const details = detailsMap({
    movie_1: detail([[28, "Action"], [18, "Drama"]], 100),
    movie_2: detail([[28, "Action"], [18, "Drama"]], 100),
    movie_3: detail([[28, "Action"]], 100),
    movie_4: detail([[18, "Drama"]], 100),
  });
  const seeds = selectTonightSeeds([seedFavorite, seedLiked, seedRated]);

  const [favoriteMatch] = buildTonightSuggestions({
    candidates: [candidate],
    details,
    seeds,
  });
  assert.deepEqual(favoriteMatch.reasons.find((reason) => reason.kind === "taste"), {
    kind: "taste",
    seedTitle: "Fav Seed",
    seedKind: "favorite",
    rating: 10,
  });

  const [withoutTaste] = buildTonightSuggestions({
    candidates: [candidate],
    details,
    seeds,
    filters: { useTaste: false },
  });
  assert.equal(withoutTaste.reasons.some((reason) => reason.kind === "taste"), false);

  const [ratedSeedMatch] = buildTonightSuggestions({
    candidates: [candidate],
    details,
    seeds: seeds.filter((seed) => seed.key === "movie_4"),
  });
  assert.deepEqual(ratedSeedMatch.reasons.find((reason) => reason.kind === "taste"), {
    kind: "taste",
    seedTitle: "Rated Seed",
    seedKind: "rated",
    rating: 8.5,
  });

  const selfSeed = entry({ id: "movie_5", tmdbId: 5, title: "Self", favorite: true });
  const selfDetails = detailsMap({ movie_5: detail([[28, "Action"]], 100) });
  const [selfSuggestion] = buildTonightSuggestions({
    candidates: [selfSeed],
    details: selfDetails,
    seeds: selectTonightSeeds([selfSeed]),
  });
  assert.equal(selfSuggestion.reasons.some((reason) => reason.kind === "taste"), false);
});

test("buildTonightTasteProfile weights seed kinds and records seed genres", () => {
  const seeds = [
    { key: "movie_1", title: "Fav", mediaType: "movie", tmdbId: 1, kind: "favorite", rating: 10 },
    { key: "movie_2", title: "Liked", mediaType: "movie", tmdbId: 2, kind: "liked", rating: 7 },
    { key: "movie_3", title: "Rated", mediaType: "movie", tmdbId: 3, kind: "rated", rating: 8 },
  ];
  const details = detailsMap({
    movie_1: detail([[28, "Action"], [28, "Action"]], 100),
    movie_2: detail([[28, "Action"], [35, "Comedy"]], 100),
    movie_3: detail([[18, "Drama"]], 100),
  });

  const profile = buildTonightTasteProfile(seeds, details);
  assert.equal(profile.genreWeights[28], 5.5);
  assert.equal(profile.genreWeights[35], 2.5);
  assert.equal(profile.genreWeights[18], 2);
  assert.deepEqual(profile.seedGenres.movie_1, [28]);
  assert.deepEqual(profile.seedGenres.movie_2, [28, 35]);
  assert.deepEqual(profile.seedGenres.movie_3, [18]);
});

test("buildTonightSuggestions handles empty input and deterministic tie sorting", () => {
  assert.deepEqual(buildTonightSuggestions(), []);
  assert.deepEqual(buildTonightSuggestions({ candidates: [], details: detailsMap({}) }), []);

  const b = entry({ id: "movie_2", tmdbId: 2, title: "Beta", status: null, voteAverage: 0 });
  const a = entry({ id: "movie_1", tmdbId: 1, title: "Alpha", status: null, voteAverage: 0 });
  const c = entry({ id: "movie_3", tmdbId: 3, title: "Alpha", status: null, voteAverage: 0 });
  const suggestions = buildTonightSuggestions({
    candidates: [b, c, a],
    details: detailsMap({}),
    seeds: [],
  });
  assert.deepEqual(suggestionKeys(suggestions), ["movie_1", "movie_3", "movie_2"]);
});
