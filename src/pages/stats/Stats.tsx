import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import dayjs from "dayjs";
import {
  FaClock,
  FaFilm,
  FaFire,
  FaHeart,
  FaLock,
  FaStar,
  FaTv,
  FaTrophy,
} from "react-icons/fa";

import "../myList/mylist.scss";
import "./style.scss";

import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import Img from "../../components/lazyLoadImage/Img";
import Spinner from "../../components/spinner/Spinner";
import ReleaseCalendarPanel from "../../components/releaseCalendar/ReleaseCalendarPanel";
import PosterFallback from "../../assets/no-poster.png";
import { useAuth } from "../../context/AuthContext";
import { itemKey } from "../../services/media";
import { addWatchEntry } from "../../services/reviews";
import {
  buildStats,
  fetchTitleDetailsMap,
  getStatsYears,
  subscribeStatsData,
  uniqueMediaKeys,
} from "../../services/stats";
import type {
  StatsData,
  StatsMediaFilter,
  TitleDetails,
} from "../../services/stats";
import type { LibraryEntry } from "../../types/domain";
import type { ApiConfigurationUrls } from "../../store/homeSlice";
import type { RootState } from "../../store/store";
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";

type BarListItem = {
  label?: string;
  name?: string;
  count: number;
  percent?: number;
};

const MEDIA_FILTERS: { key: StatsMediaFilter; labelKey: TranslationKey }[] = [
  { key: "all", labelKey: "stats.filterAll" },
  { key: "movie", labelKey: "stats.filterMovies" },
  { key: "tv", labelKey: "stats.filterTv" },
];

const formatDate = (value: number | null | undefined) =>
  value ? dayjs(value).format("MMM D, YYYY") : "";

const posterFor = (
  item: { posterPath: string },
  url: ApiConfigurationUrls | undefined
) =>
  item.posterPath && url?.poster
    ? url.poster + item.posterPath
    : PosterFallback;

type MetricCardProps = {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  note?: string | null;
};

const MetricCard = ({ icon, label, value, note }: MetricCardProps) => (
  <div className="metricCard">
    <div className="metricIcon">{icon}</div>
    <div className="metricBody">
      <span className="metricValue">{value}</span>
      <span className="metricLabel">{label}</span>
      {note && <span className="metricNote">{note}</span>}
    </div>
  </div>
);

type BarListProps = {
  title: string;
  items: BarListItem[];
  emptyText: string;
};

