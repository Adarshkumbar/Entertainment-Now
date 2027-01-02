import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { FaCalendarAlt, FaDownload } from "react-icons/fa";

import "./style.scss";

import { getDayjsLocale, useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";
import type { LibraryEntry } from "../../types/domain";
import {
  buildCalendarIcs,
  buildReleaseCalendar,
  type ReleaseCalendarEvent,
} from "../../services/releaseCalendar";
import { episodeCode } from "../../services/tvEpisodes";

type CalendarFilter = "all" | "tv" | "movie";

const FILTERS: { key: CalendarFilter; labelKey: TranslationKey }[] = [
  { key: "all", labelKey: "calendar.filterAll" },
  { key: "tv", labelKey: "calendar.filterTv" },
  { key: "movie", labelKey: "calendar.filterMovies" },
];

type ReleaseCalendarPanelProps = {
  library: readonly LibraryEntry[];
  loading?: boolean;
};

function ReleaseCalendarPanel({
  library,
  loading: libraryLoading = false,
}: ReleaseCalendarPanelProps) {
  const { t, locale } = useI18n();
  const [events, setEvents] = useState<ReleaseCalendarEvent[]>([]);
  const [failedTvShows, setFailedTvShows] = useState(0);
  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState(false);
  const [buildRetry, setBuildRetry] = useState(0);
  const [filter, setFilter] = useState<CalendarFilter>("all");

  useEffect(() => {
    let active = true;
    setBuilding(true);
    setBuildError(false);
    buildReleaseCalendar(library)
      .then((result) => {
        if (!active) return;
        setEvents(result.events);
        setFailedTvShows(result.failedTvShows);
      })
      .catch(() => {
        if (!active) return;
        setBuildError(true);
      })
      .finally(() => {
        if (active) setBuilding(false);
      });
    return () => {
      active = false;
    };
  }, [buildRetry, library, locale]);

  const filteredEvents = useMemo(
    () =>
      events.filter((event) => filter === "all" || event.mediaType === filter),
    [events, filter]
  );
  const datedEvents = useMemo(
    () => filteredEvents.filter((event) => Boolean(event.date)),
    [filteredEvents]
  );
  const tbaEvents = useMemo(
    () => filteredEvents.filter((event) => !event.date),
    [filteredEvents]
  );
  const dateGroups = useMemo(() => {
    const groups: { date: string; events: ReleaseCalendarEvent[] }[] = [];
    datedEvents.forEach((event) => {
      const date = event.date as string;
      const last = groups[groups.length - 1];
      if (last && last.date === date) {
        last.events.push(event);
      } else {
        groups.push({ date, events: [event] });
      }
    });
    return groups;
  }, [datedEvents]);

  const loading = libraryLoading || building;

  const handleExport = () => {
    if (!datedEvents.length) return;
    const ics = buildCalendarIcs(datedEvents);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "entertainment-now-calendar.ics";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const formatDate = (date: string) => {
    const target = dayjs(date).locale(getDayjsLocale(locale));
    const today = dayjs().format("YYYY-MM-DD");
    const tomorrow = dayjs().add(1, "day").format("YYYY-MM-DD");
    if (date === today) {
      return `${t("common.today")} · ${target.format("MMM D, YYYY")}`;
    }
    if (date === tomorrow) {
      return `${t("calendar.tomorrow")} · ${target.format("MMM D, YYYY")}`;
    }
    return target.format("dddd, MMM D, YYYY");
  };

  const renderEvent = (event: ReleaseCalendarEvent) => {
    const isTv = event.mediaType === "tv";
    const hasEpisode =
      isTv && event.seasonNumber != null && event.episodeNumber != null;
    return (
      <article
        className={`calendarEvent ${isTv ? "isTv" : "isMovie"}`}
        key={event.id}
      >
        <span className="calendarBadge">
          {isTv ? t("calendar.tvBadge") : t("calendar.movieBadge")}
        </span>
        <div className="calendarEventBody">
          <h3>
            <Link to={`/${event.mediaType}/${event.tmdbId}`}>
              {event.title || t("common.untitled")}
            </Link>
          </h3>
          {hasEpisode ? (
            <p className="calendarEpisode">
              {episodeCode(
                event.seasonNumber as number,
                event.episodeNumber as number
              )}
              {event.episodeName ? ` · ${event.episodeName}` : ""}
            </p>
          ) : isTv ? (
            <p className="calendarEpisode">{t("calendar.inProduction")}</p>
          ) : (
            <p className="calendarEpisode">{t("calendar.movieRelease")}</p>
          )}
        </div>
      </article>
    );
  };

  return (
    <section className="releaseCalendar" aria-label={t("calendar.heading")}>
      <div className="calendarHero">
        <div>
          <div className="calendarEyebrow">
            <FaCalendarAlt aria-hidden="true" />
            <span>{t("calendar.heading")}</span>
          </div>
          <h2>{t("calendar.heading")}</h2>
          <p>{t("calendar.subtitle")}</p>
        </div>
        <button
          type="button"
          className="calendarExport"
          onClick={handleExport}
          disabled={loading || !datedEvents.length}
        >
          <FaDownload aria-hidden="true" />
          {t("calendar.exportIcs")}
        </button>
      </div>

      <div className="calendarToolbar">
        <div
          className="calendarFilters"
          role="group"
          aria-label={t("calendar.filterAria")}
        >
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={filter === item.key ? "isActive" : ""}
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
            >
              {t(item.labelKey)}
            </button>
          ))}
        </div>
        {failedTvShows > 0 && (
          <p className="calendarWarning" role="status">
            {t("calendar.partialLoad", { count: failedTvShows })}
          </p>
        )}
      </div>

      {loading ? (
        <div className="calendarStatus" role="status">
          <div className="skeleton calendarSkeletonLine" />
          <div className="skeleton calendarSkeletonCard" />
          <div className="skeleton calendarSkeletonCard" />
          <span>{t("common.loading")}</span>
        </div>
      ) : buildError ? (
        <div className="calendarStatus calendarError">
          <p>{t("calendar.loadError")}</p>
          <button
            type="button"
            onClick={() => setBuildRetry((value) => value + 1)}
          >
            {t("common.tryAgain")}
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className="calendarEmpty">
          <FaCalendarAlt aria-hidden="true" />
          <p>{t("calendar.noEvents")}</p>
          <span>{t("calendar.noEventsBody")}</span>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="calendarStatus">
          <p>{t("calendar.noFilterEvents")}</p>
        </div>
      ) : (
        <div className="calendarContent">
          {dateGroups.map((group) => (
            <section className="calendarDateGroup" key={group.date}>
              <h3>{formatDate(group.date)}</h3>
              <div className="calendarEventList">
                {group.events.map(renderEvent)}
              </div>
            </section>
          ))}
          {tbaEvents.length > 0 && (
            <section className="calendarDateGroup calendarTbaGroup">
              <h3>{t("calendar.tbaHeading")}</h3>
              <div className="calendarEventList">
                {tbaEvents.map(renderEvent)}
              </div>
            </section>
          )}
        </div>
      )}
    </section>
  );
}

export default ReleaseCalendarPanel;
