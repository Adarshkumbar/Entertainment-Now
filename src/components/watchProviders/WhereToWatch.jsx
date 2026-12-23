import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { FaExternalLinkAlt, FaSlidersH } from "react-icons/fa";

import { useWatchRegion } from "../../context/WatchRegionContext";
import {
  fetchWatchProviders,
  groupProviders,
  hasWatchOptions,
  providerLogoUrl,
  regionName,
  WATCH_REGIONS,
} from "../../services/watchProviders";
import Img from "../lazyLoadImage/Img";
import MyServicesPicker from "./MyServicesPicker";
import "./style.scss";

const GROUPS = [
  { key: "flatrate", label: "Stream" },
  { key: "free", label: "Free" },
  { key: "rent", label: "Rent" },
  { key: "buy", label: "Buy" },
];

function ProviderTile({ provider, imageBase, owned }) {
  return (
    <div
      className={`providerTile ${owned ? "isOwned" : ""}`}
      title={`${provider.provider_name}${owned ? " (one of your services)" : ""}`}
    >
      {provider.logo_path ? (
        <Img
          className="providerLogo"
          src={providerLogoUrl(provider.logo_path, imageBase)}
        />
      ) : (
        <span className="providerFallback">{provider.provider_name}</span>
      )}
    </div>
  );
}

function WhereToWatch({ mediaType, tmdbId }) {
  const { region, setRegion, myProviders } = useWatchRegion();
  const { url } = useSelector((state) => state.home);
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showServices, setShowServices] = useState(false);

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchWatchProviders(mediaType, tmdbId)
      .then((data) => {
        if (active) setResults(data);
      })
      .catch(() => {
        if (active) setError("Could not load streaming availability.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mediaType, tmdbId]);

  useEffect(() => load(), [load]);

  const regionOptions = useMemo(() => {
    const codes = new Set([
      ...WATCH_REGIONS.map((item) => item.code),
      region,
      ...Object.keys(results || {}),
    ]);
    return [...codes]
      .filter(Boolean)
      .sort()
      .map((code) => ({ code, name: regionName(code) }));
  }, [region, results]);

  const grouped = useMemo(
    () => groupProviders(results?.[region]),
    [results, region]
  );
  const availableRegions = useMemo(
    () =>
      Object.keys(results || {}).filter(
        (code) => code !== region && hasWatchOptions(groupProviders(results[code]))
      ),
    [results, region]
  );
  const owned = useMemo(() => new Set(myProviders.map(Number)), [myProviders]);

  return (
    <section className="whereToWatch" aria-label="Where to watch">
      <div className="watchHeader">
        <h2>Where to Watch</h2>
        <div className="watchControls">
          <label className="regionControl">
            <span>Region</span>
            <select
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              aria-label="Select region for streaming availability"
            >
              {regionOptions.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.name} ({option.code})
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="servicesToggle"
            aria-expanded={showServices}
            onClick={() => setShowServices((prev) => !prev)}
          >
            <FaSlidersH aria-hidden="true" />
            My services{myProviders.length ? ` (${myProviders.length})` : ""}
          </button>
        </div>
      </div>

      {showServices && <MyServicesPicker onDone={() => setShowServices(false)} />}

      {loading && (
        <div className="watchSkeleton">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      )}

      {!loading && error && (
        <div className="watchEmpty" role="alert">
          <p>{error}</p>
          <button type="button" onClick={load}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && !hasWatchOptions(grouped) && (
        <div className="watchEmpty">
          <p>
            No streaming, rental, or purchase options are listed for{" "}
            {regionName(region)} yet.
          </p>
          {availableRegions.length > 0 && (
            <div className="otherRegions">
              <span>Available in:</span>
              {availableRegions.slice(0, 6).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setRegion(code)}
                >
                  {regionName(code)} ({code})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!loading && !error && hasWatchOptions(grouped) && (
        <div className="watchBody">
          {GROUPS.map(({ key, label }) =>
            grouped[key].length ? (
              <div className="providerGroup" key={key}>
                <span className="groupLabel">{label}</span>
                <div className="providerList">
                  {grouped[key].map((provider) => (
                    <ProviderTile
                      key={provider.provider_id}
                      provider={provider}
                      imageBase={url?.poster}
                      owned={
                        (key === "flatrate" || key === "free") &&
                        owned.has(Number(provider.provider_id))
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null
          )}
          {grouped.link && (
            <a
              className="watchLink"
              href={grouped.link}
              target="_blank"
              rel="noreferrer"
            >
              View all options on TMDB <FaExternalLinkAlt aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}

export default WhereToWatch;
