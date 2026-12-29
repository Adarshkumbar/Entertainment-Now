import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaPen } from "react-icons/fa";

import type { MediaInput, Review } from "../../types/domain";
import { useAuth } from "../../context/AuthContext";
import { subscribeMediaReviews } from "../../services/reviews";
import ReviewCard from "./ReviewCard";
import WatchLogModal from "../watchLog/WatchLogModal";
import "./style.scss";

type TitleReviewsProps = {
  mediaKey?: string | null;
  media?: MediaInput | null;
};

const toMedia = (media?: MediaInput | null): MediaInput => ({
  id: media?.id ?? media?.tmdbId,
  mediaType: media?.mediaType || media?.media_type,
  title: media?.title || media?.name,
  poster_path: media?.poster_path ?? media?.posterPath,
  vote_average: media?.vote_average ?? media?.voteAverage,
  release_date: media?.release_date ?? media?.releaseDate,
  first_air_date: media?.first_air_date,
});

export default function TitleReviews({ mediaKey, media }: TitleReviewsProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showLog, setShowLog] = useState(false);

  useEffect(() => {
    if (!mediaKey) return undefined;
    setLoading(true);
    return subscribeMediaReviews(
      mediaKey,
      (data) => {
        setReviews(data);
        setLoading(false);
      },
      () => {
        setError("Could not load reviews.");
        setLoading(false);
      }
    );
  }, [mediaKey]);

  return (
    <section className="communitySection titleReviews">
      <div className="sectionHead">
        <h2>
          Reviews &amp; ratings
          {reviews.length > 0 && <span className="count">({reviews.length})</span>}
        </h2>
        {user ? (
          <button
            type="button"
            className="communityAction"
            onClick={() => setShowLog(true)}
          >
            <FaPen aria-hidden="true" /> Log a watch / review
          </button>
        ) : (
          <button
            type="button"
            className="communityAction"
            onClick={() =>
              navigate("/login", {
                state: { from: `${location.pathname}${location.search}` },
              })
            }
          >
            Sign in to review
          </button>
        )}
      </div>

      {error && (
        <p className="sectionError" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="sectionEmpty">Loading reviews…</p>
      ) : reviews.length ? (
        <div className="reviewList">
          {reviews.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      ) : (
        <p className="sectionEmpty">
          No reviews yet. Log a watch to be the first to rate or review this
          title.
        </p>
      )}

      <WatchLogModal
        show={showLog}
        onClose={() => setShowLog(false)}
        media={toMedia(media)}
        initialRating={null}
        onSaved={() => undefined}
      />
    </section>
  );
}
