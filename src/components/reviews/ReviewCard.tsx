import { useState } from "react";
import dayjs from "dayjs";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { FaRegComment, FaTrashAlt } from "react-icons/fa";

import type { RootState } from "../../store/store";
import type { Review } from "../../types/domain";
import { useAuth } from "../../context/AuthContext";
import { deleteWatchEntry } from "../../services/reviews";
import { getErrorMessage } from "../../utils/errors";
import Img from "../lazyLoadImage/Img";
import PosterFallback from "../../assets/no-poster.png";
import RatingStars from "../rating/RatingStars";
import CommentThread from "../comments/CommentThread";
import VotePill from "./VotePill";
import { useI18n } from "../../i18n";
import "./style.scss";

type ReviewCardProps = {
  review: Review & {
    mediaTitle?: string | null;
    name?: string | null;
  };
  showMedia?: boolean;
};

export default function ReviewCard({
  review,
  showMedia = false,
}: ReviewCardProps) {
  const { user } = useAuth();
  const { t } = useI18n();
  const { url } = useSelector((state: RootState) => state.home);
  const navigate = useNavigate();
  const [revealed, setRevealed] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const mine = user?.uid === review.uid;
  const name = review.author?.displayName || t("common.anonymous");
  const createdAt =
    review.createdAt && "toDate" in review.createdAt
      ? dayjs(review.createdAt.toDate()).format("MMM D, YYYY")
      : t("common.justNow");
  const mediaTitle =
    review.mediaTitle || review.title || review.name || t("reviews.untitled");
  const mediaKind =
    review.mediaType === "tv" ? t("reviews.tvShow") : t("reviews.movie");
  const poster =
    review.posterPath && url?.poster
      ? url.poster + review.posterPath
      : PosterFallback;
  const openMedia = () => {
    if (review.mediaType && review.tmdbId) {
      navigate(`/${review.mediaType}/${review.tmdbId}`);
    }
  };

  const remove = async () => {
    if (!user || !mine) return;
    if (!window.confirm(t("reviews.deleteReviewConfirm"))) return;

    setBusy(true);
    setError("");
    try {
      await deleteWatchEntry(user.uid, review.entryId || review.id);
    } catch (err) {
      setError(getErrorMessage(err, t("reviews.deleteReviewError")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="reviewCard">
      {showMedia && (
        <div
          className="reviewMedia"
          onClick={openMedia}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openMedia();
            }
          }}
          role={review.tmdbId ? "link" : undefined}
          tabIndex={review.tmdbId ? 0 : undefined}
        >
          <div className="reviewMediaPoster">
            <Img src={poster} />
          </div>
          <div className="reviewMediaCopy">
            <span className="reviewMediaKind">{mediaKind}</span>
            <h3>{mediaTitle}</h3>
          </div>
        </div>
      )}

      <header className="reviewHead">
        {review.author?.photoURL ? (
          <img className="reviewAvatar" src={review.author.photoURL} alt="" />
        ) : (
          <span className="reviewAvatar fallback" aria-hidden="true">
            {name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="reviewByline">
          <button
            type="button"
            className="reviewAuthor"
            onClick={() => review.uid && navigate(`/u/${review.uid}`)}
          >
            {name}
          </button>
          <span className="reviewDate">{createdAt}</span>
        </div>
        {review.rating != null && (
          <RatingStars
            value={review.rating}
            size={15}
            showValue
            className="reviewRating"
          />
        )}
        {mine && (
          <button
            type="button"
            className="reviewDelete"
            onClick={remove}
            disabled={busy}
            aria-label={t("reviews.deleteReviewAria")}
            title={t("reviews.deleteReviewAria")}
          >
            <FaTrashAlt aria-hidden="true" />
          </button>
        )}
      </header>

      {review.containsSpoilers && !revealed ? (
        <button
          type="button"
          className="reviewSpoiler"
          onClick={() => setRevealed(true)}
        >
          {t("reviews.reviewSpoilers")}
        </button>
      ) : (
        <p className="reviewBody">{review.body}</p>
      )}

      {error && (
        <p className="reviewError" role="alert">
          {error}
        </p>
      )}

      <footer className="reviewFoot">
        <VotePill review={review} />
        <button
          type="button"
          className="reviewCommentsToggle"
          onClick={() => setShowComments((open) => !open)}
        >
          <FaRegComment aria-hidden="true" />
          {showComments
            ? t("reviews.hideDiscussion")
            : t("reviews.discussion")}
        </button>
      </footer>

      {showComments && (
        <div className="reviewComments">
          <CommentThread
            kind="review"
            id={review.id}
            emptyText={t("reviews.noReviewComments")}
          />
        </div>
      )}
    </article>
  );
}
