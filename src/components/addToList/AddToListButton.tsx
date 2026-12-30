import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaBookmark, FaRegBookmark } from "react-icons/fa";

import type { MediaInput, MediaType } from "../../types/domain";
import { useAuth } from "../../context/AuthContext";
import {
  addToWatchlist,
  isInWatchlist,
  removeFromWatchlist,
} from "../../services/library";
import { getErrorMessage } from "../../utils/errors";
import { useI18n } from "../../i18n";
import "./style.scss";

type AddToListButtonProps = {
  media?: MediaInput | null;
  className?: string;
  showLabel?: boolean;
};

const asMediaType = (value: MediaInput["mediaType"]): MediaType | null =>
  value === "movie" || value === "tv" ? value : null;

/**
 * Toggle a title in the signed-in user's watchlist.
 *
 * `media` accepts a raw TMDB object:
 *   { id, mediaType, title|name, poster_path, vote_average, release_date|first_air_date }
 */
function AddToListButton({
  media,
  className = "",
  showLabel = true,
}: AddToListButtonProps) {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const mediaType = asMediaType(media?.mediaType || media?.media_type);
  const id = media?.id ?? media?.tmdbId;

  useEffect(() => {
    let cancelled = false;

    if (!user || !mediaType || !id) {
      setAdded(false);
      return undefined;
    }

    isInWatchlist(user.uid, mediaType, id)
      .then((exists) => {
        if (!cancelled) setAdded(exists);
      })
      .catch(() => {
        if (!cancelled) setAdded(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, mediaType, id]);

  const toggle = async (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (busy) return;

    if (!user) {
      navigate("/login", {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }

    setBusy(true);
    setError("");
    try {
      if (!mediaType || !id) {
        throw new Error(t("addToList.missingTitle"));
      }
      if (added) {
        await removeFromWatchlist(user.uid, mediaType, id);
        setAdded(false);
      } else {
        await addToWatchlist(user.uid, {
          ...(media ?? {}),
          mediaType,
          id,
        });
        setAdded(true);
      }
    } catch (err) {
      setError(getErrorMessage(err, t("addToList.updateError")));
    } finally {
      setBusy(false);
    }
  };

  const Icon = added ? FaBookmark : FaRegBookmark;
  const label = added ? t("addToList.inWatchlist") : t("addToList.addToWatchlist");

  return (
    <button
      type="button"
      className={`addToListBtn ${added ? "isAdded" : ""} ${className}`}
      onClick={toggle}
      disabled={busy}
      aria-pressed={added}
      aria-label={label}
      title={error || label}
    >
      <Icon aria-hidden="true" />
      {showLabel && <span>{error ? t("common.retry") : label}</span>}
    </button>
  );
}

export default AddToListButton;
