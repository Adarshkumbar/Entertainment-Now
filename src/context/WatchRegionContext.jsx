import { createContext, useCallback, useContext, useMemo, useState } from "react";

import {
  getMyProviders,
  getRegion,
  saveMyProviders,
  saveRegion,
} from "../services/watchProviders";

const WatchRegionContext = createContext(null);

export function WatchRegionProvider({ children }) {
  const [region, setRegionState] = useState(getRegion);
  const [myProviders, setMyProviders] = useState(getMyProviders);

  const setRegion = useCallback((code) => {
    setRegionState(saveRegion(code));
  }, []);

  const toggleMyProvider = useCallback((providerId) => {
    const id = Number(providerId);
    if (!Number.isFinite(id)) return;
    setMyProviders((prev) =>
      saveMyProviders(
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      )
    );
  }, []);

  const value = useMemo(
    () => ({ region, setRegion, myProviders, toggleMyProvider }),
    [region, setRegion, myProviders, toggleMyProvider]
  );

  return (
    <WatchRegionContext.Provider value={value}>
      {children}
    </WatchRegionContext.Provider>
  );
}

export function useWatchRegion() {
  const context = useContext(WatchRegionContext);
  if (!context) {
    throw new Error("useWatchRegion must be used within WatchRegionProvider");
  }
  return context;
}
