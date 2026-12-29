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
import PosterFallback from "../../assets/no-poster.png";
import { useAuth } from "../../context/AuthContext";
import { itemKey } from "../../services/media";
import {
  buildStats,
  fetchTitleDetailsMap,
  getStatsYears,
  subscribeStatsData,
  uniqueMediaKeys,
} from "../../services/stats";
import type { StatsData, TitleDetails } from "../../services/stats";
import type { ApiConfigurationUrls } from "../../store/homeSlice";
import type { RootState } from "../../store/store";

type BarListItem = {
  label?: string;
  name?: string;
  count: number;
  percent?: number;
};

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
  const { user } = useAuth();
  const { url } = useSelector((state: RootState) => state.home);
  const navigate = useNavigate();

  const [data, setData] = useState<StatsData>({ library: [], diary: [] });
  const [details, setDetails] = useState<Record<string, TitleDetails>>({});
  const [loading, setLoading] = useState(true);
  const [enriching, setEnriching] = useState(false);
  const [error, setError] = useState("");
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    if (!user?.uid) return undefined;
    setLoading(true);
    setError("");
    return subscribeStatsData(
      user.uid,
      (next) => {
        setData(next);
        setLoading(false);
      },
      () => {
        setError("Could not load your stats. Please try again.");
        setLoading(false);
      }
    );
  }, [user?.uid]);

  const mediaItems = useMemo(
    () => uniqueMediaKeys(data.library, data.diary),
    [data.library, data.diary]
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
  }, [mediaItems]);

  const years = useMemo(
    () => getStatsYears(data.library, data.diary),
    [data.library, data.diary]
  );

  const stats = useMemo(
    () =>
      buildStats({
        library: data.library,
        diary: data.diary,
        details,
        year,
      }),
    [data.library, data.diary, details, year]
  );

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
              <p>Sign in to see your stats.</p>
              <button type="button" onClick={() => navigate("/login")}>
                Sign in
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
              <h1>Your Stats</h1>
              <p className="account">
                {year == null
                  ? "A private look at everything you have watched."
                  : `Your private ${year} recap.`}
              </p>
            </div>
            <div className="statsYears" role="tablist" aria-label="Stats period">
              <button
                type="button"
                role="tab"
                aria-selected={year === null}
                className={`tabBtn ${year === null ? "isActive" : ""}`}
                onClick={() => setYear(null)}
              >
                All time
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
          </div>

          {error && (
            <p className="myListError" role="alert">
              {error}
            </p>
          )}

          {loading ? (
            <Spinner />
          ) : !stats.hasData ? (
            <div className="emptyState">
              <p>No stats yet.</p>
              <span>
                Save a title or log a watch to start building your history.
              </span>
              <button type="button" onClick={() => navigate("/explore/movie")}>
                Browse movies
              </button>
            </div>
          ) : (
            <>
              {enriching && (
                <p className="statsEnriching">Loading genres and runtime…</p>
              )}

              <div className="metricsGrid">
                <MetricCard
                  icon={<FaFilm aria-hidden="true" />}
                  label={year == null ? "Watches logged" : "Watches"}
                  value={stats.watches}
                  note={stats.undatedCount
                    ? `${stats.undatedCount} undated omitted`
                    : null}
                />
                <MetricCard
                  icon={<FaClock aria-hidden="true" />}
                  label={stats.hoursEstimated ? "Hours (est.)" : "Hours"}
                  value={stats.hours == null ? "—" : stats.hours}
                  note={
                    stats.hoursEstimated
                      ? "TV estimated at 10 episodes per log"
                      : null
                  }
                />
                <MetricCard
                  icon={<FaStar aria-hidden="true" />}
                  label="Average rating"
                  value={stats.averageRating == null ? "—" : stats.averageRating}
                  note={`${stats.ratedCount} rated`}
                />
                <MetricCard
                  icon={<FaTv aria-hidden="true" />}
                  label="Unique titles"
                  value={stats.uniqueTitles}
                  note={`${stats.movieCount} movies · ${stats.showCount} shows`}
                />
                <MetricCard
                  icon={<FaHeart aria-hidden="true" />}
                  label="Rewatches"
                  value={stats.rewatchCount}
                />
                <MetricCard
                  icon={<FaFire aria-hidden="true" />}
                  label="Longest streak"
                  value={`${stats.longestStreak} ${
                    stats.longestStreak === 1 ? "day" : "days"
                  }`}
                  note={
                    year == null && stats.currentStreak
                      ? `${stats.currentStreak} day current streak`
                      : null
                  }
                />
              </div>

              {year == null && (
                <section className="reviewCallout">
                  <div>
                    <span className="privateTag">
                      <FaLock aria-hidden="true" /> Private
                    </span>
                    <h2>Year in Review</h2>
                    <p>
                      Your annual highlights unlock after 10 dated watch logs —
                      just like Letterboxd. Pick a year to see how close you are
                      or open your recap.
                    </p>
                  </div>
                  <div className="reviewYearPills">
                    {years.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setYear(value)}
                      >
                        {value}
                        <span>{yearLogCounts[value] || 0} logs</span>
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
                        <FaLock aria-hidden="true" /> Private · only you can see
                        this
                      </span>
                      <h2>
                        Your {year} in Review
                      </h2>
                    </div>
                    <button
                      type="button"
                      className="visibilityBtn"
                      onClick={() => setYear(null)}
                    >
                      All-time stats
                    </button>
                  </div>

                  {!stats.yearInReview.eligible ? (
                    <div className="reviewLocked">
                      <FaTrophy aria-hidden="true" />
                      <p>
                        {stats.yearInReview.datedLogs} of{" "}
                        {stats.yearInReview.minLogs} dated logs — log{" "}
                        {stats.yearInReview.minLogs -
                          stats.yearInReview.datedLogs}{" "}
                        more to unlock your {year} review.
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
                          <strong>{stats.watches}</strong> watches ·{" "}
                          {stats.uniqueTitles} titles
                        </span>
                        <span>
                          <strong>
                            {stats.hours == null ? "—" : `${stats.hours}h`}
                          </strong>{" "}
                          {stats.hoursEstimated ? "estimated" : "watched"}
                        </span>
                        <span>
                          <strong>
                            {stats.averageRating == null
                              ? "—"
                              : `${stats.averageRating}/10`}
                          </strong>{" "}
                          average rating
                        </span>
                        {stats.busiestMonth && (
                          <span>
                            Busiest month:{" "}
                            <strong>{stats.busiestMonth.label}</strong> (
                            {stats.busiestMonth.count})
                          </span>
                        )}
                        {stats.genres[0] && (
                          <span>
                            Top genre: <strong>{stats.genres[0].name}</strong>
                          </span>
                        )}
                        {stats.mostWatched && (
                          <span>
                            Most watched:{" "}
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
                          <h3>Your top {stats.topTitles.length} of {year}</h3>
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
                    Activity by month
                    {year == null ? " (all years combined)" : ""}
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
                    <p className="statsMuted">No dated watches in this period.</p>
                  )}
                </div>

                <BarList
                  title="Top genres"
                  items={stats.genres}
                  emptyText="Genres appear once TMDB details load and you log watches."
                />
                <BarList
                  title="Release decades"
                  items={stats.decades}
                  emptyText="No release dates available yet."
                />
                <BarList
                  title="Rating distribution"
                  items={stats.histogram.filter((item) => item.count > 0)}
                  emptyText="Rate titles to see your rating spread."
                />
              </div>

              {year == null && (
                <div className="librarySummary">
                  <h3>Library snapshot</h3>
                  <div className="libraryChips">
                    <span>Watchlist: {stats.watchlist}</span>
                    <span>Watching: {stats.statusCounts.watching}</span>
                    <span>Watched: {stats.statusCounts.watched}</span>
                    <span>Dropped: {stats.statusCounts.dropped}</span>
                    <span>Favorites: {stats.favorites}</span>
                    <span>Reviews: {stats.reviewCount}</span>
                  </div>
                  <button
                    type="button"
                    className="visibilityBtn"
                    onClick={() => navigate("/lists?tab=library")}
                  >
                    Open My Library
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
