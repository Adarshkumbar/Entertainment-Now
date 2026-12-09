import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaArrowDown, FaArrowUp } from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import {
  castVote,
  removeVote,
  subscribeMyVote,
} from "../../services/reviews";

export default function VotePill({ review }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [myVote, setMyVote] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user || !review?.id) {
      setMyVote(0);
      return undefined;
    }
    return subscribeMyVote(
      review.id,
      user.uid,
      (vote) => setMyVote(Number(vote?.value) || 0),
      () => setMyVote(0)
    );
  }, [user, review?.id]);

  const score =
    review.score ??
    (Number(review.upvoteCount || 0) - Number(review.downvoteCount || 0));

  const vote = async (value) => {
    if (!user) {
      navigate("/login", {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }
    if (busy) return;

    setBusy(true);
    setError("");
    try {
      if (myVote === value) {
        await removeVote(review.id, user.uid);
      } else {
        await castVote(review.id, user.uid, value);
      }
    } catch (err) {
      setError(err?.message || "Could not save your vote.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="votePill">
      <button
        type="button"
        className={`voteBtn ${myVote === 1 ? "isActive" : ""}`}
        onClick={() => vote(1)}
        disabled={busy}
        aria-label="Upvote this review"
        aria-pressed={myVote === 1}
        title="Upvote"
      >
        <FaArrowUp aria-hidden="true" />
      </button>
      <span className="voteScore" aria-label={`Score ${score}`}>
        {score}
      </span>
      <button
        type="button"
        className={`voteBtn ${myVote === -1 ? "isActive down" : ""}`}
        onClick={() => vote(-1)}
        disabled={busy}
        aria-label="Downvote this review"
        aria-pressed={myVote === -1}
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
