import { useEffect, useState } from "react";
import { useSelector } from "react-redux";

import { useWatchRegion } from "../../context/WatchRegionContext";
import {
  fetchProviderCatalog,
  providerLogoUrl,
} from "../../services/watchProviders";
import Img from "../lazyLoadImage/Img";
import "./style.scss";

function MyServicesPicker({ onDone }) {
  const { myProviders, toggleMyProvider } = useWatchRegion();
  const { url } = useSelector((state) => state.home);
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchProviderCatalog()
      .then((providers) => {
        if (active) setCatalog(providers);
      })
      .catch(() => {
        if (active) setError("Could not load streaming services. Please retry.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="servicesPicker">
      <div className="servicesPickerHeader">
        <span>Choose the streaming services you use</span>
        {onDone && (
          <button type="button" className="servicesDoneBtn" onClick={onDone}>
            Done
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
        <p className="servicesPickerError" role="alert">
          {error}
        </p>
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
