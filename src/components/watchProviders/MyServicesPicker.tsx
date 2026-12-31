import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";

import { useWatchRegion } from "../../context/WatchRegionContext";
import {
  fetchCombinedProviderCatalog,
  providerLogoUrl,
  type WatchProvider,
} from "../../services/watchProviders";
import type { RootState } from "../../store/store";
import Img from "../lazyLoadImage/Img";
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";
import "./style.scss";

type MyServicesPickerProps = {
  onDone?: () => void;
};

function MyServicesPicker({ onDone }: MyServicesPickerProps) {
  const { myProviders, toggleMyProvider } = useWatchRegion();
  const { t, locale } = useI18n();
  const { url } = useSelector((state: RootState) => state.home);
  const [catalog, setCatalog] = useState<WatchProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const error = errorKey ? t(errorKey) : "";

  const load = useCallback(() => {
    let active = true;
    setLoading(true);
    setErrorKey(null);
    fetchCombinedProviderCatalog(locale)
      .then((providers) => {
        if (active) setCatalog(providers);
      })
      .catch(() => {
        if (active) setErrorKey("watchProviders.servicesLoadError");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [locale]);

  useEffect(() => load(), [load]);

  return (
    <div className="servicesPicker">
      <div className="servicesPickerHeader">
        <span>{t("watchProviders.chooseServices")}</span>
        {onDone && (
          <button type="button" className="servicesDoneBtn" onClick={onDone}>
            {t("common.done")}
          </button>
        )}
      </div>
      {loading && (
        <div className="servicesPickerSkeleton">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      )}
      {!loading && error && (
        <div className="servicesPickerError" role="alert">
          <span>{error}</span>
          <button type="button" onClick={load}>
            {t("common.retry")}
          </button>
        </div>
      )}
      {!loading && !error && (
        <div className="servicesGrid">
          {catalog.map((provider) => {
            const selected = myProviders.includes(provider.provider_id);
            return (
              <button
                key={provider.provider_id}
                type="button"
                className={`serviceChip ${selected ? "isSelected" : ""}`}
                aria-pressed={selected}
                onClick={() => toggleMyProvider(provider.provider_id)}
              >
                {provider.logo_path && (
                  <Img
                    className="serviceLogo"
                    src={providerLogoUrl(provider.logo_path, url?.poster)}
                  />
                )}
                <span>{provider.provider_name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default MyServicesPicker;