const BarList = ({ title, items, emptyText }: BarListProps) => {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <div className="statsPanel">
      <h3>{title}</h3>
      {items.length ? (
        <div className="barList">
          {items.map((item) => (
            <div className="barRow" key={item.label || item.name}>
              <div className="barMeta">
                <span>{item.label || item.name}</span>
                <span>
                  {item.count}
                  {item.percent != null ? ` · ${item.percent}%` : ""}
                </span>
              </div>
              <div className="barTrack">
                <div
                  className="barFill"
                  style={{ width: `${Math.max(4, (item.count / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="statsMuted">{emptyText}</p>
      )}
    </div>
  );
};

export default function Stats() {
  const { t, tp, locale } = useI18n();
  const { user } = useAuth();
  const { url } = useSelector((state: RootState) => state.home);
  const navigate = useNavigate();

  const [data, setData] = useState<StatsData>({
    library: [],
    diary: [],
    tvProgress: [],
  });
  const [details, setDetails] = useState<Record<string, TitleDetails>>({});
  const [loading, setLoading] = useState(true);
  const [enriching, setEnriching] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const error = errorKey ? t(errorKey) : "";
  const [year, setYear] = useState<number | null>(null);
  const [view, setView] = useState<"overview" | "calendar">("overview");
  const [mediaFilter, setMediaFilter] = useState<StatsMediaFilter>("all");
  const [markingMovie, setMarkingMovie] = useState<string | null>(null);
  const [markMovieError, setMarkMovieError] = useState(false);

  useEffect(() => {
    if (!user?.uid) return undefined;
    setLoading(true);
    setErrorKey(null);
    return subscribeStatsData(
      user.uid,
      (next) => {
        setData(next);
        setLoading(false);
      },
      () => {
        setErrorKey("stats.loadError");
        setLoading(false);
      }
    );
  }, [user?.uid]);

  const mediaItems = useMemo(
    () =>
      uniqueMediaKeys([...data.library, ...data.tvProgress], data.diary),
    [data.library, data.diary, data.tvProgress]
  );

  useEffect(() => {
    if (!mediaItems.length) {
      setDetails({});
      setEnriching(false);
      return undefined;
    }
    let active = true;
    setEnriching(true);
    fetchTitleDetailsMap(mediaItems)
      .then((cache) => {
        if (!active) return;
        const selected: Record<string, TitleDetails> = {};
        mediaItems.forEach((item) => {
          const key = itemKey(item.mediaType, item.tmdbId);
          const value = cache.get(key);
          if (value) selected[key] = value;
        });
        setDetails(selected);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setEnriching(false);
      });
    return () => {
      active = false;
    };
  }, [mediaItems, locale]);

  const years = useMemo(
    () => getStatsYears(data.library, data.diary),
    [data.library, data.diary]
  );

  const stats = useMemo(
    () =>
      buildStats({
        library: data.library,
        diary: data.diary,
        tvProgress: data.tvProgress,
        details,
        year,
        locale,
        mediaFilter,
      }),
    [data.library, data.diary, data.tvProgress, details, year, locale, mediaFilter]
  );

  const unwatchedMovies = useMemo(
    () =>
      data.library
        .filter(
          (entry) =>
            entry.mediaType === "movie" && entry.status !== "watched"
        )
        .sort((a, b) => a.title.localeCompare(b.title)),
    [data.library]
  );

  const handleMarkMovieWatched = async (entry: LibraryEntry) => {
    if (!user) return;
    setMarkingMovie(entry.id);
    setMarkMovieError(false);
    try {
      await addWatchEntry(
        user.uid,
        user,
        {
          id: entry.tmdbId,
          mediaType: entry.mediaType,
          title: entry.title,
          poster_path: entry.posterPath,
          vote_average: entry.voteAverage,
          release_date: entry.releaseDate,
        },
        { watchedOn: new Date() }
      );
    } catch {
      setMarkMovieError(true);
    } finally {
      setMarkingMovie(null);
    }
  };

  const yearLogCounts = useMemo<Record<number, number>>(() => {
    const counts: Record<number, number> = {};
    data.diary.forEach((entry) => {
      const watched = entry?.watchedOn?.toMillis?.();
      if (!watched) return;
      const y = dayjs(watched).year();
      counts[y] = (counts[y] || 0) + 1;
    });
    return counts;
  }, [data.diary]);

  if (!user) {
    return (
      <>
        <Header />
        <div className="myListPage statsPage">
          <ContentWrapper>
            <div className="emptyState">
              <p>{t("stats.signInTitle")}</p>
              <button type="button" onClick={() => navigate("/login")}>
                {t("common.signIn")}
              </button>
            </div>
          </ContentWrapper>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <div className="myListPage statsPage">
        <ContentWrapper>
          <div className="myListHeader">
            <div>
              <h1>{t("stats.title")}</h1>
              <p className="account">
                {view === "calendar"
                  ? t("calendar.subtitle")
                  : year == null
                  ? t("stats.subtitle")
                  : t("stats.yearRecap", { year })}
              </p>
            </div>
            {view === "overview" && (
              <div
                className="statsYears"
                role="tablist"
                aria-label={t("stats.periodAria")}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={year === null}
                  className={`tabBtn ${year === null ? "isActive" : ""}`}
                  onClick={() => setYear(null)}
                >
                  {t("stats.allTime")}
                </button>
                {years.map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={year === value}
                    className={`tabBtn ${year === value ? "isActive" : ""}`}
                    onClick={() => setYear(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            className="statsViewTabs"
            role="tablist"
            aria-label={t("stats.viewAria")}
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === "overview"}
              className={`tabBtn ${view === "overview" ? "isActive" : ""}`}
              onClick={() => setView("overview")}
            >
              {t("stats.viewOverview")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "calendar"}
              className={`tabBtn ${view === "calendar" ? "isActive" : ""}`}
              onClick={() => setView("calendar")}
            >
              {t("stats.viewCalendar")}
            </button>
          </div>

          {view === "overview" && (
            <div
              className="statsMediaFilters"
              role="group"
              aria-label={t("stats.mediaFilterAria")}
            >
              {MEDIA_FILTERS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`tabBtn ${
                    mediaFilter === item.key ? "isActive" : ""
                  }`}
                  aria-pressed={mediaFilter === item.key}
                  onClick={() => setMediaFilter(item.key)}
                >
                  {t(item.labelKey)}
                </button>
              ))}
            </div>
          )}

          {error && (
            <p className="myListError" role="alert">
              {error}
            </p>
          )}

          {view === "calendar" ? (
            loading ? (
              <Spinner />
            ) : error ? null : (
              <ReleaseCalendarPanel library={data.library} loading={loading} />
            )
          ) : loading ? (
            <Spinner />
          ) : !stats.hasData ? (
            <div className="emptyState">
              <p>{t("stats.noStats")}</p>
              <span>{t("stats.noStatsBody")}</span>
              <button type="button" onClick={() => navigate("/explore/movie")}>
                {t("reviews.browseMovies")}
              </button>
            </div>
          ) : (
            <>
              {enriching && (
                <p className="statsEnriching">{t("stats.loadingDetails")}</p>
              )}

              <div className="metricsGrid">
                <MetricCard
                  icon={<FaFilm aria-hidden="true" />}
                  label={
                    year == null
                      ? t("stats.watchesLogged")
                      : t("stats.watches")
                  }
                  value={stats.watches}
                  note={
                    stats.undatedCount
                      ? t("stats.undatedOmitted", {
                          count: stats.undatedCount,
                        })
                      : null
                  }
                />
                <MetricCard
                  icon={<FaClock aria-hidden="true" />}
                  label={
                    stats.hoursEstimated
                      ? t("stats.hoursEst")
                      : t("stats.hours")
                  }
                  value={
                    stats.hours == null
                      ? "—"
                      : t("stats.hoursShort", { hours: stats.hours })
                  }
                  note={
                    stats.trackedEpisodes > 0
                      ? stats.hoursEstimated
                        ? t("stats.tvEpisodeEstimateMixed")
                        : t("stats.tvEpisodeHours")
                      : stats.hoursEstimated
                      ? t("stats.tvEstimate")
                      : null
                  }
                />
                <MetricCard
                  icon={<FaStar aria-hidden="true" />}
                  label={t("stats.averageRating")}
                  value={stats.averageRating == null ? "—" : stats.averageRating}
                  note={t("stats.rated", { count: stats.ratedCount })}
                />
                <MetricCard
                  icon={<FaTv aria-hidden="true" />}
                  label={t("stats.uniqueTitles")}
                  value={stats.uniqueTitles}
                  note={t("stats.moviesShows", {
                    movies: stats.movieCount,
                    shows: stats.showCount,
                  })}
                />
                <MetricCard
                  icon={<FaHeart aria-hidden="true" />}
                  label={t("stats.rewatches")}
                  value={stats.rewatchCount}
                />
                <MetricCard
                  icon={<FaFire aria-hidden="true" />}
                  label={t("stats.longestStreak")}
                  value={tp("plural.day", stats.longestStreak)}
                  note={
                    year == null && stats.currentStreak
                      ? tp("plural.currentStreak", stats.currentStreak)
                      : null
                  }
                />
              </div>

              {stats.trackedEpisodes > 0 && (
                <p className="statsTrackedNote">
                  {t("stats.trackedEpisodes", {
                    count: stats.trackedEpisodes,
                  })}
                </p>
              )}

              {year == null && mediaFilter !== "tv" && (
                <section className="movieWatchSection">
                  <div className="movieWatchHeader">
                    <div>
                      <h3>{t("stats.markMoviesWatched")}</h3>
                      <p>{t("stats.markMoviesWatchedHint")}</p>
                    </div>
                  </div>
                  {markMovieError && (
                    <p className="myListError" role="alert">
                      {t("stats.markWatchedError")}
                    </p>
                  )}
                  {unwatchedMovies.length === 0 ? (
                    <p className="statsMuted">
                      {t("stats.noMoviesToMark")}
                    </p>
                  ) : (
                    <ul className="movieWatchList">
                      {unwatchedMovies.map((entry) => (
                        <li className="movieWatchItem" key={entry.id}>
                          <Img
                            className="movieWatchPoster"
                            src={posterFor(entry, url)}
                            alt={entry.title}
                          />
                          <div className="movieWatchInfo">
                            <strong>{entry.title}</strong>
                            {entry.releaseDate && (
                              <span>{entry.releaseDate.slice(0, 4)}</span>
                            )}
                          </div>
                          <button
                            type="button"
                            className="visibilityBtn"
                            onClick={() => handleMarkMovieWatched(entry)}
                            disabled={markingMovie !== null}
                          >
                            {markingMovie === entry.id
                              ? t("stats.markingWatched")
                              : t("stats.markWatched")}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {year == null && (
                <section className="reviewCallout">
                  <div>
                    <span className="privateTag">
                      <FaLock aria-hidden="true" /> {t("stats.private")}
                    </span>
                    <h2>{t("stats.yearInReview")}</h2>
                    <p>{t("stats.yearInReviewBody")}</p>
                  </div>
                  <div className="reviewYearPills">
                    {years.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setYear(value)}
                      >
                        {value}
                        <span>
                          {tp("plural.log", yearLogCounts[value] || 0)}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {year != null && (
                <section className="yearReview">
                  <div className="yearReviewHeader">
                    <div>
                      <span className="privateTag">
                        <FaLock aria-hidden="true" />{" "}
                        {t("stats.privateOnlyYou")}
                      </span>
                      <h2>{t("stats.yearReviewTitle", { year })}</h2>
                    </div>
                    <button
                      type="button"
                      className="visibilityBtn"
                      onClick={() => setYear(null)}
                    >
                      {t("stats.allTimeStats")}
                    </button>
                  </div>

                  {!stats.yearInReview.eligible ? (
                    <div className="reviewLocked">
                      <FaTrophy aria-hidden="true" />
                      <p>
                        {t("stats.unlockProgress", {
                          dated: stats.yearInReview.datedLogs,
                          total: stats.yearInReview.minLogs,
                          remaining:
                            stats.yearInReview.minLogs -
                            stats.yearInReview.datedLogs,
                          year,
                        })}
                      </p>
                      <div className="unlockTrack">
                        <div
                          className="unlockFill"
                          style={{
                            width: `${Math.min(
                              100,
                              (stats.yearInReview.datedLogs /
                                stats.yearInReview.minLogs) *
                                100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="reviewHighlights">
                        <span>
                          {tp("plural.watch", stats.watches)} ·{" "}
                          {tp("plural.title", stats.uniqueTitles)}
                        </span>
                        <span>
                          <strong>
                            {stats.hours == null
                              ? "—"
                              : t("stats.hoursShort", { hours: stats.hours })}
                          </strong>{" "}
                          {stats.hoursEstimated
                            ? t("stats.estimated")
                            : t("stats.watched")}
                        </span>
                        <span>
                          <strong>
                            {stats.averageRating == null
                              ? "—"
                              : `${stats.averageRating}/10`}
                          </strong>{" "}
                          {t("stats.averageRatingLower")}
                        </span>
                        {stats.busiestMonth && (
                          <span>
                            {t("stats.busiestMonth")}{" "}
                            <strong>{stats.busiestMonth.label}</strong> (
                            {stats.busiestMonth.count})
                          </span>
                        )}
                        {stats.genres[0] && (
                          <span>
                            {t("stats.topGenre")}{" "}
                            <strong>{stats.genres[0].name}</strong>
                          </span>
                        )}
                        {stats.mostWatched && (
                          <span>
                            {t("stats.mostWatched")}{" "}
                            <strong>{stats.mostWatched.title}</strong> (
                            {stats.mostWatched.count}×)
                          </span>
                        )}
                        {stats.firstWatch && stats.lastWatch && (
                          <span>
                            {formatDate(stats.firstWatch.date)} →{" "}
                            {formatDate(stats.lastWatch.date)}
                          </span>
                        )}
                      </div>

                      {stats.topTitles.length > 0 && (
                        <div className="topTitles">
                          <h3>
                            {t("stats.topTitlesOfYear", {
                              count: stats.topTitles.length,
                              year,
                            })}
                          </h3>
                          <div className="topTitlesGrid">
                            {stats.topTitles.map((item, index) => (
                              <button
                                type="button"
                                className="topTitleCard"
                                key={item.key}
                                onClick={() =>
                                  navigate(`/${item.mediaType}/${item.tmdbId}`)
                                }
                              >
                                <span className="topRank">{index + 1}</span>
                                <Img
                                  src={posterFor(item, url)}
                                  alt={item.title}
                                />
                                <span className="topInfo">
                                  <strong>{item.title}</strong>
                                  <span>{item.rating}/10</span>
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}

              <div className="statsPanels">
                <div className="statsPanel">
                  <h3>
                    {t("stats.activityByMonth")}
                    {year == null ? ` ${t("stats.allYearsCombined")}` : ""}
                  </h3>
                  {stats.watches ? (
                    <div className="monthChart">
                      {stats.monthCounts.map((month) => {
                        const max = Math.max(
                          1,
                          ...stats.monthCounts.map((m) => m.count)
                        );
                        return (
                          <div className="monthBar" key={month.label}>
                            <div className="monthTrack">
                              <div
                                className="monthFill"
                                style={{
                                  height: `${Math.max(
                                    month.count ? 8 : 2,
                                    (month.count / max) * 100
                                  )}%`,
                                }}
                              />
                            </div>
                            <span className="monthCount">{month.count || ""}</span>
                            <span className="monthLabel">{month.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="statsMuted">
                      {t("stats.noDatedWatches")}
                    </p>
                  )}
                </div>

                <BarList
                  title={t("stats.topGenres")}
                  items={stats.genres}
                  emptyText={t("stats.topGenresHint")}
                />
                <BarList
                  title={t("stats.releaseDecades")}
                  items={stats.decades.map((item) =>
                    item.label === "Unknown"
                      ? { ...item, label: t("stats.unknownDecade") }
                      : item
                  )}
                  emptyText={t("stats.releaseDecadesHint")}
                />
                <BarList
                  title={t("stats.ratingDistribution")}
                  items={stats.histogram.filter((item) => item.count > 0)}
                  emptyText={t("stats.ratingDistributionHint")}
                />
              </div>

              {year == null && (
                <div className="librarySummary">
                  <h3>{t("stats.librarySnapshot")}</h3>
                  <div className="libraryChips">
                    <span>
                      {t("stats.watchlistLabel")} {stats.watchlist}
                    </span>
                    <span>
                      {t("stats.watchingLabel")} {stats.statusCounts.watching}
                    </span>
                    <span>
                      {t("stats.watchedLabel")} {stats.statusCounts.watched}
                    </span>
                    <span>
                      {t("stats.droppedLabel")} {stats.statusCounts.dropped}
                    </span>
                    <span>
                      {t("stats.favoritesLabel")} {stats.favorites}
                    </span>
                    <span>
                      {t("stats.reviewsLabel")} {stats.reviewCount}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="visibilityBtn"
                    onClick={() => navigate("/lists?tab=library")}
                  >
                    {t("stats.openMyLibrary")}
                  </button>
                </div>
              )}
            </>
          )}
        </ContentWrapper>
      </div>
      <Footer />
    </>
  );
}
