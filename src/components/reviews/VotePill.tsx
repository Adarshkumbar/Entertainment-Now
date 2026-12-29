import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaArrowDown, FaArrowUp } from "react-icons/fa";

import type { Review } from "../../types/domain";
import { useAuth } from "../../context/AuthContext";
import {
  castVote,
  removeVote,
  subscribeMyVote,
} from "../../services/reviews";
import { getErrorMessage } from "../../utils/errors";

type VotePillProps = {
  review: Review;
};

export default function VotePill({ review }: VotePillProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [myVote, setMyVote] = useState(0);
  const [optimisticVote, setOptimisticVote] = useState<number | null>(null);
  const [error, setError] = useState("");
  const pendingRef = useRef(false);

  useEffect(() => {
    if (!user || !review?.id) {
      setMyVote(0);
      setOptimisticVote(null);
      return undefined;
    }
    return subscribeMyVote(
      review.id,
      user.uid,
      (vote) => setMyVote(Number(vote?.value) || 0),
      () => setMyVote(0)
    );
  }, [user, review?.id]);

  useEffect(() => {
    if (optimisticVote === myVote) setOptimisticVote(null);
  }, [myVote, optimisticVote]);

  const displayVote = optimisticVote ?? myVote;
  const baseScore =
    review.score ??
    (Number(review.upvoteCount || 0) - Number(review.downvoteCount || 0));
  const score = baseScore + (displayVote - myVote);

  const vote = async (value: number) => {
    if (!user) {
      navigate("/login", {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }
    if (pendingRef.current) return;

    const next = displayVote === value ? 0 : value;
    const previous = optimisticVote;
    setOptimisticVote(next);
    setError("");
    pendingRef.current = true;
    try {
      if (next === 0) {
        await removeVote(review.id, user.uid);
      } else {
        await castVote(review.id, user.uid, next);
      }
    } catch (err) {
      setOptimisticVote(previous);
      setError(getErrorMessage(err, "Could not save your vote."));
    } finally {
      pendingRef.current = false;
    }
  };

  return (
    <div className="votePill">
      <button
        type="button"
        className={`voteBtn ${displayVote === 1 ? "isActive" : ""}`}
        onClick={() => vote(1)}
        aria-label="Upvote this review"
        aria-pressed={displayVote === 1}
        title="Upvote"
      >
        <FaArrowUp aria-hidden="true" />
      </button>
      <span className="voteScore" aria-label={`Score ${score}`}>
        {score}
      </span>
      <button
        type="button"
        className={`voteBtn ${displayVote === -1 ? "isActive down" : ""}`}
        onClick={() => vote(-1)}
        aria-label="Downvote this review"
        aria-pressed={displayVote === -1}
        title="Downvote"
      >
        <FaArrowDown aria-hidden="true" />
      </button>
      {error && (
        <span className="voteError" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
