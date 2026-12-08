import { useEffect, useState } from "react";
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

function SearchResult() {
  const [data, setData] = useState(null);
  const [pageNum, setPageNum] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { query } = useParams();

  useEffect(() => {
    let active = true;
    setData(null);
    setPageNum(1);
    setLoading(true);
    setError("");

    fetchDataFromApi(
      `/search/multi?query=${encodeURIComponent(query)}&page=1`
    )
      .then((res) => {
        if (!active) return;
        setData(res);
        setPageNum(2);
      })
      .catch(() => {
        if (active) setError("Could not load search results. Please retry.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query]);

  const fetchNextPageData = () => {
    fetchDataFromApi(
      `/search/multi?query=${encodeURIComponent(query)}&page=${pageNum}`
    )
      .then((res) => {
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
      .catch(() => setError("Could not load more results."));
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
            ) : data?.results?.length > 0 ? (
              <>
                <div className="pageTitle">
                  {`Search ${
                    data?.total_results > 1 ? "results" : "result"
                  } of '${query}'`}
                </div>

                <InfiniteScroll
                  className="content"
                  dataLength={data?.results?.length || 0}
                  next={fetchNextPageData}
                  hasMore={pageNum <= data?.total_pages}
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
                <span>No results found for '{query}'.</span>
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
