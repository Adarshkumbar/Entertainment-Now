import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import dayjs from "dayjs";
import {
  FaCopy,
  FaEdit,
  FaHeart,
  FaRegThumbsUp,
  FaShareAlt,
  FaSlidersH,
  FaStickyNote,
  FaThumbsUp,
  FaTrashAlt,
  FaUndo,
} from "react-icons/fa";

import "./mylist.scss";
import Img from "../../components/lazyLoadImage/Img";
import Spinner from "../../components/spinner/Spinner";
import PosterFallback from "../../assets/no-poster.png";
import RatingStars from "../../components/rating/RatingStars";
import LibraryNoteModal from "../../components/libraryNote/LibraryNoteModal";
import WatchLogModal from "../../components/watchLog/WatchLogModal";
import { useAuth } from "../../context/AuthContext";
import { deleteShare, publishShare } from "../../services/myList";
import {
  deleteLibraryEntry,
  removeFromWatchlist,
  setStatus,
  STATUSES,
  subscribeLibrary,
  toggleFavorite,
  toggleLiked,
} from "../../services/library";
import { deleteWatchEntry, subscribeUserDiary } from "../../services/reviews";
import {
  filterTitlesByMyServices,
  regionName,
} from "../../services/watchProviders";
import { useWatchRegion } from "../../context/WatchRegionContext";
import MyServicesPicker from "../../components/watchProviders/MyServicesPicker";
import type { ApiConfigurationUrls } from "../../store/homeSlice";
import type { RootState } from "../../store/store";
import type {
  DiaryEntry,
  LibraryEntry,
  MediaInput,
  RequiredMediaSnapshot,
  WatchStatus,
} from "../../types/domain";
import { getErrorMessage } from "../../utils/errors";

type LibraryTab =
  | "all"
  | "watchlist"
  | "watching"
  | "watched"
  | "dropped"
  | "favorites"
  | "rated";

type TabOption = {
  key: LibraryTab;
  label: string;
};

const TABS: TabOption[] = [
  { key: "all", label: "All" },
  { key: "watchlist", label: "Watchlist" },
  { key: "watching", label: "Watching" },
  { key: "watched", label: "Watched" },
  { key: "dropped", label: "Dropped" },
  { key: "favorites", label: "Favorites" },
  { key: "rated", label: "Rated" },
];

const EMPTY_COPY: Record<LibraryTab | "diary", string> = {
  all: "Your library is empty. Save a title to get started.",
  watchlist: "Your watchlist is empty. Save titles with the bookmark button.",
  watching: "Nothing marked as watching yet. Pick a status on any title page.",
  watched: "Nothing marked as watched yet. Log a watch from any title page.",
  dropped: "No dropped titles. Change a title's status if you stop watching it.",
  favorites: "No favorites yet. Tap the heart on a title you love.",
  rated: "No ratings yet. Rate a title from its details page.",
  diary: "Your diary is empty. Log a watch to start your history.",
};

const isWatchStatus = (value: string): value is WatchStatus =>
  STATUSES.some((status) => status === value);

function posterFor(
  item: { posterPath: string },
  url: ApiConfigurationUrls | undefined
) {
  return item.posterPath && url?.poster
    ? url.poster + item.posterPath
    : PosterFallback;
}

function toMediaInput(item: RequiredMediaSnapshot): MediaInput {
  return {
    tmdbId: item.tmdbId,
    mediaType: item.mediaType,
    title: item.title,
    posterPath: item.posterPath,
    voteAverage: item.voteAverage,
    releaseDate: item.releaseDate,
  };
}

type MyListCardProps = {
  item: LibraryEntry;
  tab: LibraryTab;
  onAction: (item: LibraryEntry) => void;
  onEdit: (item: LibraryEntry) => void;
  onToggleLike: (item: LibraryEntry) => void;
};

