import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import InfiniteScroll from "react-infinite-scroll-component";
import Select from "react-select";

import "./style.scss";

import useFetch from "../../hooks/useFetch";
import { fetchDataFromApi } from "../../utils/api";
import { useWatchRegion } from "../../context/WatchRegionContext";

import MovieCard from "../../components/movieCard/MovieCard";
import MyServicesPicker from "../../components/watchProviders/MyServicesPicker";
import Spinner from "../../components/spinner/Spinner";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import Header from "../../components/header/Header";

const sortbyData = [
  { value: "popularity.desc", label: "Popularity" },
  { value: "vote_average.desc", label: "Rating" },
  {
    value: "primary_release_date.desc",
    label: "Release Date Descending",
  },
  { value: "primary_release_date.asc", label: "Release Date Ascending" },
  { value: "original_title.asc", label: "Title (A-Z)" },
];

const Explore = () => {
  const [data, setData] = useState(null);
  const [pageNum, setPageNum] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [genre, setGenre] = useState(null);
  const [sortby, setSortby] = useState(null);
  const [onlyMyServices, setOnlyMyServices] = useState(false);
  const [showServices, setShowServices] = useState(false);
  const { mediaType } = useParams();
  const { region, myProviders } = useWatchRegion();

  const providerParam =
    onlyMyServices && myProviders.length ? myProviders.join("|") : "";
  const watchRegionParam = providerParam ? region : "";
  const serviceParams = useMemo(
    () =>
      providerParam
        ? { with_watch_providers: providerParam, watch_region: watchRegionParam }
        : {},
    [providerParam, watchRegionParam]
  );

  const filtersRef = useRef({});
  const requestIdRef = useRef(0);
  const { data: genresData } = useFetch(`/genre/${mediaType}/list`);

  const fetchInitialData = useCallback(() => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    fetchDataFromApi(`/discover/${mediaType}`, {
      ...filtersRef.current,
      ...serviceParams,
    })
      .then((res) => {
        if (requestId !== requestIdRef.current) return;
        setData(res);
        setPageNum(2);
      })
      .catch(() => {
        if (requestId === requestIdRef.current) {
          setError("Could not load results. Please retry.");
        }
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });
  }, [mediaType, serviceParams]);

  const fetchNextPageData = () => {
    const requestId = requestIdRef.current;
    if (pageNum > 500) return;
    fetchDataFromApi(`/discover/${mediaType}`, {
      ...filtersRef.current,
      ...serviceParams,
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
          setError("Could not load more results.");
        }
      });
  };

  useEffect(() => {
    filtersRef.current = {};
    setSortby(null);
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

  const onChange = (selectedItems, action) => {
    if (action.name === "sortby") {
      setSortby(selectedItems);
      if (action.action !== "clear") {
        filtersRef.current.sort_by = selectedItems.value;
      } else {
        delete filtersRef.current.sort_by;
      }
    }

    if (action.name === "genres") {
      setGenre(selectedItems);
      if (action.action !== "clear") {
        const genreId = selectedItems
          .map((item) => item.id)
          .join(",");
        filtersRef.current.with_genres = genreId;
      } else {
        delete filtersRef.current.with_genres;
      }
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
              {mediaType === "tv" ? "Explore TV Shows" : "Explore Movies"}
            </div>
            <div className="filters">
              <Select
                isMulti
                name="genres"
                value={genre}
                closeMenuOnSelect={false}
                options={genresData?.genres}
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.id}
                onChange={onChange}
                placeholder="Select genres"
                className="react-select-container genresDD"
                classNamePrefix="react-select"
              />
              <Select
                name="sortby"
                value={sortby}
                options={sortbyData}
                onChange={onChange}
                isClearable={true}
                placeholder="Sort by"
                className="react-select-container sortbyDD"
                classNamePrefix="react-select"
              />
              <button
                type="button"
                className={`servicesFilterBtn ${onlyMyServices ? "isActive" : ""}`}
                aria-pressed={onlyMyServices}
                onClick={toggleMyServices}
              >
                On my services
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
              ) : data?.results?.length > 0 ? (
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
                  Sorry, results not found!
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
