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
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";

type ShareError = {
  title: TranslationKey;
  detail: TranslationKey;
  retry: boolean;
};

export default function SharedList() {
  const { t } = useI18n();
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
        title: "share.invalidTitle",
        detail: "share.invalidBody",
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
            title: "share.invalidTitle",
            detail: "share.invalidBody",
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
            title: "share.loadError",
            detail: "share.loadErrorBody",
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
              <p>{t(error.title)}</p>
              <span>{t(error.detail)}</span>
              <div className="emptyStateActions">
                {error.retry && (
                  <button
                    type="button"
                    className="primaryStateBtn"
                    onClick={() => setReloadKey((value) => value + 1)}
                  >
                    {t("share.tryAgain")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate("/lists?tab=discover")}
                >
                  {t("share.browseLists")}
                </button>
                <button type="button" onClick={() => navigate("/explore/movie")}>
                  {t("share.exploreTitles")}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="myListHeader">
                <div>
                  <h1>{t("share.title")}</h1>
                  <p className="account">
                    {items.length
                      ? t("share.topPicks", { count: items.length })
                      : t("share.sharedOn")}
                  </p>
                </div>
                <div className="actions">
                  {share?.ownerUid && (
                    <button
                      type="button"
                      className="visibilityBtn"
                      onClick={() => navigate(`/u/${share.ownerUid}`)}
                    >
                      <FaUser aria-hidden="true" /> {t("share.viewProfile")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="shareBtn"
                    onClick={() => navigate("/mylist")}
                  >
                    {t("share.buildOwn")}
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <div className="emptyState">
                  <p>{t("share.emptyTitle")}</p>
                  <span>{t("share.emptyBody")}</span>
                  <div className="emptyStateActions">
                    <button
                      type="button"
                      onClick={() => navigate("/explore/movie")}
                    >
                      {t("share.exploreTitles")}
                    </button>
                    <button
                      type="button"
                      className="primaryStateBtn"
                      onClick={() => navigate("/mylist")}
                    >
                      {t("share.buildOwn")}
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
                            {item.title || t("common.untitled")}
                          </span>
                          <span className="meta">
                            {item.releaseDate
                              ? item.releaseDate.slice(0, 4)
                              : t("common.tba")}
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
