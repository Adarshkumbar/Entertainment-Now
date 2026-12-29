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

type ReviewTab = "recent" | "popular";

const TABS: { key: ReviewTab; label: string }[] = [
  { key: "recent", label: "Recent" },
  { key: "popular", label: "Popular" },
];

export default function Reviews() {
  const { user } = useAuth();
  const [tab, setTab] = useState<ReviewTab>("recent");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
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
            ? "Could not load popular reviews. Try the Recent tab."
            : "Could not load reviews right now."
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
              <FaComments aria-hidden="true" /> Community
            </span>
            <h1>What everyone is watching</h1>
            <p>
              Fresh diary entries, ratings, and reviews from the Entertainment
              Now community.
            </p>
          </div>

          <div className="reviewsToolbar">
            <div
              className="reviewsTabs"
              role="tablist"
              aria-label="Review feed"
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
                  {item.label}
                </button>
              ))}
            </div>
            {!user && (
              <Link
                className="reviewsSignIn"
                to="/login"
                state={{ from: "/reviews" }}
              >
                Sign in to vote and comment
              </Link>
            )}
          </div>

          {error && (
            <p className="reviewsError" role="alert">
              {error}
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
                  ? "Nothing popular yet"
                  : "No reviews yet"}
              </h2>
              <p>
                {tab === "popular"
                  ? "Votes will push the best reviews to the top. Be the first to upvote one."
                  : "Log a watch on any movie or show to start the conversation."}
              </p>
              <Link className="reviewsEmptyAction" to="/explore/movie">
                Browse movies
              </Link>
            </div>
          )}
        </ContentWrapper>
      </main>
      <Footer />
    </>
  );
}
