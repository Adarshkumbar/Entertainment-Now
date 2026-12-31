import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FaHeart,
  FaList,
  FaPen,
  FaRegHeart,
  FaRegThumbsUp,
  FaStickyNote,
  FaThumbsUp,
} from "react-icons/fa";

import type {
  LibraryEntry,
  MediaInput,
  MediaType,
  WatchStatus,
} from "../../types/domain";
import { useAuth } from "../../context/AuthContext";
import {
  setRating,
  setStatus,
  STATUSES,
  subscribeLibraryEntry,
  toggleFavorite,
  toggleLiked,
} from "../../services/library";
import { getErrorMessage } from "../../utils/errors";
import AddToListModal from "../lists/AddToListModal";
import LibraryNoteModal from "../libraryNote/LibraryNoteModal";
import RatingStars from "../rating/RatingStars";
import WatchLogModal from "../watchLog/WatchLogModal";
import { useI18n } from "../../i18n";
import "./style.scss";

type TitleActionsProps = {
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

const asMediaType = (value: MediaInput["mediaType"]): MediaType | null =>
  value === "movie" || value === "tv" ? value : null;

const asWatchStatus = (value: string): WatchStatus | null =>
  STATUSES.find((status) => status === value) ?? null;

export default function TitleActions({ media }: TitleActionsProps) {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [entry, setEntry] = useState<LibraryEntry | null>(null);
  const [draft, setDraft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showLog, setShowLog] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [showAddToList, setShowAddToList] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mediaType = asMediaType(media?.mediaType || media?.media_type);
  const id = media?.id ?? media?.tmdbId;
  const snapshot = toMedia(media);
  const mediaKey = mediaType && id ? `${mediaType}_${id}` : null;

  useEffect(() => {
    if (!user || !mediaKey || !mediaType || id == null) {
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
        <span>{t("actions.signInPrompt")}</span>
        <button
          type="button"
          className="signInBtn"
          onClick={() =>
            navigate("/login", {
              state: { from: `${location.pathname}${location.search}` },
            })
          }
        >
          {t("actions.signIn")}
        </button>
      </div>
    );
  }

  if (!mediaKey || !mediaType || id == null) return null;

  const commitRating = async (rating: number | null) => {
    setBusy(true);
    setError("");
    try {
      await setRating(user.uid, mediaType, id, rating, media);
    } catch (err) {
      setError(getErrorMessage(err, t("actions.ratingSaveError")));
      setDraft(entry?.rating ?? null);
    } finally {
      setBusy(false);
    }
  };

  const slideRating = (event: ChangeEvent<HTMLInputElement>) => {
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
  const liked = !!entry?.liked;

  const toggleFav = async () => {
    setBusy(true);
    setError("");
    try {
      await toggleFavorite(user.uid, mediaType, id, media);
    } catch (err) {
      setError(getErrorMessage(err, t("actions.favoritesSaveError")));
    } finally {
      setBusy(false);
    }
  };

  const toggleLike = async () => {
    setBusy(true);
    setError("");
    try {
      await toggleLiked(user.uid, mediaType, id, media);
    } catch (err) {
      setError(getErrorMessage(err, t("actions.likesSaveError")));
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (event: ChangeEvent<HTMLSelectElement>) => {
    const status = asWatchStatus(event.target.value);
    setBusy(true);
    setError("");
    try {
      await setStatus(user.uid, mediaType, id, status, media);
    } catch (err) {
      setError(getErrorMessage(err, t("actions.statusSaveError")));
    } finally {
      setBusy(false);
    }
  };

  const statusLabel = (status: WatchStatus): string => {
    if (status === "watchlist") return t("status.watchlist");
    if (status === "watching") return t("status.watching");
    if (status === "watched") return t("status.watched");
    return t("status.dropped");
  };

  return (
    <>
      <div className="titleActions">
        <div className="statusControl">
          <label htmlFor="titleStatus">{t("actions.status")}</label>
          <select
            id="titleStatus"
            value={entry?.status || ""}
            onChange={changeStatus}
            disabled={busy}
          >
            <option value="">{t("actions.notTracked")}</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className={`favBtn ${favorite ? "isActive" : ""}`}
          onClick={toggleFav}
          disabled={busy}
          aria-pressed={favorite}
        >
          {favorite ? <FaHeart aria-hidden="true" /> : <FaRegHeart aria-hidden="true" />}
          {favorite ? t("actions.favorited") : t("actions.favorite")}
        </button>

        <button
          type="button"
          className={`likeBtn ${liked ? "isActive" : ""}`}
          onClick={toggleLike}
          disabled={busy}
          aria-pressed={liked}
        >
          {liked ? <FaThumbsUp aria-hidden="true" /> : <FaRegThumbsUp aria-hidden="true" />}
          {liked ? t("actions.liked") : t("actions.like")}
        </button>

        <div className="ratingControl">
          <div className="ratingTop">
            <span className="label">{t("actions.yourRating")}</span>
            <span className="value">
              {draft == null
                ? t("common.notRated")
                : `${Number(draft).toFixed(1)} / 10`}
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
              aria-label={t("actions.rateAria")}
            />
            {draft != null && (
              <button
                type="button"
                className="clearBtn"
                onClick={clearRating}
                disabled={busy}
              >
                {t("actions.clear")}
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          className="logBtn"
          onClick={() => setShowLog(true)}
        >
          <FaPen aria-hidden="true" /> {t("actions.logReview")}
        </button>

        <button
          type="button"
          className="noteBtn"
          onClick={() => setShowNote(true)}
        >
          <FaStickyNote aria-hidden="true" /> {t("actions.noteTags")}
        </button>

        <button
          type="button"
          className="listBtn"
          onClick={() => setShowAddToList(true)}
        >
          <FaList aria-hidden="true" /> {t("actions.addToList")}
        </button>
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

      <AddToListModal
        show={showAddToList}
        onClose={() => setShowAddToList(false)}
        uid={user.uid}
        user={user}
        media={snapshot}
      />

      <LibraryNoteModal
        show={showNote}
        onClose={() => setShowNote(false)}
        uid={user.uid}
        mediaType={mediaType}
        id={id}
        media={media}
        initialNote={entry?.note}
        initialTags={entry?.tags}
      />
    </>
  );
}
