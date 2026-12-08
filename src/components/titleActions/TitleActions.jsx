import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaHeart, FaPen, FaRegHeart } from "react-icons/fa";

import { useAuth } from "../../context/AuthContext";
import {
  setRating,
  subscribeLibraryEntry,
  toggleFavorite,
} from "../../services/library";
import RatingStars from "../rating/RatingStars";
import WatchLogModal from "../watchLog/WatchLogModal";
import "./style.scss";

const toMedia = (media) => ({
  id: media?.id ?? media?.tmdbId,
  mediaType: media?.mediaType || media?.media_type,
  title: media?.title || media?.name,
  poster_path: media?.poster_path ?? media?.posterPath,
  vote_average: media?.vote_average ?? media?.voteAverage,
  release_date: media?.release_date ?? media?.releaseDate,
  first_air_date: media?.first_air_date,
});

export default function TitleActions({ media }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [entry, setEntry] = useState(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showLog, setShowLog] = useState(false);
  const timer = useRef(null);

  const mediaType = media?.mediaType || media?.media_type;
  const id = media?.id ?? media?.tmdbId;
  const snapshot = toMedia(media);
  const mediaKey = mediaType && id ? `${mediaType}_${id}` : null;

  useEffect(() => {
    if (!user || !mediaKey) {
      setEntry(null);
      setDraft(null);
      return undefined;
    }
    return subscribeLibraryEntry(
      user.uid,
      mediaType,
      id,
      (data) => setEntry(data),
      () => setEntry(null)
    );
  }, [user, mediaType, id, mediaKey]);

  useEffect(() => {
    setDraft(entry?.rating ?? null);
  }, [entry?.rating]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  if (!user) {
    return (
      <div className="titleActions isSignedOut">
        <span>Sign in to rate, favorite and log what you watch.</span>
        <button
          type="button"
          className="signInBtn"
          onClick={() =>
            navigate("/login", {
              state: { from: `${location.pathname}${location.search}` },
            })
          }
        >
          Sign in
        </button>
      </div>
    );
  }

  if (!mediaKey) return null;

  const commitRating = async (rating) => {
    setBusy(true);
    setError("");
    try {
      await setRating(user.uid, mediaType, id, rating, media);
    } catch (err) {
      setError(err?.message || "Could not save your rating.");
      setDraft(entry?.rating ?? null);
    } finally {
      setBusy(false);
    }
  };

  const slideRating = (event) => {
    const value = Number(event.target.value);
    setDraft(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commitRating(value), 500);
  };

  const clearRating = () => {
    if (timer.current) clearTimeout(timer.current);
    setDraft(null);
    commitRating(null);
  };

  const favorite = !!entry?.favorite;

  const toggleFav = async () => {
    setBusy(true);
    setError("");
    try {
      await toggleFavorite(user.uid, mediaType, id, media);
    } catch (err) {
      setError(err?.message || "Could not update your favorites.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="titleActions">
        <button
          type="button"
          className={`favBtn ${favorite ? "isActive" : ""}`}
          onClick={toggleFav}
          disabled={busy}
          aria-pressed={favorite}
        >
          {favorite ? <FaHeart aria-hidden="true" /> : <FaRegHeart aria-hidden="true" />}
          {favorite ? "Favorited" : "Favorite"}
        </button>

        <div className="ratingControl">
          <div className="ratingTop">
            <span className="label">Your rating</span>
            <span className="value">
              {draft == null ? "Not rated" : `${Number(draft).toFixed(1)} / 10`}
            </span>
          </div>
          <div className="ratingRow">
            <RatingStars value={draft || 0} size={18} />
            <input
              type="range"
              min="0.5"
              max="10"
              step="0.5"
              value={draft ?? 0.5}
              onChange={slideRating}
              disabled={busy}
              aria-label="Rate this title from 0.5 to 10"
            />
            {draft != null && (
              <button
                type="button"
                className="clearBtn"
                onClick={clearRating}
                disabled={busy}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          className="logBtn"
          onClick={() => setShowLog(true)}
        >
          <FaPen aria-hidden="true" /> Log / review
        </button>

        {entry?.status && (
          <span className={`statusPill status-${entry.status}`}>
            {entry.status === "watchlist"
              ? "In watchlist"
              : entry.status.charAt(0).toUpperCase() + entry.status.slice(1)}
          </span>
        )}
      </div>

      {error && (
        <p className="titleActionsError" role="alert">
          {error}
        </p>
      )}

      <WatchLogModal
        show={showLog}
        onClose={() => setShowLog(false)}
        media={snapshot}
        initialRating={entry?.rating ?? null}
      />
    </>
  );
}
