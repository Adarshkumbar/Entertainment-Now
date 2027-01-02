import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";

import { useAuth } from "../../context/AuthContext";
import { useWatchRegion } from "../../context/WatchRegionContext";
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";
import { subscribeLibrary } from "../../services/library";
import {
  fetchTitleDetailsMap,
  readCachedTitleDetails,
} from "../../services/stats";
import type { TitleDetails } from "../../services/stats";
import {
  buildTonightSuggestions,
  selectTonightCandidates,
  selectTonightSeeds,
  tonightEnrichmentItems,
} from "../../services/tonight";
import type {
  TonightMoodFilter,
  TonightRuntime,
  TonightSource,
  TonightSuggestion,
} from "../../services/tonight";
import {
  filterTitlesByMyServices,
  regionName,
} from "../../services/watchProviders";
import type { RootState } from "../../store/store";
import type { LibraryEntry } from "../../types/domain";
import MyServicesPicker from "../watchProviders/MyServicesPicker";
import TonightPickerView from "./TonightPickerView";
import type { TonightEmptyState } from "./TonightPickerView";

export default function TonightPicker() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { url } = useSelector((state: RootState) => state.home);
  const { region, myProviders } = useWatchRegion();

  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [libraryErrorKey, setLibraryErrorKey] =
    useState<TranslationKey | null>(null);
  const [libraryRetry, setLibraryRetry] = useState(0);

  const [source, setSource] = useState<TonightSource>("watchlist");
  const [mood, setMood] = useState<TonightMoodFilter>("any");
  const [runtime, setRuntime] = useState<TonightRuntime>("any");
  const [useTaste, setUseTaste] = useState(true);
  const [onlyMyServices, setOnlyMyServices] = useState(false);
  const [showServices, setShowServices] = useState(false);

  const [serviceMatched, setServiceMatched] = useState<LibraryEntry[] | null>(
    null
  );
  const [serviceLoading, setServiceLoading] = useState(false);
  const [serviceErrorKey, setServiceErrorKey] =
    useState<TranslationKey | null>(null);
  const [serviceRetry, setServiceRetry] = useState(0);

  const [details, setDetails] = useState<Map<string, TitleDetails>>(() =>
    readCachedTitleDetails(locale)
  );
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsErrorKey, setDetailsErrorKey] =
    useState<TranslationKey | null>(null);
  const [detailsRetry, setDetailsRetry] = useState(0);

  const [primaryIndex, setPrimaryIndex] = useState(0);

  useEffect(() => {
    if (!user) {
      setLibrary([]);
      setLibraryLoading(false);
      return undefined;
    }
    let active = true;
    setLibraryLoading(true);
    setLibraryErrorKey(null);
    const unsubscribe = subscribeLibrary(
      user.uid,
      (data) => {
        if (!active) return;
        setLibrary(data);
        setLibraryLoading(false);
      },
      () => {
        if (!active) return;
        setLibraryErrorKey("tonight.loadError");
        setLibraryLoading(false);
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, libraryRetry]);

  const watchlistCandidates = useMemo(
    () => selectTonightCandidates(library, "watchlist"),
    [library]
  );
  const libraryCandidates = useMemo(
    () => selectTonightCandidates(library, "library"),
    [library]
  );
  const baseCandidates =
    source === "watchlist" ? watchlistCandidates : libraryCandidates;
  const seeds = useMemo(() => selectTonightSeeds(library), [library]);
  const activeServiceFilter = onlyMyServices && myProviders.length > 0;

  useEffect(() => {
    if (!onlyMyServices || myProviders.length > 0) return;
    setOnlyMyServices(false);
  }, [myProviders.length, onlyMyServices]);

  useEffect(() => {
    if (showServices && myProviders.length > 0) {
      setOnlyMyServices(true);
    }
  }, [showServices, myProviders.length]);

  useEffect(() => {
    if (!activeServiceFilter) {
      setServiceMatched(null);
      setServiceLoading(false);
      setServiceErrorKey(null);
      return undefined;
    }
    let active = true;
    setServiceLoading(true);
    setServiceErrorKey(null);
    setServiceMatched(null);
    filterTitlesByMyServices(baseCandidates, region, myProviders)
      .then((matched) => {
        if (!active) return;
        setServiceMatched(matched);
        setServiceLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setServiceErrorKey("myList.streamingError");
        setServiceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeServiceFilter, baseCandidates, region, myProviders, serviceRetry]);

  const activeCandidates = useMemo(
    () => (activeServiceFilter ? serviceMatched || [] : baseCandidates),
    [activeServiceFilter, serviceMatched, baseCandidates]
  );

  useEffect(() => {
    setDetails(readCachedTitleDetails(locale));
  }, [locale]);

  const enrichmentItems = useMemo(
    () => tonightEnrichmentItems(activeCandidates, useTaste ? seeds : []),
    [activeCandidates, seeds, useTaste]
  );

  useEffect(() => {
    if (!enrichmentItems.length) {
      setDetailsLoading(false);
      setDetailsErrorKey(null);
      return undefined;
    }
    let active = true;
    setDetailsLoading(true);
    setDetailsErrorKey(null);
    setDetails(readCachedTitleDetails(locale));
    fetchTitleDetailsMap(enrichmentItems, {
      onProgress: (next) => {
        if (active) setDetails(next);
      },
    })
      .then((map) => {
        if (!active) return;
        setDetails(map);
        setDetailsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setDetailsErrorKey("tonight.enrichError");
        setDetailsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [enrichmentItems, locale, detailsRetry]);

  const suggestions = useMemo(
    () =>
      buildTonightSuggestions({
        candidates: activeCandidates,
        details,
        seeds,
        filters: { mood, runtime, useTaste },
      }),
    [activeCandidates, details, seeds, mood, runtime, useTaste]
  );

  useEffect(() => {
    setPrimaryIndex(0);
  }, [activeCandidates, source, mood, runtime, useTaste]);

  const suggestionCount = suggestions.length;
  const safeIndex = suggestionCount
    ? ((primaryIndex % suggestionCount) + suggestionCount) % suggestionCount
    : 0;
  const primary = suggestions[safeIndex] || null;
  const alternatives = useMemo<TonightSuggestion[]>(() => {
    if (suggestionCount <= 1) return [];
    const list: TonightSuggestion[] = [];
    for (
      let offset = 1;
      offset < suggestionCount && list.length < 4;
      offset += 1
    ) {
      list.push(suggestions[(safeIndex + offset) % suggestionCount]);
    }
    return list;
  }, [suggestions, safeIndex, suggestionCount]);

  const filtersActive = mood !== "any" || runtime !== "any";
  let emptyState: TonightEmptyState | null = null;
  if (
    !libraryLoading &&
    !libraryErrorKey &&
    !serviceLoading &&
    !serviceErrorKey
  ) {
    if (!baseCandidates.length) {
      emptyState =
        source === "watchlist"
          ? {
              kind: "watchlist",
              hasLibraryFallback: libraryCandidates.length > 0,
            }
          : { kind: "library" };
    } else if (activeServiceFilter && activeCandidates.length === 0) {
      emptyState = { kind: "services" };
    } else if (
      !suggestions.length &&
      !(detailsLoading && filtersActive) &&
      !detailsErrorKey
    ) {
      emptyState = filtersActive ? { kind: "filters" } : null;
    }
  }

  const toggleMyServices = () => {
    if (!activeServiceFilter) {
      if (!myProviders.length) {
        setShowServices(true);
        return;
      }
      setOnlyMyServices(true);
      return;
    }
    setOnlyMyServices(false);
  };

  const handleNextPick = () => {
    if (suggestionCount <= 1) return;
    setPrimaryIndex((safeIndex + 1) % suggestionCount);
  };

  const handlePickAlternative = (key: string) => {
    const index = suggestions.findIndex((suggestion) => suggestion.key === key);
    if (index >= 0) setPrimaryIndex(index);
  };

  const handleOpenTitle = (entry: LibraryEntry) => {
    navigate(`/${entry.mediaType}/${entry.tmdbId}`);
  };

  if (!user) return null;

  return (
    <TonightPickerView
      posterBaseUrl={url?.poster}
      libraryLoading={libraryLoading}
      libraryError={libraryErrorKey ? t(libraryErrorKey) : ""}
      onRetryLibrary={() => setLibraryRetry((value) => value + 1)}
      serviceLoading={serviceLoading}
      serviceError={serviceErrorKey ? t(serviceErrorKey) : ""}
      onRetryServices={() => setServiceRetry((value) => value + 1)}
      activeServiceFilter={activeServiceFilter}
      regionLabel={regionName(region)}
      showServicesPicker={showServices}
      servicesPicker={
        showServices ? (
          <MyServicesPicker onDone={() => setShowServices(false)} />
        ) : undefined
      }
      detailsLoading={detailsLoading}
      detailsError={detailsErrorKey ? t(detailsErrorKey) : ""}
      onRetryDetails={() => setDetailsRetry((value) => value + 1)}
      source={source}
      onSourceChange={setSource}
      mood={mood}
      onMoodChange={setMood}
      runtime={runtime}
      onRuntimeChange={setRuntime}
      useTaste={useTaste}
      onUseTasteChange={setUseTaste}
      onToggleServices={toggleMyServices}
      primary={primary}
      alternatives={alternatives}
      suggestionCount={suggestionCount}
      emptyState={emptyState}
      onPickAlternative={handlePickAlternative}
      onNextPick={handleNextPick}
      onOpenTitle={handleOpenTitle}
      onSwitchToLibrary={() => setSource("library")}
      onResetFilters={() => {
        setMood("any");
        setRuntime("any");
        setUseTaste(true);
        setOnlyMyServices(false);
        setShowServices(false);
      }}
      onClearServices={() => {
        setOnlyMyServices(false);
        setShowServices(false);
      }}
      onExploreMovies={() => navigate("/explore/movie")}
      onExploreShows={() => navigate("/explore/tv")}
    />
  );
}
