import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";

import "./mylist.scss";
import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import Img from "../../components/lazyLoadImage/Img";
import Spinner from "../../components/spinner/Spinner";
import PosterFallback from "../../assets/no-poster.png";
import { getShare } from "../../services/myList";

export default function SharedList() {
  const { shareId } = useParams();
  const navigate = useNavigate();
  const { url } = useSelector((state) => state.home);

  const [share, setShare] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);

    getShare(shareId)
      .then((data) => {
        if (!active) return;
        setShare(data);
        if (!data || !Array.isArray(data.items)) {
          setError("This list link is invalid or was removed.");
        }
      })
      .catch(() => {
        if (active) setError("Could not load this shared list.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [shareId]);

  const items = Array.isArray(share?.items)
    ? [...share.items].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    : [];

  return (
    <>
      <Header />
      <div className="myListPage sharedListPage">
        <ContentWrapper>
          {loading ? (
            <Spinner />
          ) : error ? (
            <div className="emptyState">
              <p>{error}</p>
              <button type="button" onClick={() => navigate("/explore/movie")}>
                Explore titles
              </button>
            </div>
          ) : (
            <>
              <div className="myListHeader">
                <div>
                  <h1>Shared Watchlist</h1>
                  <p className="account">
                    Top {items.length} picks shared on Entertainment Now
                  </p>
                </div>
                <button
                  type="button"
                  className="shareBtn"
                  onClick={() => navigate("/mylist")}
                >
                  Build your own
                </button>
              </div>

              <div className="mylistGrid">
                {items.map((item, index) => {
                  const poster =
                    item.posterPath && url?.poster
                      ? url.poster + item.posterPath
                      : PosterFallback;
                  return (
                    <div
                      key={`${item.mediaType}_${item.tmdbId}_${index}`}
                      className="mylistCard"
                      onClick={() =>
                        navigate(`/${item.mediaType}/${item.tmdbId}`)
                      }
                    >
                      <div className="posterBlock">
                        <Img src={poster} />
                      </div>
                      <div className="textBlock">
                        <span className="title">{item.title}</span>
                        <span className="meta">
                          {item.releaseDate
                            ? item.releaseDate.slice(0, 4)
                            : "TBA"}
                          {item.voteAverage != null
                            ? ` • ⭐ ${Number(item.voteAverage).toFixed(1)}`
                            : ""}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </ContentWrapper>
      </div>
      <Footer />
    </>
  );
}
