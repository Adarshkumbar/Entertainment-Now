import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaComments } from "react-icons/fa";

import "./reviews.scss";
import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import ReviewCard from "../../components/reviews/ReviewCard";
import Spinner from "../../components/spinner/Spinner";
import { useAuth } from "../../context/AuthContext";
import {
  subscribePopularReviews,
  subscribeRecentReviews,
} from "../../services/reviews";
import type { Review } from "../../types/domain";
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";

type ReviewTab = "recent" | "popular";

const TABS: { key: ReviewTab; labelKey: TranslationKey }[] = [
  { key: "recent", labelKey: "reviews.tabRecent" },
  { key: "popular", labelKey: "reviews.tabPopular" },
];

export default function Reviews() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [tab, setTab] = useState<ReviewTab>("recent");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<TranslationKey | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setReviews([]);

    const subscribe =
      tab === "popular" ? subscribePopularReviews : subscribeRecentReviews;

    return subscribe(
      (data) => {
        setReviews(data);
        setLoading(false);
      },
      () => {
        setError(
          tab === "popular"
            ? "reviews.popularLoadError"
            : "reviews.feedLoadError"
        );
        setLoading(false);
      }
    );
  }, [tab]);

  return (
    <>
      <Header />
      <main className="reviewsPage">
        <ContentWrapper>
          <div className="reviewsHero">
            <span className="eyebrow">
              <FaComments aria-hidden="true" /> {t("reviews.feedCommunity")}
            </span>
            <h1>{t("reviews.feedTitle")}</h1>
            <p>{t("reviews.feedSubtitle")}</p>
          </div>

          <div className="reviewsToolbar">
            <div
              className="reviewsTabs"
              role="tablist"
              aria-label={t("reviews.feedAria")}
            >
              {TABS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.key}
                  className={`reviewsTab ${
                    tab === item.key ? "isActive" : ""
                  }`}
                  onClick={() => setTab(item.key)}
                >
                  {t(item.labelKey)}
                </button>
              ))}
            </div>
            {!user && (
              <Link
                className="reviewsSignIn"
                to="/login"
                state={{ from: "/reviews" }}
              >
                {t("reviews.signInToVote")}
              </Link>
            )}
          </div>

          {error && (
            <p className="reviewsError" role="alert">
              {t(error)}
            </p>
          )}

          {loading ? (
            <div className="reviewsLoading">
              <Spinner />
            </div>
          ) : reviews.length ? (
            <div className="reviewList reviewsList">
              {reviews.map((review) => (
                <ReviewCard key={review.id} review={review} showMedia />
              ))}
            </div>
          ) : error ? null : (
            <div className="reviewsEmpty">
              <h2>
                {tab === "popular"
                  ? t("reviews.nothingPopular")
                  : t("reviews.noReviewsYet")}
              </h2>
              <p>
                {tab === "popular"
                  ? t("reviews.nothingPopularBody")
                  : t("reviews.noReviewsBody")}
              </p>
              <Link className="reviewsEmptyAction" to="/explore/movie">
                {t("reviews.browseMovies")}
              </Link>
            </div>
          )}
        </ContentWrapper>
      </main>
      <Footer />
    </>
  );
}
