import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useAuth } from "./AuthContext";
import {
  clearWatchPreferences,
  getMyProviders,
  getRegion,
  saveMyProviders,
  saveRegion,
} from "../services/watchProviders";

const WatchRegionContext = createContext(null);

export function WatchRegionProvider({ children }) {
  const { user } = useAuth();
  const [region, setRegionState] = useState(getRegion);
  const [myProviders, setMyProviders] = useState(getMyProviders);
  const previousUidRef = useRef(user?.uid ?? null);

  const resetWatchRegion = useCallback(() => {
    clearWatchPreferences();
    setRegionState(getRegion());
    setMyProviders(getMyProviders());
  }, []);

  useEffect(() => {
    const uid = user?.uid ?? null;
    if (previousUidRef.current !== uid) {
      if (previousUidRef.current || !uid) {
        resetWatchRegion();
      }
      previousUidRef.current = uid;
    }
  }, [user, resetWatchRegion]);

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
    () => ({
      region,
      setRegion,
      myProviders,
      toggleMyProvider,
      resetWatchRegion,
    }),
    [region, setRegion, myProviders, toggleMyProvider, resetWatchRegion]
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
