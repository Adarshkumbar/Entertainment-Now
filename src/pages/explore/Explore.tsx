import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import InfiniteScroll from "react-infinite-scroll-component";
import Select from "react-select";
import type { ActionMeta, MultiValue, SingleValue } from "react-select";

import "./style.scss";

import useFetch from "../../hooks/useFetch";
import { fetchDataFromApi } from "../../utils/api";
import type { ApiParams } from "../../utils/api";
import type { TmdbGenre, TmdbMedia } from "../../types/tmdb";
import { useWatchRegion } from "../../context/WatchRegionContext";
import { getTmdbLanguage, useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";

import MovieCard from "../../components/movieCard/MovieCard";
import MyServicesPicker from "../../components/watchProviders/MyServicesPicker";
import Spinner from "../../components/spinner/Spinner";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import Header from "../../components/header/Header";

type SortOption = {
  value: string;
  labelKey: TranslationKey;
};

type SortOptionLabel = {
  value: string;
  label: string;
};

type ExploreResponse = {
  results?: TmdbMedia[] | null;
  total_pages?: number | null;
};

type GenreListResponse = {
  genres?: TmdbGenre[] | null;
};

type ExploreFilters = {
  sort_by?: string;
  with_genres?: string;
};

const sortbyData: SortOption[] = [
  { value: "popularity.desc", labelKey: "explore.sortPopularity" },
  { value: "vote_average.desc", labelKey: "explore.sortRating" },
  {
    value: "primary_release_date.desc",
    labelKey: "explore.sortReleaseDesc",
  },
  { value: "primary_release_date.asc", labelKey: "explore.sortReleaseAsc" },
  { value: "original_title.asc", labelKey: "explore.sortTitleAZ" },
];

const Explore = () => {
  const { t, locale } = useI18n();
  const [data, setData] = useState<ExploreResponse | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [genre, setGenre] = useState<MultiValue<TmdbGenre> | null>(null);
  const [sortbyValue, setSortbyValue] = useState<string | null>(null);
  const sortOptions: SortOptionLabel[] = sortbyData.map(
    ({ value, labelKey }) => ({ value, label: t(labelKey) })
  );
  const sortby =
    sortOptions.find((option) => option.value === sortbyValue) ?? null;
  const [onlyMyServices, setOnlyMyServices] = useState(false);
  const [showServices, setShowServices] = useState(false);
  const { mediaType } = useParams();
  const { region, myProviders } = useWatchRegion();

  const providerParam =
    onlyMyServices && myProviders.length ? myProviders.join("|") : "";
  const watchRegionParam = providerParam ? region : "";
  const serviceParams = useMemo<ApiParams>(
    () =>
      providerParam
        ? { with_watch_providers: providerParam, watch_region: watchRegionParam }
        : {},
    [providerParam, watchRegionParam]
  );

  const filtersRef = useRef<ExploreFilters>({});
  const requestIdRef = useRef(0);
  const { data: genresData } = useFetch<GenreListResponse>(
    `/genre/${mediaType}/list`
  );

  useEffect(() => {
    if (!genresData?.genres) return;
    setGenre((prev) =>
      prev
        ? prev.map(
            (item) =>
              genresData.genres?.find(
                (genreItem) => genreItem.id === item.id
              ) ?? item
          )
        : prev
    );
  }, [genresData]);

  const fetchInitialData = useCallback(() => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    fetchDataFromApi<ExploreResponse>(`/discover/${mediaType}`, {
      ...filtersRef.current,
      ...serviceParams,
      language: getTmdbLanguage(locale),
    })
      .then((res) => {
        if (requestId !== requestIdRef.current) return;
        setData(res);
        setPageNum(2);
      })
      .catch(() => {
        if (requestId === requestIdRef.current) {
          setError(t("explore.loadError"));
        }
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });
  }, [locale, mediaType, serviceParams, t]);

  const fetchNextPageData = () => {
    const requestId = requestIdRef.current;
    if (pageNum > 500) return;
    fetchDataFromApi<ExploreResponse>(`/discover/${mediaType}`, {
      ...filtersRef.current,
      ...serviceParams,
      language: getTmdbLanguage(locale),
      page: pageNum,
    })
      .then((res) => {
        if (requestId !== requestIdRef.current) return;
        setData((prev) =>
          prev
            ? {
                ...prev,
                results: [...(prev.results || []), ...(res.results || [])],
              }
            : res
        );
        setPageNum((prev) => prev + 1);
      })
      .catch(() => {
        if (requestId === requestIdRef.current) {
          setError(t("explore.moreError"));
        }
      });
  };

  useEffect(() => {
    filtersRef.current = {};
    setSortbyValue(null);
    setGenre(null);
  }, [mediaType]);

  useEffect(() => {
    setData(null);
    setPageNum(1);
    fetchInitialData();
  }, [fetchInitialData]);

  useEffect(() => {
    if (showServices && myProviders.length) {
      setOnlyMyServices(true);
      setShowServices(false);
    }
  }, [showServices, myProviders]);

  const toggleMyServices = () => {
    if (!onlyMyServices && !myProviders.length) {
      setShowServices(true);
      return;
    }
    setOnlyMyServices((prev) => !prev);
  };

  const handleSortChange = (
    selectedItem: SingleValue<SortOptionLabel>,
    action: ActionMeta<SortOptionLabel>
  ) => {
    setSortbyValue(selectedItem?.value ?? null);
    if (action.action !== "clear" && selectedItem) {
      filtersRef.current.sort_by = selectedItem.value;
    } else {
      delete filtersRef.current.sort_by;
    }
    fetchInitialData();
  };

  const handleGenreChange = (
    selectedItems: MultiValue<TmdbGenre>,
    action: ActionMeta<TmdbGenre>
  ) => {
    setGenre(selectedItems);
    if (action.action !== "clear") {
      const genreId = selectedItems.map((item) => item.id).join(",");
      filtersRef.current.with_genres = genreId;
    } else {
      delete filtersRef.current.with_genres;
    }
    fetchInitialData();
  };

  return (
    <>
      <Header />
      <div className="explorePage">
        <ContentWrapper>
          <div className="pageHeader">
            <div className="pageTitle">
              {mediaType === "tv"
                ? t("explore.exploreShows")
                : t("explore.exploreMovies")}
            </div>
            <div className="filters">
              <Select
                isMulti
                name="genres"
                value={genre}
                closeMenuOnSelect={false}
                options={genresData?.genres ?? undefined}
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => String(option.id)}
                onChange={handleGenreChange}
                placeholder={t("explore.selectGenres")}
                className="react-select-container genresDD"
                classNamePrefix="react-select"
              />
              <Select
                name="sortby"
                value={sortby}
                options={sortOptions}
                onChange={handleSortChange}
                isClearable={true}
                placeholder={t("explore.sortBy")}
                className="react-select-container sortbyDD"
                classNamePrefix="react-select"
              />
              <button
                type="button"
                className={`servicesFilterBtn ${onlyMyServices ? "isActive" : ""}`}
                aria-pressed={onlyMyServices}
                onClick={toggleMyServices}
              >
                {t("explore.onMyServices")}
              </button>
            </div>
          </div>
          {showServices && (
            <MyServicesPicker onDone={() => setShowServices(false)} />
          )}
          {loading && <Spinner initial={true} />}
          {!loading && (
            <>
              {error ? (
                <span className="resultNotFound">{error}</span>
              ) : (data?.results?.length ?? 0) > 0 ? (
                <InfiniteScroll
                  className="content"
                  dataLength={data?.results?.length || 0}
                  next={fetchNextPageData}
                  hasMore={pageNum <= Math.min(data?.total_pages || 0, 500)}
                  loader={<Spinner />}
                >
                  {data?.results?.map((item, index) => {
                    if (item.media_type === "person") return null;
                    return (
                      <MovieCard
                        key={index}
                        data={item}
                        mediaType={mediaType}
                      />
                    );
                  })}
                </InfiniteScroll>
              ) : (
                <span className="resultNotFound">
                  {t("explore.noResults")}
                </span>
              )}
            </>
          )}
        </ContentWrapper>
      </div>
    </>
  );
};

export default Explore;
