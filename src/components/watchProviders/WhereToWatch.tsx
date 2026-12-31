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
  type WatchProvider,
  type WatchProviderResults,
} from "../../services/watchProviders";
import type { RootState } from "../../store/store";
import Img from "../lazyLoadImage/Img";
import MyServicesPicker from "./MyServicesPicker";
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";
import "./style.scss";

type ProviderGroupKey = "flatrate" | "free" | "rent" | "buy";

const GROUPS: { key: ProviderGroupKey; labelKey: TranslationKey }[] = [
  { key: "flatrate", labelKey: "watchProviders.stream" },
  { key: "free", labelKey: "watchProviders.free" },
  { key: "rent", labelKey: "watchProviders.rent" },
  { key: "buy", labelKey: "watchProviders.buy" },
];

type ProviderTileProps = {
  provider: WatchProvider;
  imageBase?: string | null;
  owned?: boolean;
};

function ProviderTile({ provider, imageBase, owned = false }: ProviderTileProps) {
  const { t } = useI18n();
  return (
    <div
      className={`providerTile ${owned ? "isOwned" : ""}`}
      title={`${provider.provider_name}${
        owned ? t("watchProviders.oneOfYourServices") : ""
      }`}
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

type WhereToWatchProps = {
  mediaType?: string | null;
  tmdbId?: number | string | null;
};

function WhereToWatch({ mediaType, tmdbId }: WhereToWatchProps) {
  const { region, setRegion, myProviders } = useWatchRegion();
  const { t, locale } = useI18n();
  const { url } = useSelector((state: RootState) => state.home);
  const [results, setResults] = useState<WatchProviderResults>({});
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const error = errorKey ? t(errorKey) : "";
  const [showServices, setShowServices] = useState(false);

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    setErrorKey(null);
    fetchWatchProviders(mediaType, tmdbId, locale)
      .then((data) => {
        if (active) setResults(data);
      })
      .catch(() => {
        if (active) setErrorKey("watchProviders.loadError");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [locale, mediaType, tmdbId]);

  useEffect(() => load(), [load]);

  const regionCodes = [
    ...new Set([
      ...WATCH_REGIONS.map((item) => item.code),
      region,
      ...Object.keys(results || {}),
    ]),
  ];
  const regionOptions = regionCodes
    .filter(Boolean)
    .sort()
    .map((code) => ({ code, name: regionName(code) }));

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
    <section
      className="whereToWatch"
      aria-label={t("watchProviders.whereToWatch")}
    >
      <div className="watchHeader">
        <h2>{t("watchProviders.whereToWatchHeading")}</h2>
        <div className="watchControls">
          <label className="regionControl">
            <span>{t("watchProviders.region")}</span>
            <select
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              aria-label={t("watchProviders.regionAria")}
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
            {t("watchProviders.myServices")}
            {myProviders.length ? ` (${myProviders.length})` : ""}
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
            {t("common.retry")}
          </button>
        </div>
      )}

      {!loading && !error && !hasWatchOptions(grouped) && (
        <div className="watchEmpty">
          <p>{t("watchProviders.noOptions", { region: regionName(region) })}</p>
          {availableRegions.length > 0 && (
            <div className="otherRegions">
              <span>{t("watchProviders.availableIn")}</span>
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
          {GROUPS.map(({ key, labelKey }) =>
            grouped[key].length ? (
              <div className="providerGroup" key={key}>
                <span className="groupLabel">{t(labelKey)}</span>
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
              {t("watchProviders.viewOnTmdb")}{" "}
              <FaExternalLinkAlt aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}

export default WhereToWatch;
