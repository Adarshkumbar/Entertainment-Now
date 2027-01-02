import type { ReactNode } from "react";
import {
  FaChevronRight,
  FaClock,
  FaFilm,
  FaMagic,
  FaRedo,
  FaSlidersH,
  FaStar,
  FaTv,
} from "react-icons/fa";

import "./style.scss";
import Img from "../lazyLoadImage/Img";
import PosterFallback from "../../assets/no-poster.png";
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";
import type { LibraryEntry, WatchStatus } from "../../types/domain";
import { TONIGHT_MOODS } from "../../services/tonight";
import type {
  TonightMood,
  TonightMoodFilter,
  TonightReason,
  TonightRuntime,
  TonightSource,
  TonightSuggestion,
} from "../../services/tonight";

type Translate = ReturnType<typeof useI18n>["t"];

export type TonightEmptyState =
  | { kind: "watchlist"; hasLibraryFallback: boolean }
  | { kind: "library" }
  | { kind: "filters" }
  | { kind: "services" };

export interface TonightPickerViewProps {
  posterBaseUrl?: string;
  libraryLoading: boolean;
  libraryError: string;
  onRetryLibrary: () => void;
  serviceLoading: boolean;
  serviceError: string;
  onRetryServices: () => void;
  activeServiceFilter: boolean;
  regionLabel: string;
  showServicesPicker: boolean;
  servicesPicker?: ReactNode;
  detailsLoading: boolean;
  detailsError: string;
  onRetryDetails: () => void;
  source: TonightSource;
  onSourceChange: (source: TonightSource) => void;
  mood: TonightMoodFilter;
  onMoodChange: (mood: TonightMoodFilter) => void;
  runtime: TonightRuntime;
  onRuntimeChange: (runtime: TonightRuntime) => void;
  useTaste: boolean;
  onUseTasteChange: (value: boolean) => void;
  onToggleServices: () => void;
  primary: TonightSuggestion | null;
  alternatives: TonightSuggestion[];
  suggestionCount: number;
  emptyState: TonightEmptyState | null;
  onPickAlternative: (key: string) => void;
  onNextPick: () => void;
  onOpenTitle: (entry: LibraryEntry) => void;
  onSwitchToLibrary: () => void;
  onResetFilters: () => void;
  onClearServices: () => void;
  onExploreMovies: () => void;
  onExploreShows: () => void;
}

const MOOD_LABEL_KEYS: Record<TonightMood, TranslationKey> = {
  thrilling: "tonight.moodThrilling",
  feelgood: "tonight.moodFeelgood",
  heartfelt: "tonight.moodHeartfelt",
  adventurous: "tonight.moodAdventurous",
  chilling: "tonight.moodChilling",
  trueStories: "tonight.moodTrueStories",
};

const RUNTIME_LABEL_KEYS: Record<TonightRuntime, TranslationKey> = {
  any: "tonight.runtimeAny",
  short: "tonight.runtimeShort",
  medium: "tonight.runtimeMedium",
  long: "tonight.runtimeLong",
};

const SOURCE_LABEL_KEYS: Record<TonightSource, TranslationKey> = {
  watchlist: "tonight.sourceWatchlist",
  library: "tonight.sourceLibrary",
};

const STATUS_LABEL_KEYS: Record<WatchStatus, TranslationKey> = {
  watchlist: "status.watchlist",
  watching: "status.watching",
  watched: "status.watched",
  dropped: "status.dropped",
};

const RUNTIME_OPTIONS: TonightRuntime[] = ["any", "short", "medium", "long"];
const SOURCE_OPTIONS: TonightSource[] = ["watchlist", "library"];

const posterFor = (entry: LibraryEntry, posterBaseUrl?: string) =>
  entry.posterPath && posterBaseUrl
    ? posterBaseUrl + entry.posterPath
    : PosterFallback;

const yearFor = (entry: LibraryEntry, t: Translate) =>
  entry.releaseDate ? entry.releaseDate.slice(0, 4) : t("common.tba");

