import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import InfiniteScroll from "react-infinite-scroll-component";

import { fetchDataFromApi } from "../../utils/api";

import noResults from "../../assets/no-results.png";
import "./style.scss";

import Spinner from "../../components/spinner/Spinner";
import MovieCard from "../../components/movieCard/MovieCard";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import type { TmdbMedia } from "../../types/tmdb";
import { useI18n } from "../../i18n";

type SearchResultsResponse = {
  results?: TmdbMedia[] | null;
  total_pages?: number | null;
  total_results?: number | null;
};

function SearchResult() {
  const { t, tp, locale } = useI18n();
  const [data, setData] = useState<SearchResultsResponse | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);
  const { query } = useParams();

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    let active = true;
    setData(null);
    setPageNum(1);
    setLoading(true);
    setError("");

    fetchDataFromApi<SearchResultsResponse>(
      `/search/multi?query=${encodeURIComponent(query ?? "")}&page=1`
    )
      .then((res) => {
        if (!active) return;
        setData(res);
        setPageNum(2);
      })
      .catch(() => {
        if (active) setError(t("search.loadError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (requestId === requestIdRef.current) requestIdRef.current += 1;
    };
  }, [query, t, locale]);

  const fetchNextPageData = () => {
    const requestId = requestIdRef.current;
    if (pageNum > 500) return;
    fetchDataFromApi<SearchResultsResponse>(
      `/search/multi?query=${encodeURIComponent(query ?? "")}&page=${pageNum}`
    )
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
          setError(t("search.moreError"));
        }
      });
  };

  return (
    <>
      <Header />
      <div className="searchResultsPage">
        {loading && <Spinner initial={true} />}
        {!loading && (
          <ContentWrapper>
            {error ? (
              <span className="resultNotFound">{error}</span>
            ) : (data?.results?.length ?? 0) > 0 ? (
              <>
                <div className="pageTitle">
                  {tp("plural.searchResult", data?.total_results ?? 0, {
                    query: query ?? "",
                  })}
                </div>

                <InfiniteScroll
                  className="content"
                  dataLength={data?.results?.length || 0}
                  next={fetchNextPageData}
                  hasMore={
                    pageNum <= Math.min(data?.total_pages ?? 0, 500)
                  }
                  loader={<Spinner />}
                >
                  {data?.results?.map((item, index) => {
                    if (item.media_type === "person") return null;
                    return (
                      <MovieCard key={index} data={item} fromSearch={true} />
                    );
                  })}
                </InfiniteScroll>
              </>
            ) : (
              <div className="resultNotFound">
                <img src={noResults} alt="" />
                <span>{t("search.noResults", { query: query ?? "" })}</span>
              </div>
            )}
          </ContentWrapper>
        )}
      </div>
      <Footer />
    </>
  );
}

export default SearchResult;
