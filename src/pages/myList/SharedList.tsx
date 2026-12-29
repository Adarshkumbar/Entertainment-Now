import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { FaUser } from "react-icons/fa";

import "./mylist.scss";
import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import Img from "../../components/lazyLoadImage/Img";
import Spinner from "../../components/spinner/Spinner";
import PosterFallback from "../../assets/no-poster.png";
import { getShare } from "../../services/myList";
import type { RootState } from "../../store/store";
import type { ShareItem, ShareSnapshot } from "../../types/domain";

type ShareError = {
  title: string;
  detail: string;
  retry: boolean;
};

export default function SharedList() {
  const { shareId } = useParams<{ shareId: string }>();
  const navigate = useNavigate();
  const { url } = useSelector((state: RootState) => state.home);

  const [share, setShare] = useState<ShareSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ShareError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setShare(null);

    if (!shareId) {
      setError({
        title: "This list link is invalid or was removed.",
        detail:
          "The owner may have revoked this link. Discover public lists or explore titles instead.",
        retry: false,
      });
      setLoading(false);
      return undefined;
    }

    getShare(shareId)
      .then((data) => {
        if (!active) return;
        if (!data || !Array.isArray(data.items)) {
          setShare(null);
          setError({
            title: "This list link is invalid or was removed.",
            detail:
              "The owner may have revoked this link. Discover public lists or explore titles instead.",
            retry: false,
          });
          return;
        }
        setShare(data);
      })
      .catch(() => {
        if (active) {
          setShare(null);
          setError({
            title: "Could not load this shared list.",
            detail:
              "Check your connection and try again, or browse public lists and titles.",
            retry: true,
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [shareId, reloadKey]);

  const items: ShareItem[] =
    share && Array.isArray(share.items)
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
              <p>{error.title}</p>
              <span>{error.detail}</span>
              <div className="emptyStateActions">
                {error.retry && (
                  <button
                    type="button"
                    className="primaryStateBtn"
                    onClick={() => setReloadKey((value) => value + 1)}
                  >
                    Try again
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate("/lists?tab=discover")}
                >
                  Browse lists
                </button>
                <button type="button" onClick={() => navigate("/explore/movie")}>
                  Explore titles
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="myListHeader">
                <div>
                  <h1>Shared Watchlist</h1>
                  <p className="account">
                    {items.length
                      ? `Top ${items.length} picks shared on Entertainment Now`
                      : "Shared on Entertainment Now"}
                  </p>
                </div>
                <div className="actions">
                  {share?.ownerUid && (
                    <button
                      type="button"
                      className="visibilityBtn"
                      onClick={() => navigate(`/u/${share.ownerUid}`)}
                    >
                      <FaUser aria-hidden="true" /> View sharer&apos;s profile
                    </button>
                  )}
                  <button
                    type="button"
                    className="shareBtn"
                    onClick={() => navigate("/mylist")}
                  >
                    Build your own
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <div className="emptyState">
                  <p>This shared watchlist is empty.</p>
                  <span>
                    No titles have been added to this share yet. Explore movies
                    and shows or build your own watchlist.
                  </span>
                  <div className="emptyStateActions">
                    <button
                      type="button"
                      onClick={() => navigate("/explore/movie")}
                    >
                      Explore titles
                    </button>
                    <button
                      type="button"
                      className="primaryStateBtn"
                      onClick={() => navigate("/mylist")}
                    >
                      Build your own
                    </button>
                  </div>
                </div>
              ) : (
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
                        role="link"
                        tabIndex={0}
                        onClick={() =>
                          navigate(`/${item.mediaType}/${item.tmdbId}`)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            navigate(`/${item.mediaType}/${item.tmdbId}`);
                          }
                        }}
                      >
                        <div className="posterBlock">
                          <Img src={poster} />
                        </div>
                        <div className="textBlock">
                          <span className="title">
                            {item.title || "Untitled"}
                          </span>
                          <span className="meta">
                            {item.releaseDate
                              ? item.releaseDate.slice(0, 4)
                              : "TBA"}
                            {item.voteAverage != null
                              ? ` - ${Number(item.voteAverage).toFixed(1)}/10`
                              : ""}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </ContentWrapper>
      </div>
      <Footer />
    </>
  );
}