function MyListCard({
  item,
  tab,
  onAction,
  onEdit,
  onToggleLike,
}: MyListCardProps) {
  const navigate = useNavigate();
  const { url } = useSelector((state: RootState) => state.home);
  const isStatusTab = isWatchStatus(tab);
  const actionLabel =
    tab === "watchlist"
      ? "Remove from watchlist"
      : tab === "favorites"
      ? "Remove from favorites"
      : isStatusTab
      ? "Clear status"
      : "Remove from library";

  return (
    <div
      className="mylistCard"
      onClick={() => navigate(`/${item.mediaType}/${item.tmdbId}`)}
    >
      <div className="posterBlock">
        <Img src={posterFor(item, url)} />
        <div className="badgeRow">
          {item.favorite && (
            <span className="favBadge" title="Favorite">
              <FaHeart aria-hidden="true" />
            </span>
          )}
          {item.liked && (
            <span className="likedBadge" title="Liked">
              <FaThumbsUp aria-hidden="true" />
            </span>
          )}
        </div>
        {item.status && (
          <span className={`statusBadge status-${item.status}`}>
            {item.status === "watchlist"
              ? "Watchlist"
              : item.status.charAt(0).toUpperCase() + item.status.slice(1)}
          </span>
        )}
        <div className="posterActions">
          <button
            type="button"
            className={`likeBtn ${item.liked ? "isActive" : ""}`}
            title={item.liked ? "Unlike" : "Like"}
            aria-label={`${item.liked ? "Unlike" : "Like"}: ${item.title}`}
            aria-pressed={!!item.liked}
            onClick={(event) => {
              event.stopPropagation();
              onToggleLike(item);
            }}
          >
            {item.liked ? (
              <FaThumbsUp aria-hidden="true" />
            ) : (
              <FaRegThumbsUp aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            className={`editBtn ${item.note || item.tags?.length ? "hasMeta" : ""}`}
            title="Edit note & tags"
            aria-label={`Edit note and tags: ${item.title}`}
            onClick={(event) => {
              event.stopPropagation();
              onEdit(item);
            }}
          >
            <FaStickyNote aria-hidden="true" />
          </button>
          <button
            type="button"
            className="removeBtn"
            title={actionLabel}
            aria-label={`${actionLabel}: ${item.title}`}
            onClick={(event) => {
              event.stopPropagation();
              onAction(item);
            }}
          >
            {isStatusTab ? (
              <FaUndo aria-hidden="true" />
            ) : (
              <FaTrashAlt aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      <div className="textBlock">
        <span className="title">{item.title}</span>
        <span className="meta">
          {item.releaseDate ? item.releaseDate.slice(0, 4) : "TBA"}
          {item.voteAverage != null
            ? ` • ⭐ ${Number(item.voteAverage).toFixed(1)}`
            : ""}
        </span>
        {item.rating != null && (
          <RatingStars value={item.rating} size={13} showValue />
        )}
      </div>
    </div>
  );
}

type DiaryCardProps = {
  entry: DiaryEntry;
  onDelete: (entry: DiaryEntry) => void;
  onEdit: (entry: DiaryEntry) => void;
};

function DiaryCard({ entry, onDelete, onEdit }: DiaryCardProps) {
  const navigate = useNavigate();
  const { url } = useSelector((state: RootState) => state.home);
  const watchedOn = entry.watchedOn?.toDate
    ? dayjs(entry.watchedOn.toDate()).format("MMM D, YYYY")
    : "Unknown date";

  return (
    <div className="diaryCard">
      <button
        type="button"
        className="diaryPoster"
        onClick={() => navigate(`/${entry.mediaType}/${entry.tmdbId}`)}
        aria-label={`Open ${entry.title}`}
      >
        <Img src={posterFor(entry, url)} />
      </button>
      <div className="diaryBody">
        <div className="diaryTop">
          <button
            type="button"
            className="diaryTitle"
            onClick={() => navigate(`/${entry.mediaType}/${entry.tmdbId}`)}
          >
            {entry.title}
          </button>
          <div className="diaryActions">
            <button
              type="button"
              className="diaryEdit"
              title="Edit diary entry"
              aria-label={`Edit diary entry for ${entry.title}`}
              onClick={() => onEdit(entry)}
            >
              <FaEdit aria-hidden="true" />
            </button>
            <button
              type="button"
              className="diaryDelete"
              title="Delete diary entry"
              aria-label={`Delete diary entry for ${entry.title}`}
              onClick={() => onDelete(entry)}
            >
              <FaTrashAlt aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="diaryMeta">
          <span>{watchedOn}</span>
          {entry.rewatch && <span className="pill">Rewatch</span>}
          {entry.rating != null && (
            <RatingStars value={entry.rating} size={14} showValue />
          )}
        </div>
        {entry.review ? (
          <p className="diaryReview">{entry.review}</p>
        ) : (
          <p className="diaryReview muted">No review written.</p>
        )}
        {entry.containsSpoilers && <span className="spoilerTag">Spoilers</span>}
      </div>
    </div>
  );
}

type LibraryPanelProps = {
  section?: "library" | "diary";
};

export function LibraryPanel({ section = "library" }: LibraryPanelProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isDiary = section === "diary";

  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [diary, setDiary] = useState<DiaryEntry[]>([]);
  const [tab, setTab] = useState<LibraryTab>("watchlist");
  const [loading, setLoading] = useState(true);
  const [diaryLoading, setDiaryLoading] = useState(true);
  const [libraryError, setLibraryError] = useState("");
  const [diaryError, setDiaryError] = useState("");
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [onlyMyServices, setOnlyMyServices] = useState(false);
  const [showServices, setShowServices] = useState(false);
  const [filteredTitles, setFilteredTitles] = useState<LibraryEntry[]>([]);
  const [serviceFilterLoading, setServiceFilterLoading] = useState(false);
  const [serviceFilterError, setServiceFilterError] = useState("");
  const [editingNote, setEditingNote] = useState<LibraryEntry | null>(null);
  const [editingEntry, setEditingEntry] = useState<DiaryEntry | null>(null);
  const { region, myProviders } = useWatchRegion();
  const activeTab: LibraryTab | "diary" = isDiary ? "diary" : tab;

  useEffect(() => {
    if (!user) return undefined;

    setLoading(true);
    setDiaryLoading(true);
    setLibraryError("");
    setDiaryError("");
    const unsubscribeLibrary = subscribeLibrary(
      user.uid,
      (data) => {
        setLibrary(data);
        setLoading(false);
      },
      () => {
        setLibraryError(
          "Could not load your library. Please refresh and try again."
        );
        setLoading(false);
      }
    );
    const unsubscribeDiary = subscribeUserDiary(
      user.uid,
      (data) => {
        setDiary(data);
        setDiaryLoading(false);
      },
      () => {
        setDiaryError("Could not load your diary. Please refresh and try again.");
        setDiaryLoading(false);
      }
    );

    return () => {
      unsubscribeLibrary();
      unsubscribeDiary();
    };
  }, [user]);

  const watchlist = useMemo(
    () => library.filter((item) => item.status === "watchlist"),
    [library]
  );
  const watching = useMemo(
    () => library.filter((item) => item.status === "watching"),
    [library]
  );
  const watched = useMemo(
    () => library.filter((item) => item.status === "watched"),
    [library]
  );
  const dropped = useMemo(
    () => library.filter((item) => item.status === "dropped"),
    [library]
  );
  const favorites = useMemo(
    () => library.filter((item) => item.favorite),
    [library]
  );
  const rated = useMemo(
    () => library.filter((item) => item.rating != null),
    [library]
  );

  const servicesActive = onlyMyServices && myProviders.length > 0;
  const baseItemsByTab = useMemo<Record<LibraryTab, LibraryEntry[]>>(
    () => ({
      all: library,
      watchlist,
      watching,
      watched,
      dropped,
      favorites,
      rated,
    }),
    [library, watchlist, watching, watched, dropped, favorites, rated]
  );
  const filterSource = useMemo(() => {
    if (!servicesActive || isDiary) return null;
    return baseItemsByTab[tab] || [];
  }, [servicesActive, isDiary, tab, baseItemsByTab]);

  useEffect(() => {
    if (!filterSource) {
      setServiceFilterLoading(false);
      setServiceFilterError("");
      setFilteredTitles([]);
      return undefined;
    }
    let active = true;
    setServiceFilterLoading(true);
    setServiceFilterError("");
    filterTitlesByMyServices(filterSource, region, myProviders)
      .then((matched) => {
        if (active) setFilteredTitles(matched);
      })
      .catch(() => {
        if (active)
          setServiceFilterError("Could not check streaming availability.");
      })
      .finally(() => {
        if (active) setServiceFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filterSource, region, myProviders]);

  useEffect(() => {
    if (showServices && myProviders.length) {
      setOnlyMyServices(true);
      setShowServices(false);
    }
  }, [showServices, myProviders]);

  const toggleMyServices = () => {
    if (!onlyMyServices && !myProviders.length) {
      setShowServices(true);
      return;
    }
    setOnlyMyServices((prev) => !prev);
  };

  const itemsByTab: Record<LibraryTab, LibraryEntry[]> = {
    ...baseItemsByTab,
    ...(filterSource ? { [tab]: filteredTitles } : {}),
  };
  const items = isDiary ? [] : itemsByTab[tab] || [];
  const count = isDiary ? diary.length : items.length;
  const panelLoading = isDiary ? diaryLoading : loading;
  const displayError = error || (isDiary ? diaryError : libraryError);

  const handleCardAction = async (item: LibraryEntry) => {
    if (!user) return;
    if (
      (activeTab === "all" || activeTab === "rated") &&
      !window.confirm(
        `Remove "${item.title}" from your library? This clears its status, rating, favorite, note, and tags.`
      )
    ) {
      return;
    }
    setError("");
    try {
      if (activeTab === "watchlist") {
        await removeFromWatchlist(user.uid, item.mediaType, item.tmdbId);
      } else if (activeTab === "favorites") {
        await toggleFavorite(
          user.uid,
          item.mediaType,
          item.tmdbId,
          toMediaInput(item)
        );
      } else if (isWatchStatus(activeTab)) {
        await setStatus(
          user.uid,
          item.mediaType,
          item.tmdbId,
          null,
          toMediaInput(item)
        );
      } else {
        await deleteLibraryEntry(user.uid, item.mediaType, item.tmdbId);
      }
    } catch {
      setError("Could not update that title. Please try again.");
    }
  };

  const handleToggleLike = async (item: LibraryEntry) => {
    if (!user) return;
    setError("");
    try {
      await toggleLiked(
        user.uid,
        item.mediaType,
        item.tmdbId,
        toMediaInput(item)
      );
    } catch {
      setError("Could not update your likes. Please try again.");
    }
  };

  const handleDiaryDelete = async (entry: DiaryEntry) => {
    if (!user) return;
    if (!window.confirm("Delete this diary entry and its review?")) return;
    setError("");
    try {
      await deleteWatchEntry(user.uid, entry.id);
    } catch {
      setError("Could not delete that diary entry. Please try again.");
    }
  };

  const handleShare = async () => {
    if (!user || !watchlist.length) return;
    setSharing(true);
    setError("");
    try {
      const shareId = await publishShare(user.uid, watchlist);
      setShareUrl(`${window.location.origin}/list/${shareId}`);
    } catch (err) {
      setError(getErrorMessage(err, "Could not create a share link."));
    } finally {
      setSharing(false);
    }
  };

  const handleRevokeShare = async () => {
    if (!user) return;
    if (!window.confirm("Revoke your public share link?")) return;
    setSharing(true);
    setError("");
    try {
      await deleteShare(user.uid);
      setShareUrl("");
      setCopied(false);
    } catch {
      setError("Could not revoke your share link. Please try again.");
    } finally {
      setSharing(false);
    }
  };

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy the link. Please select and copy it manually.");
    }
  };

  return (
    <div className="libraryPanel">
      {!isDiary && (
        <>
          <div className="watchlistFilter libraryToolbar">
            <button
              type="button"
              className={`servicesFilterBtn ${onlyMyServices ? "isActive" : ""}`}
              aria-pressed={onlyMyServices}
              onClick={toggleMyServices}
            >
              <FaSlidersH aria-hidden="true" />
              Available on my services
            </button>
            {servicesActive && (
              <span className="filterRegion">Region: {regionName(region)}</span>
            )}
            <button
              type="button"
              className="shareBtn libraryShareBtn"
              onClick={handleShare}
              disabled={!watchlist.length || sharing}
            >
              <FaShareAlt aria-hidden="true" />
              {sharing
                ? "Saving..."
                : shareUrl
                ? "Update Shared Link"
                : "Share Watchlist"}
            </button>
          </div>
          {showServices && (
            <MyServicesPicker onDone={() => setShowServices(false)} />
          )}
          {shareUrl && (
            <div className="sharePanel">
              <span>Public link (top {Math.min(watchlist.length, 10)}):</span>
              <a href={shareUrl} target="_blank" rel="noreferrer">
                {shareUrl}
              </a>
              <button type="button" onClick={copyShare}>
                <FaCopy aria-hidden="true" /> {copied ? "Copied!" : "Copy"}
              </button>
              <button type="button" onClick={handleRevokeShare}>
                <FaTrashAlt aria-hidden="true" /> Revoke
              </button>
            </div>
          )}
          {serviceFilterError && (
            <p className="myListError" role="alert">
              {serviceFilterError}
            </p>
          )}

          <div className="libraryTabs" role="tablist" aria-label="Library">
            {TABS.map((item) => {
              const tabCount = (itemsByTab[item.key] || []).length;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === item.key}
                  className={`tabBtn ${activeTab === item.key ? "isActive" : ""}`}
                  onClick={() => setTab(item.key)}
                >
                  {item.label}
                  <span className="tabCount">{tabCount}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {displayError && (
        <p className="myListError" role="alert">
          {displayError}
        </p>
      )}

      {panelLoading ||
      (!isDiary && activeTab === "watchlist" && serviceFilterLoading) ? (
        <Spinner />
      ) : count ? (
        <>
          <p className="listCount">
            {count} {isDiary ? "diary entries" : "titles"}
          </p>
          {isDiary ? (
            <div className="diaryList">
              {diary.map((entry) => (
                <DiaryCard
                  key={entry.id}
                  entry={entry}
                  onDelete={handleDiaryDelete}
                  onEdit={setEditingEntry}
                />
              ))}
            </div>
          ) : (
            <div className="mylistGrid">
              {items.map((item) => (
                <MyListCard
                  key={item.id}
                  item={item}
                  tab={tab}
                  onAction={handleCardAction}
                  onEdit={setEditingNote}
                  onToggleLike={handleToggleLike}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="emptyState">
          <p>
            {servicesActive && !isDiary
              ? "No matching titles in this tab."
              : isDiary
              ? "Your diary is empty."
              : "Nothing here yet."}
          </p>
          <span>
            {servicesActive && !isDiary
              ? `None of these titles are listed on your services in ${regionName(
                  region
                )}.`
              : EMPTY_COPY[activeTab]}
          </span>
          {servicesActive && !isDiary ? (
            <button type="button" onClick={() => setOnlyMyServices(false)}>
              Clear filter
            </button>
          ) : (
            <button type="button" onClick={() => navigate("/explore/movie")}>
              Browse movies
            </button>
          )}
        </div>
      )}

      <LibraryNoteModal
        show={!!editingNote}
        onClose={() => setEditingNote(null)}
        uid={user?.uid}
        mediaType={editingNote?.mediaType}
        id={editingNote?.tmdbId}
        media={editingNote ? toMediaInput(editingNote) : null}
        initialNote={editingNote?.note}
        initialTags={editingNote?.tags}
      />

      <WatchLogModal
        show={!!editingEntry}
        onClose={() => setEditingEntry(null)}
        entry={editingEntry}
        media={editingEntry ? toMediaInput(editingEntry) : null}
        initialRating={editingEntry?.rating ?? null}
      />
    </div>
  );
}
