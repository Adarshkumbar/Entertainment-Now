import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import dayjs from "dayjs";
import { FaTimes } from "react-icons/fa";

import type { DiaryEntry, MediaInput, TimeInput } from "../../types/domain";
import { useAuth } from "../../context/AuthContext";
import { addWatchEntry, updateWatchEntry } from "../../services/reviews";
import { getErrorMessage } from "../../utils/errors";
import DatePicker from "../datePicker/DatePicker";
import RatingStars from "../rating/RatingStars";
import { useI18n } from "../../i18n";
import "./style.scss";

type WatchLogModalProps = {
  show: boolean;
  onClose?: () => void;
  media?: MediaInput | null;
  entry?: DiaryEntry | null;
  initialRating?: number | null;
  onSaved?: (entryId: string) => void;
};

const today = () => dayjs().format("YYYY-MM-DD");
const dateOf = (value?: TimeInput): string => {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return dayjs(value.toDate()).format("YYYY-MM-DD");
  }
  return today();
};

export default function WatchLogModal({
  show,
  onClose,
  media,
  entry = null,
  initialRating = null,
  onSaved,
}: WatchLogModalProps) {
  const { user } = useAuth();
  const { t } = useI18n();

  const [watchedOn, setWatchedOn] = useState(today());
  const [rewatch, setRewatch] = useState(false);
  const [rating, setRating] = useState<number | null>(initialRating);
  const [review, setReview] = useState("");
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!show) return;
    setWatchedOn(dateOf(entry?.watchedOn));
    setRewatch(!!entry?.rewatch);
    setRating(entry ? entry.rating ?? null : initialRating);
    setReview(String(entry?.review || ""));
    setContainsSpoilers(!!entry?.containsSpoilers);
    setBusy(false);
    setError("");
  }, [show, entry, initialRating]);

  useEffect(() => {
    if (!show) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [show, onClose]);

  if (!show || !media) return null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) {
      setError(t("watchLog.signInError"));
      return;
    }

    setBusy(true);
    setError("");
    try {
      const payload = {
        watchedOn: new Date(`${watchedOn}T12:00:00`),
        rewatch,
        rating,
        review,
        containsSpoilers,
      };
      if (entry) {
        await updateWatchEntry(user.uid, user, entry.id, payload);
        onSaved?.(entry.id);
      } else {
        const entryId = await addWatchEntry(user.uid, user, media, payload);
        onSaved?.(entryId);
      }
      onClose?.();
    } catch (err) {
      setError(
        getErrorMessage(err, t("watchLog.saveError"))
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modalOverlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className="watchLogModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="watchLogTitle"
      >
        <div className="modalHead">
          <div>
            <h2 id="watchLogTitle">
              {entry ? t("watchLog.editWatch") : t("watchLog.logWatch")}
            </h2>
            <p className="modalSubtitle">
              {media.title || media.name || t("common.thisTitle")}
            </p>
          </div>
          <button
            type="button"
            className="iconBtn"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="formRow">
            <label htmlFor="watchDate">{t("watchLog.watchedOn")}</label>
            <DatePicker
              id="watchDate"
              value={watchedOn}
              max={today()}
              onChange={setWatchedOn}
              ariaLabel={t("watchLog.watchedOn")}
            />
          </div>

          <label className="checkRow">
            <input
              type="checkbox"
              checked={rewatch}
              onChange={(event) => setRewatch(event.target.checked)}
            />
            {t("watchLog.rewatch")}
          </label>

          <div className="ratingBlock">
            <div className="ratingLabelRow">
              <span>{t("watchLog.rating")}</span>
              <span className="ratingValue">
                {rating == null
                  ? t("common.notRated")
                  : `${Number(rating).toFixed(1)} / 10`}
              </span>
            </div>
            <div className="ratingControls">
              <RatingStars value={rating || 0} size={20} />
              <input
                type="range"
                min="0.5"
                max="10"
                step="0.5"
                value={rating ?? 0.5}
                onChange={(event) => setRating(Number(event.target.value))}
                aria-label={t("watchLog.ratingAria")}
              />
              {rating != null && (
                <button
                  type="button"
                  className="linkBtn"
                  onClick={() => setRating(null)}
                >
                  {t("common.clear")}
                </button>
              )}
            </div>
          </div>

          <div className="formRow">
            <label htmlFor="watchReview">{t("watchLog.reviewOptional")}</label>
            <textarea
              id="watchReview"
              rows={5}
              maxLength={20000}
              value={review}
              onChange={(event) => setReview(event.target.value)}
              placeholder={t("watchLog.shareThoughts")}
            />
          </div>

          <label className="checkRow">
            <input
              type="checkbox"
              checked={containsSpoilers}
              onChange={(event) => setContainsSpoilers(event.target.checked)}
            />
            {t("watchLog.containsSpoilers")}
          </label>

          {error && (
            <p className="formError" role="alert">
              {error}
            </p>
          )}

          <div className="modalActions">
            <button type="button" className="ghostBtn" onClick={onClose}>
              {t("common.cancel")}
            </button>
            <button type="submit" className="primaryBtn" disabled={busy}>
              {busy
                ? t("watchLog.saving")
                : entry
                ? t("watchLog.saveChanges")
                : t("watchLog.saveWatch")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
