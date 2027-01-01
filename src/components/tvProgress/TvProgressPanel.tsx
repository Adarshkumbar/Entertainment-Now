import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";

import { useAuth } from "../../context/AuthContext";
import { getDayjsLocale, useI18n } from "../../i18n";
import type { MediaInput, TvProgress } from "../../types/domain";
import type { TmdbMediaDetails, TmdbSeasonDetails } from "../../types/tmdb";
import {
  episodeCode,
  fetchTvSeason,
  isEpisodeAired,
  latestAiredEpisodes,
  nextUnwatchedEpisode,
  regularSeasons,
  seasonEpisodes,
  totalEpisodeCount,
} from "../../services/tvEpisodes";
import {
  clearTvProgress,
  episodeKey,
  markEpisodesWatched,
  setEpisodeWatched,
  subscribeTvProgress,
} from "../../services/tvProgress";
import "./style.scss";

type TvProgressPanelProps = {
  media?: TmdbMediaDetails | null;
  tmdbId: number;
  loading?: boolean;
};

function TvProgressPanel({ media, tmdbId, loading = false }: TvProgressPanelProps) {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const uid = user?.uid || null;
  const mediaKey = `tv_${tmdbId}`;
  const ready = !loading && Boolean(media);

  const [progress, setProgress] = useState<TvProgress | null>(null);
  const [progressLoading, setProgressLoading] = useState(Boolean(uid));
  const [progressError, setProgressError] = useState(false);
  const [progressRetry, setProgressRetry] = useState(0);
  const [openSeason, setOpenSeason] = useState<number | null>(null);
  const [seasonData, setSeasonData] = useState<Record<number, TmdbSeasonDetails>>({});
  const [seasonErrors, setSeasonErrors] = useState<Record<number, boolean>>({});
  const [seasonLoading, setSeasonLoading] = useState<number | null>(null);
  const [seasonRetry, setSeasonRetry] = useState(0);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);

  const seasons = useMemo(() => regularSeasons(media), [media]);
  const totalEpisodes = useMemo(() => totalEpisodeCount(media), [media]);
  const watchedMap = useMemo(
    () => progress?.watchedEpisodes || {},
    [progress]
  );
  const watchedCount = progress?.watchedCount || 0;
  const nextEpisode = useMemo(
    () => nextUnwatchedEpisode(media, watchedMap),
    [media, watchedMap]
  );
  const latestAired = useMemo(() => latestAiredEpisodes(media), [media]);
  const catchUpTargets = useMemo(
    () =>
      latestAired.filter(
        (episode) =>
          !watchedMap[episodeKey(episode.seasonNumber, episode.episodeNumber)]
      ),
    [latestAired, watchedMap]
  );
  const mediaSnapshot = useMemo<MediaInput>(
    () => ({
      id: tmdbId,
      mediaType: "tv",
      title: media?.name || media?.title || "",
      poster_path: media?.poster_path || "",
      vote_average: media?.vote_average ?? null,
      first_air_date: media?.first_air_date || "",
    }),
    [media, tmdbId]
  );

  useEffect(() => {
    setSeasonData({});
    setSeasonErrors({});
    setSeasonLoading(null);
    setOpenSeason(null);
    setActionError(false);
    setBusyKey(null);
  }, [tmdbId]);

  useEffect(() => {
    if (!uid) {
      setProgress(null);
      setProgressLoading(false);
      setProgressError(false);
      return () => {};
    }
    setProgressLoading(true);
    setProgressError(false);
    return subscribeTvProgress(
      uid,
      mediaKey,
      (data) => {
        setProgress(data);
        setProgressLoading(false);
      },
      () => {
        setProgressError(true);
        setProgressLoading(false);
      }
    );
  }, [mediaKey, progressRetry, uid]);

  useEffect(() => {
    setOpenSeason((current) => {
      if (
        current != null &&
        seasons.some((season) => season.seasonNumber === current)
      ) {
        return current;
      }
      return nextEpisode?.seasonNumber ?? seasons[0]?.seasonNumber ?? null;
    });
  }, [nextEpisode?.seasonNumber, seasons]);

  useEffect(() => {
    if (openSeason == null) return () => {};
    if (seasonData[openSeason] || seasonErrors[openSeason]) return () => {};
    let active = true;
    const seasonNumber = openSeason;
    setSeasonLoading(seasonNumber);
    fetchTvSeason(tmdbId, seasonNumber)
      .then((data) => {
        if (!active) return;
        setSeasonData((prev) => ({ ...prev, [seasonNumber]: data }));
      })
      .catch(() => {
        if (!active) return;
        setSeasonErrors((prev) => ({ ...prev, [seasonNumber]: true }));
      })
      .finally(() => {
        if (!active) return;
        setSeasonLoading((prev) => (prev === seasonNumber ? null : prev));
      });
    return () => {
      active = false;
    };
  }, [openSeason, seasonData, seasonErrors, seasonRetry, tmdbId]);

  const formatAirDate = (date: string) =>
    dayjs(date).locale(getDayjsLocale(locale)).format("MMM D, YYYY");

  const runAction = async (key: string, work: () => Promise<void>) => {
    if (!uid) {
      navigate("/login");
      return;
    }
    setBusyKey(key);
    setActionError(false);
    try {
      await work();
    } catch {
      setActionError(true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleEpisode = (
    seasonNumber: number,
    episodeNumber: number,
    watched: boolean
  ) => {
    runAction(`ep-${seasonNumber}-${episodeNumber}`, () =>
      setEpisodeWatched(uid, mediaSnapshot, seasonNumber, episodeNumber, watched)
    );
  };

  const handleMarkNext = () => {
    if (!nextEpisode) return;
    runAction("next", () =>
      setEpisodeWatched(
        uid,
        mediaSnapshot,
        nextEpisode.seasonNumber,
        nextEpisode.episodeNumber,
        true
      )
    );
  };

  const handleCatchUp = () => {
    if (!catchUpTargets.length) return;
    runAction("catchup", () =>
      markEpisodesWatched(uid, mediaSnapshot, catchUpTargets, true)
    );
  };

  const handleReset = () => {
    if (!uid) {
      navigate("/login");
      return;
    }
    if (!window.confirm(t("tvProgress.resetConfirm"))) return;
    runAction("reset", () => clearTvProgress(uid, mediaKey));
  };

  const retrySeason = (seasonNumber: number) => {
    setSeasonErrors((prev) => {
      const next = { ...prev };
      delete next[seasonNumber];
      return next;
    });
    setSeasonRetry((value) => value + 1);
  };

  const seasonWatchedCount = (seasonNumber: number, episodeCount: number) => {
    let count = 0;
    for (let episodeNumber = 1; episodeNumber <= episodeCount; episodeNumber += 1) {
      if (watchedMap[episodeKey(seasonNumber, episodeNumber)]) count += 1;
    }
    return count;
  };

  if (!ready || !media) {
    return (
      <section className="tvProgress" aria-label={t("tvProgress.heading")}>
        <div className="tvProgressHeader">
          <h2>{t("tvProgress.heading")}</h2>
        </div>
        <div className="tvProgressSkeleton">
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      </section>
    );
  }

  const progressPercent =
    totalEpisodes > 0
      ? Math.min(100, Math.round((watchedCount / totalEpisodes) * 100))
      : 0;
  const displayedWatched = Math.min(watchedCount, totalEpisodes);

  return (
    <section className="tvProgress" aria-label={t("tvProgress.heading")}>
      <div className="tvProgressHeader">
        <div>
          <h2>{t("tvProgress.heading")}</h2>
          {totalEpisodes > 0 && (
            <p>
              {t("tvProgress.progressSummary", {
                watched: displayedWatched,
                total: totalEpisodes,
              })}
            </p>
          )}
        </div>
        {uid && (progress?.watchedCount ?? 0) > 0 && (
          <button
            type="button"
            className="tvProgressReset"
            onClick={handleReset}
            disabled={busyKey !== null}
          >
            {t("tvProgress.reset")}
          </button>
        )}
      </div>

      {totalEpisodes > 0 && (
        <div
          className="tvProgressBar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalEpisodes}
          aria-valuenow={displayedWatched}
        >
          <span style={{ width: `${progressPercent}%` }} />
        </div>
      )}

      {!uid ? (
        <div className="tvProgressSignIn">
          <p>{t("tvProgress.signInPrompt")}</p>
          <button type="button" onClick={() => navigate("/login")}>
            {t("common.signIn")}
          </button>
        </div>
      ) : progressLoading ? (
        <p className="tvProgressMessage">{t("common.loading")}</p>
      ) : progressError ? (
        <div className="tvProgressError">
          <p>{t("tvProgress.loadError")}</p>
          <button
            type="button"
            onClick={() => setProgressRetry((value) => value + 1)}
          >
            {t("common.tryAgain")}
          </button>
        </div>
      ) : (
        <>
          {seasons.length === 0 && totalEpisodes === 0 ? (
            <p className="tvProgressMessage">{t("tvProgress.noEpisodes")}</p>
          ) : (
            <>
              {nextEpisode ? (
                <div className="tvProgressActions">
                  <span>
                    {t("tvProgress.nextUp", {
                      code: episodeCode(
                        nextEpisode.seasonNumber,
                        nextEpisode.episodeNumber
                      ),
                    })}
                  </span>
                  <button
                    type="button"
                    className="tvProgressPrimary"
                    onClick={handleMarkNext}
                    disabled={busyKey !== null}
                  >
                    {busyKey === "next"
                      ? t("common.saving")
                      : t("tvProgress.markNext", {
                          code: episodeCode(
                            nextEpisode.seasonNumber,
                            nextEpisode.episodeNumber
                          ),
                        })}
                  </button>
                  {catchUpTargets.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCatchUp}
                      disabled={busyKey !== null}
                    >
                      {busyKey === "catchup"
                        ? t("tvProgress.catchingUp")
                        : t("tvProgress.catchUp", {
                            count: catchUpTargets.length,
                          })}
                    </button>
                  )}
                </div>
              ) : totalEpisodes > 0 ? (
                <p className="tvProgressMessage">{t("tvProgress.allCaughtUp")}</p>
              ) : null}

              {actionError && (
                <p className="tvProgressError" role="alert">
                  {t("tvProgress.actionError")}
                </p>
              )}

              <div className="tvSeasonList">
                {seasons.map((seasonInfo) => {
                  const seasonNumber = seasonInfo.seasonNumber;
                  const isOpen = openSeason === seasonNumber;
                  const watchedInSeason = seasonWatchedCount(
                    seasonNumber,
                    seasonInfo.episodeCount
                  );
                  const seasonDetails = seasonData[seasonNumber];
                  const episodes = seasonDetails
                    ? seasonEpisodes(seasonDetails, seasonNumber)
                    : [];
                  const isSeasonLoading = seasonLoading === seasonNumber;
                  const seasonError = Boolean(seasonErrors[seasonNumber]);
                  return (
                    <div
                      className={`tvSeason ${isOpen ? "isOpen" : ""}`}
                      key={seasonNumber}
                    >
                      <button
                        type="button"
                        className="tvSeasonToggle"
                        aria-expanded={isOpen}
                        onClick={() =>
                          setOpenSeason(isOpen ? null : seasonNumber)
                        }
                      >
                        <span className="tvSeasonTitle">
                          {seasonDetails?.name ||
                            seasonInfo.name ||
                            t("tvProgress.season", { number: seasonNumber })}
                        </span>
                        <span className="tvSeasonMeta">
                          {t("tvProgress.seasonProgress", {
                            watched: watchedInSeason,
                            total: seasonInfo.episodeCount,
                          })}
                        </span>
                        <span className="tvSeasonChevron" aria-hidden="true">
                          {isOpen ? "−" : "+"}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="tvSeasonBody">
                          {isSeasonLoading ? (
                            <p className="tvProgressMessage">
                              {t("common.loading")}
                            </p>
                          ) : seasonError ? (
                            <div className="tvProgressError">
                              <p>{t("tvProgress.loadSeasonError")}</p>
                              <button
                                type="button"
                                onClick={() => retrySeason(seasonNumber)}
                              >
                                {t("common.tryAgain")}
                              </button>
                            </div>
                          ) : !seasonDetails || episodes.length === 0 ? (
                            <p className="tvProgressMessage">
                              {t("tvProgress.seasonEpisodesEmpty")}
                            </p>
                          ) : (
                            <ul className="tvEpisodeList">
                              {episodes.map((episode) => {
                                const code = episodeCode(
                                  episode.seasonNumber,
                                  episode.episodeNumber
                                );
                                const key = episodeKey(
                                  episode.seasonNumber,
                                  episode.episodeNumber
                                );
                                const checked = Boolean(watchedMap[key]);
                                const aired = isEpisodeAired(episode, media);
                                const episodeBusy =
                                  busyKey ===
                                  `ep-${episode.seasonNumber}-${episode.episodeNumber}`;
                                return (
                                  <li
                                    className={`tvEpisode ${
                                      checked ? "isWatched" : ""
                                    }`}
                                    key={key}
                                  >
                                    <label>
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        disabled={
                                          busyKey !== null ||
                                          (!aired && !checked)
                                        }
                                        onChange={(event) =>
                                          handleToggleEpisode(
                                            episode.seasonNumber,
                                            episode.episodeNumber,
                                            event.target.checked
                                          )
                                        }
                                      />
                                      <span className="tvEpisodeCode">
                                        {code}
                                      </span>
                                      <span className="tvEpisodeName">
                                        {episode.name ||
                                          t("tvProgress.untitledEpisode")}
                                      </span>
                                      <span className="tvEpisodeAir">
                                        {episodeBusy
                                          ? t("common.saving")
                                          : !aired
                                          ? t("tvProgress.upcoming")
                                          : episode.airDate
                                          ? formatAirDate(episode.airDate)
                                          : t("common.tba")}
                                      </span>
                                    </label>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

export default TvProgressPanel;
