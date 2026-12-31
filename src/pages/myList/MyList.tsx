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
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";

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
  labelKey: TranslationKey;
};

const TABS: TabOption[] = [
  { key: "all", labelKey: "myList.tabAll" },
  { key: "watchlist", labelKey: "myList.tabWatchlist" },
  { key: "watching", labelKey: "myList.tabWatching" },
  { key: "watched", labelKey: "myList.tabWatched" },
  { key: "dropped", labelKey: "myList.tabDropped" },
  { key: "favorites", labelKey: "myList.tabFavorites" },
  { key: "rated", labelKey: "myList.tabRated" },
];

const EMPTY_COPY: Record<LibraryTab | "diary", TranslationKey> = {
  all: "myList.emptyLibrary",
  watchlist: "myList.emptyWatchlist",
  watching: "myList.emptyWatching",
  watched: "myList.emptyWatched",
  dropped: "myList.emptyDropped",
  favorites: "myList.emptyFavorites",
  rated: "myList.emptyRated",
  diary: "myList.emptyDiary",
};

const STATUS_LABEL_KEYS: Record<WatchStatus, TranslationKey> = {
  watchlist: "status.watchlist",
  watching: "status.watching",
  watched: "status.watched",
  dropped: "status.dropped",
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
  const { t } = useI18n();
  const navigate = useNavigate();
  const { url } = useSelector((state: RootState) => state.home);
  const isStatusTab = isWatchStatus(tab);
  const actionLabel =
    tab === "watchlist"
      ? t("myList.removeWatchlist")
      : tab === "favorites"
      ? t("myList.removeFavorites")
      : isStatusTab
      ? t("myList.clearStatus")
      : t("myList.removeLibrary");
  const likedLabel = item.liked ? t("myList.unlike") : t("myList.like");

  return (
    <div
      className="mylistCard"
      onClick={() => navigate(`/${item.mediaType}/${item.tmdbId}`)}
    >
      <div className="posterBlock">
        <Img src={posterFor(item, url)} />
        <div className="badgeRow">
          {item.favorite && (
            <span className="favBadge" title={t("myList.favorite")}>
              <FaHeart aria-hidden="true" />
            </span>
          )}
          {item.liked && (
            <span className="likedBadge" title={t("myList.liked")}>
              <FaThumbsUp aria-hidden="true" />
            </span>
          )}
        </div>
        {item.status && (
          <span className={`statusBadge status-${item.status}`}>
            {t(STATUS_LABEL_KEYS[item.status])}
          </span>
        )}
        <div className="posterActions">
          <button
            type="button"
            className={`likeBtn ${item.liked ? "isActive" : ""}`}
            title={likedLabel}
            aria-label={`${likedLabel}: ${item.title}`}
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
            title={t("myList.editNoteTags")}
            aria-label={t("myList.editNoteTagsFor", { title: item.title })}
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
          {item.releaseDate ? item.releaseDate.slice(0, 4) : t("common.tba")}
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
  const { t } = useI18n();
  const navigate = useNavigate();
  const { url } = useSelector((state: RootState) => state.home);
  const watchedOn = entry.watchedOn?.toDate
    ? dayjs(entry.watchedOn.toDate()).format("MMM D, YYYY")
    : t("myList.unknownDate");

  return (
    <div className="diaryCard">
      <button
        type="button"
        className="diaryPoster"
        onClick={() => navigate(`/${entry.mediaType}/${entry.tmdbId}`)}
        aria-label={t("myList.openTitle", { title: entry.title })}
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
              title={t("myList.editDiary")}
              aria-label={t("myList.editDiaryFor", { title: entry.title })}
              onClick={() => onEdit(entry)}
            >
              <FaEdit aria-hidden="true" />
            </button>
            <button
              type="button"
              className="diaryDelete"
              title={t("myList.deleteDiary")}
              aria-label={t("myList.deleteDiaryFor", { title: entry.title })}
              onClick={() => onDelete(entry)}
            >
              <FaTrashAlt aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="diaryMeta">
          <span>{watchedOn}</span>
          {entry.rewatch && (
            <span className="pill">{t("myList.rewatch")}</span>
          )}
          {entry.rating != null && (
            <RatingStars value={entry.rating} size={14} showValue />
          )}
        </div>
        {entry.review ? (
          <p className="diaryReview">{entry.review}</p>
        ) : (
          <p className="diaryReview muted">{t("myList.noReviewWritten")}</p>
        )}
        {entry.containsSpoilers && (
          <span className="spoilerTag">{t("myList.spoilers")}</span>
        )}
      </div>
    </div>
  );
}

type LibraryPanelProps = {
  section?: "library" | "diary";
};

export function LibraryPanel({ section = "library" }: LibraryPanelProps) {
  const { t, tp } = useI18n();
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
        setLibraryError(t("myList.libraryLoadError"));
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
        setDiaryError(t("myList.diaryLoadError"));
        setDiaryLoading(false);
      }
    );

    return () => {
      unsubscribeLibrary();
      unsubscribeDiary();
    };
  }, [user, t]);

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
          setServiceFilterError(t("myList.streamingError"));
      })
      .finally(() => {
        if (active) setServiceFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filterSource, region, myProviders, t]);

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
      !window.confirm(t("myList.removeConfirm", { title: item.title }))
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
      setError(t("myList.updateError"));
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
      setError(t("myList.likesError"));
    }
  };

  const handleDiaryDelete = async (entry: DiaryEntry) => {
    if (!user) return;
    if (!window.confirm(t("myList.deleteDiaryConfirm"))) return;
    setError("");
    try {
      await deleteWatchEntry(user.uid, entry.id);
    } catch {
      setError(t("myList.deleteDiaryError"));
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
      setError(getErrorMessage(err, t("myList.shareCreateError")));
    } finally {
      setSharing(false);
    }
  };

  const handleRevokeShare = async () => {
    if (!user) return;
    if (!window.confirm(t("myList.shareRevokeConfirm"))) return;
    setSharing(true);
    setError("");
    try {
      await deleteShare(user.uid);
      setShareUrl("");
      setCopied(false);
    } catch {
      setError(t("myList.shareRevokeError"));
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
      setError(t("myList.copyError"));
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
              {t("myList.availableOnMyServices")}
            </button>
            {servicesActive && (
              <span className="filterRegion">
                {t("myList.region")} {regionName(region)}
              </span>
            )}
            <button
              type="button"
              className="shareBtn libraryShareBtn"
              onClick={handleShare}
              disabled={!watchlist.length || sharing}
            >
              <FaShareAlt aria-hidden="true" />
              {sharing
                ? t("common.saving")
                : shareUrl
                ? t("myList.updateSharedLink")
                : t("myList.shareWatchlist")}
            </button>
          </div>
          {showServices && (
            <MyServicesPicker onDone={() => setShowServices(false)} />
          )}
          {shareUrl && (
            <div className="sharePanel">
              <span>
                {t("myList.publicLink", {
                  count: Math.min(watchlist.length, 10),
                })}
                :
              </span>
              <a href={shareUrl} target="_blank" rel="noreferrer">
                {shareUrl}
              </a>
              <button type="button" onClick={copyShare}>
                <FaCopy aria-hidden="true" />{" "}
                {copied ? t("common.copied") : t("common.copy")}
              </button>
              <button type="button" onClick={handleRevokeShare}>
                <FaTrashAlt aria-hidden="true" /> {t("common.revoke")}
              </button>
            </div>
          )}
          {serviceFilterError && (
            <p className="myListError" role="alert">
              {serviceFilterError}
            </p>
          )}

          <div
            className="libraryTabs"
            role="tablist"
            aria-label={t("myList.libraryAria")}
          >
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
                  {t(item.labelKey)}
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
            {isDiary
              ? tp("plural.diaryEntry", count)
              : tp("plural.title", count)}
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
              ? t("myList.noMatchingTitles")
              : isDiary
              ? t("myList.diaryEmpty")
              : t("myList.nothingHere")}
          </p>
          <span>
            {servicesActive && !isDiary
              ? t("myList.noServiceTitles", { region: regionName(region) })
              : t(EMPTY_COPY[activeTab])}
          </span>
          {servicesActive && !isDiary ? (
            <button type="button" onClick={() => setOnlyMyServices(false)}>
              {t("myList.clearFilter")}
            </button>
          ) : (
            <button type="button" onClick={() => navigate("/explore/movie")}>
              {t("myList.browseMovies")}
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