const typeLabelKey = (entry: LibraryEntry): TranslationKey =>
  entry.mediaType === "tv" ? "tonight.show" : "tonight.movie";

const formatReason = (reason: TonightReason, t: Translate): string => {
  switch (reason.kind) {
    case "watchlist":
      return t("tonight.reasonWatchlist");
    case "watching":
      return t("tonight.reasonWatching");
    case "library":
      return t("tonight.reasonLibrary");
    case "mood":
      return t("tonight.reasonMood", {
        mood: t(MOOD_LABEL_KEYS[reason.mood]),
        genres: reason.genres.join(", "),
      });
    case "taste":
      if (reason.seedKind === "favorite") {
        return t("tonight.reasonTasteFavorite", { title: reason.seedTitle });
      }
      if (reason.seedKind === "liked") {
        return t("tonight.reasonTasteLiked", { title: reason.seedTitle });
      }
      return t("tonight.reasonTasteRated", {
        title: reason.seedTitle,
        rating: reason.rating ?? "",
      });
    case "runtime":
      return reason.mediaType === "tv"
        ? t("tonight.reasonRuntimeTv", { minutes: reason.minutes })
        : t("tonight.reasonRuntimeMovie", { minutes: reason.minutes });
    case "tmdbRating":
      return t("tonight.reasonTmdbRating", {
        rating: reason.rating.toFixed(1),
      });
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
};

const highlightReason = (reasons: TonightReason[]): TonightReason | null =>
  reasons.find(
    (reason) =>
      reason.kind !== "watchlist" &&
      reason.kind !== "watching" &&
      reason.kind !== "library"
  ) ||
  reasons[0] ||
  null;

const LoadingState = ({ message }: { message: string }) => (
  <div className="tonightLoading" role="status" aria-live="polite">
    <div className="tonightSkeleton" aria-hidden="true">
      <div className="tonightSkeletonPoster" />
      <div className="tonightSkeletonBody">
        <div className="tonightSkeletonLine isShort" />
        <div className="tonightSkeletonLine isTitle" />
        <div className="tonightSkeletonLine isMedium" />
        <div className="tonightSkeletonLine isLong" />
        <div className="tonightSkeletonLine isLong" />
      </div>
    </div>
    <p>{message}</p>
  </div>
);

const ErrorBanner = ({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}) => (
  <div className="tonightAlert" role="alert">
    <span>{message}</span>
    <button type="button" onClick={onRetry}>
      {retryLabel}
    </button>
  </div>
);

const TonightHero = ({
  suggestion,
  posterBaseUrl,
  suggestionCount,
  onOpenTitle,
  onNextPick,
  t,
}: {
  suggestion: TonightSuggestion;
  posterBaseUrl?: string;
  suggestionCount: number;
  onOpenTitle: (entry: LibraryEntry) => void;
  onNextPick: () => void;
  t: Translate;
}) => {
  const { entry, genres, runtimeMinutes, reasons } = suggestion;
  const rating =
    entry.voteAverage != null && Number(entry.voteAverage) > 0
      ? Number(entry.voteAverage).toFixed(1)
      : "";

  return (
    <article className="tonightHero" aria-live="polite">
      <button
        type="button"
        className="tonightHeroPoster"
        onClick={() => onOpenTitle(entry)}
        aria-label={t("myList.openTitle", { title: entry.title })}
      >
        <Img src={posterFor(entry, posterBaseUrl)} />
      </button>

      <div className="tonightHeroBody">
        <div className="tonightHeroMeta">
          <span className={`tonightType tonightType-${entry.mediaType}`}>
            {entry.mediaType === "tv" ? (
              <FaTv aria-hidden="true" />
            ) : (
              <FaFilm aria-hidden="true" />
            )}
            {t(typeLabelKey(entry))}
          </span>
          <span>{yearFor(entry, t)}</span>
          {entry.status && (
            <span className={`tonightStatus tonightStatus-${entry.status}`}>
              {t(STATUS_LABEL_KEYS[entry.status])}
            </span>
          )}
        </div>

        <h3 className="tonightHeroTitle">{entry.title}</h3>

        <div className="tonightFacts">
          {rating && (
            <span>
              <FaStar aria-hidden="true" /> {rating}
            </span>
          )}
          {runtimeMinutes != null && (
            <span>
              <FaClock aria-hidden="true" />{" "}
              {entry.mediaType === "tv"
                ? t("tonight.perEpisode", { minutes: runtimeMinutes })
                : t("tonight.minutes", { minutes: runtimeMinutes })}
            </span>
          )}
        </div>

        {genres.length > 0 && (
          <div className="tonightGenres" aria-label={t("tonight.genresAria")}>
            {genres.map((genre) => (
              <span key={genre}>{genre}</span>
            ))}
          </div>
        )}

        <ul className="tonightReasons">
          {reasons.map((reason, index) => (
            <li key={`${reason.kind}-${index}`}>{formatReason(reason, t)}</li>
          ))}
        </ul>

        <div className="tonightHeroActions">
          <button
            type="button"
            className="tonightPrimaryBtn"
            onClick={() => onOpenTitle(entry)}
          >
            {t("tonight.viewDetails")}
            <FaChevronRight aria-hidden="true" />
          </button>
          {suggestionCount > 1 && (
            <button
              type="button"
              className="tonightSecondaryBtn"
              onClick={onNextPick}
            >
              <FaRedo aria-hidden="true" />
              {t("tonight.pickAnother")}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

const TonightAlternatives = ({
  suggestions,
  posterBaseUrl,
  onPickAlternative,
  t,
}: {
  suggestions: TonightSuggestion[];
  posterBaseUrl?: string;
  onPickAlternative: (key: string) => void;
  t: Translate;
}) => {
  if (!suggestions.length) return null;
  return (
    <section
      className="tonightAlternatives"
      aria-labelledby="tonight-alternatives-heading"
    >
      <h3 id="tonight-alternatives-heading">{t("tonight.alternatives")}</h3>
      <div className="tonightAltGrid">
        {suggestions.map((suggestion) => {
          const { entry, reasons, runtimeMinutes } = suggestion;
          const reason = highlightReason(reasons);
          return (
            <button
              key={suggestion.key}
              type="button"
              className="tonightAltCard"
              onClick={() => onPickAlternative(suggestion.key)}
            >
              <span className="tonightAltPoster">
                <Img src={posterFor(entry, posterBaseUrl)} />
              </span>
              <span className="tonightAltBody">
                <span className="tonightAltTitle">{entry.title}</span>
                <span className="tonightAltMeta">
                  {t(typeLabelKey(entry))} · {yearFor(entry, t)}
                  {runtimeMinutes != null
                    ? ` · ${
                        entry.mediaType === "tv"
                          ? t("tonight.perEpisode", { minutes: runtimeMinutes })
                          : t("tonight.minutes", { minutes: runtimeMinutes })
                      }`
                    : ""}
                </span>
                {reason && (
                  <span className="tonightAltReason">
                    {formatReason(reason, t)}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

const EmptyTonightState = ({
  state,
  t,
  onSwitchToLibrary,
  onResetFilters,
  onClearServices,
  onExploreMovies,
  onExploreShows,
}: {
  state: TonightEmptyState;
  t: Translate;
  onSwitchToLibrary: () => void;
  onResetFilters: () => void;
  onClearServices: () => void;
  onExploreMovies: () => void;
  onExploreShows: () => void;
}) => {
  if (state.kind === "filters") {
    return (
      <div className="tonightEmpty">
        <span className="tonightEmptyIcon" aria-hidden="true">
          <FaSlidersH />
        </span>
        <h3>{t("tonight.emptyFiltersTitle")}</h3>
        <p>{t("tonight.emptyFiltersBody")}</p>
        <div className="tonightEmptyActions">
          <button type="button" className="tonightPrimaryBtn" onClick={onResetFilters}>
            {t("tonight.resetFilters")}
          </button>
        </div>
      </div>
    );
  }

  if (state.kind === "services") {
    return (
      <div className="tonightEmpty">
        <span className="tonightEmptyIcon" aria-hidden="true">
          <FaSlidersH />
        </span>
        <h3>{t("tonight.emptyServicesTitle")}</h3>
        <p>{t("tonight.emptyServicesBody")}</p>
        <div className="tonightEmptyActions">
          <button type="button" className="tonightPrimaryBtn" onClick={onClearServices}>
            {t("tonight.clearServicesFilter")}
          </button>
        </div>
      </div>
    );
  }

  const isWatchlist = state.kind === "watchlist";
  const hasLibraryFallback = isWatchlist && state.hasLibraryFallback;
  return (
    <div className="tonightEmpty">
      <span className="tonightEmptyIcon" aria-hidden="true">
        <FaMagic />
      </span>
      <h3>
        {isWatchlist
          ? t("tonight.emptyWatchlistTitle")
          : t("tonight.emptyLibraryTitle")}
      </h3>
      <p>
        {isWatchlist
          ? hasLibraryFallback
            ? t("tonight.emptyWatchlistLibraryHint")
            : t("tonight.emptyWatchlistBody")
          : t("tonight.emptyLibraryBody")}
      </p>
      <div className="tonightEmptyActions">
        {hasLibraryFallback && (
          <button
            type="button"
            className="tonightPrimaryBtn"
            onClick={onSwitchToLibrary}
          >
            {t("tonight.tryLibrary")}
          </button>
        )}
        <button
          type="button"
          className={hasLibraryFallback ? "tonightSecondaryBtn" : "tonightPrimaryBtn"}
          onClick={onExploreMovies}
        >
          {t("tonight.browseMovies")}
        </button>
        <button type="button" className="tonightSecondaryBtn" onClick={onExploreShows}>
          {t("tonight.browseShows")}
        </button>
      </div>
    </div>
  );
};

export default function TonightPickerView({
  posterBaseUrl,
  libraryLoading,
  libraryError,
  onRetryLibrary,
  serviceLoading,
  serviceError,
  onRetryServices,
  activeServiceFilter,
  regionLabel,
  showServicesPicker,
  servicesPicker,
  detailsLoading,
  detailsError,
  onRetryDetails,
  source,
  onSourceChange,
  mood,
  onMoodChange,
  runtime,
  onRuntimeChange,
  useTaste,
  onUseTasteChange,
  onToggleServices,
  primary,
  alternatives,
  suggestionCount,
  emptyState,
  onPickAlternative,
  onNextPick,
  onOpenTitle,
  onSwitchToLibrary,
  onResetFilters,
  onClearServices,
  onExploreMovies,
  onExploreShows,
}: TonightPickerViewProps) {
  const { t } = useI18n();
  const detailsNeeded = mood !== "any" || runtime !== "any";
  const waitingForDetails = detailsLoading && detailsNeeded && !primary;
  const loading = libraryLoading || serviceLoading || waitingForDetails;
  const loadingMessage = libraryLoading
    ? t("tonight.loadingLibrary")
    : serviceLoading
    ? t("tonight.checkingServices")
    : t("tonight.waitingDetails");

  return (
    <section className="tonightPanel" aria-label={t("tonight.ariaLabel")}>
      <div className="tonightControls">
        <div className="tonightControlGroup">
          <span className="tonightControlLabel" id="tonight-source-label">
            {t("tonight.sourceLabel")}
          </span>
          <div
            className="tonightSegmented"
            role="group"
            aria-labelledby="tonight-source-label"
          >
            {SOURCE_OPTIONS.map((value) => (
              <button
                key={value}
                type="button"
                className={source === value ? "isActive" : ""}
                aria-pressed={source === value}
                onClick={() => onSourceChange(value)}
              >
                {t(SOURCE_LABEL_KEYS[value])}
              </button>
            ))}
          </div>
        </div>

        <label className="tonightField">
          <span className="tonightControlLabel">{t("tonight.moodLabel")}</span>
          <select
            value={mood}
            onChange={(event) =>
              onMoodChange(event.target.value as TonightMoodFilter)
            }
          >
            <option value="any">{t("tonight.moodAny")}</option>
            {TONIGHT_MOODS.map((option) => (
              <option key={option.id} value={option.id}>
                {t(MOOD_LABEL_KEYS[option.id])}
              </option>
            ))}
          </select>
        </label>

        <label className="tonightField">
          <span className="tonightControlLabel">{t("tonight.runtimeLabel")}</span>
          <select
            value={runtime}
            onChange={(event) =>
              onRuntimeChange(event.target.value as TonightRuntime)
            }
          >
            {RUNTIME_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {t(RUNTIME_LABEL_KEYS[option])}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className={`tonightServiceToggle ${activeServiceFilter ? "isActive" : ""}`}
          aria-pressed={activeServiceFilter}
          onClick={onToggleServices}
        >
          <FaSlidersH aria-hidden="true" />
          {t("tonight.onMyServices")}
        </button>

        <label className="tonightTasteToggle">
          <input
            type="checkbox"
            checked={useTaste}
            onChange={(event) => onUseTasteChange(event.target.checked)}
          />
          <span>{t("tonight.tasteToggle")}</span>
        </label>
      </div>

      <div className="tonightHints">
        <span>{t("tonight.runtimeHint")}</span>
        {activeServiceFilter && regionLabel && (
          <span>{t("tonight.servicesRegion", { region: regionLabel })}</span>
        )}
      </div>

      {showServicesPicker && servicesPicker && (
        <div className="tonightServicesPicker">{servicesPicker}</div>
      )}

      {libraryError && (
        <ErrorBanner
          message={libraryError}
          retryLabel={t("common.retry")}
          onRetry={onRetryLibrary}
        />
      )}
      {serviceError && (
        <ErrorBanner
          message={serviceError}
          retryLabel={t("common.retry")}
          onRetry={onRetryServices}
        />
      )}
      {detailsError && (
        <ErrorBanner
          message={detailsError}
          retryLabel={t("common.retry")}
          onRetry={onRetryDetails}
        />
      )}

      {loading ? (
        <LoadingState message={loadingMessage} />
      ) : primary ? (
        <div className="tonightResult">
          <div className="tonightResultHead">
            <div>
              <span className="tonightEyebrow">
                {t("tonight.primaryKicker")}
              </span>
              {suggestionCount > 1 && (
                <span className="tonightMatchCount">
                  {t("tonight.matchCount", { count: suggestionCount })}
                </span>
              )}
            </div>
            {suggestionCount > 1 && (
              <button
                type="button"
                className="tonightSwapBtn"
                onClick={onNextPick}
              >
                <FaRedo aria-hidden="true" />
                {t("tonight.pickAnother")}
              </button>
            )}
          </div>

          {detailsLoading && (
            <p className="tonightInlineStatus" role="status">
              {t("tonight.enrichLoading")}
            </p>
          )}

          <TonightHero
            suggestion={primary}
            posterBaseUrl={posterBaseUrl}
            suggestionCount={suggestionCount}
            onOpenTitle={onOpenTitle}
            onNextPick={onNextPick}
            t={t}
          />

          <TonightAlternatives
            suggestions={alternatives}
            posterBaseUrl={posterBaseUrl}
            onPickAlternative={onPickAlternative}
            t={t}
          />
        </div>
      ) : emptyState ? (
        <EmptyTonightState
          state={emptyState}
          t={t}
          onSwitchToLibrary={onSwitchToLibrary}
          onResetFilters={onResetFilters}
          onClearServices={onClearServices}
          onExploreMovies={onExploreMovies}
          onExploreShows={onExploreShows}
        />
      ) : libraryError || serviceError || detailsError ? null : (
        <LoadingState message={t("tonight.waitingDetails")} />
      )}
    </section>
  );
}
