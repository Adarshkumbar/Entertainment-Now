import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import { useAuth } from "./AuthContext";
import {
  clearWatchPreferences,
  getMyProviders,
  getRegion,
  saveMyProviders,
  saveRegion,
} from "../services/watchProviders";

export type WatchRegionContextValue = {
  region: string;
  setRegion: (code: string) => void;
  myProviders: number[];
  toggleMyProvider: (providerId: number | string) => void;
  resetWatchRegion: () => void;
};

type WatchRegionProviderProps = {
  children: ReactNode;
};

const WatchRegionContext = createContext<WatchRegionContextValue | null>(null);

export function WatchRegionProvider({ children }: WatchRegionProviderProps) {
  const { user } = useAuth();
  const [region, setRegionState] = useState<string>(getRegion);
  const [myProviders, setMyProviders] = useState<number[]>(getMyProviders);
  const previousUidRef = useRef<string | null>(user?.uid ?? null);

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

  const setRegion = useCallback((code: string) => {
    setRegionState(saveRegion(code));
  }, []);

  const toggleMyProvider = useCallback((providerId: number | string) => {
    const id = Number(providerId);
    if (!Number.isFinite(id)) return;
    setMyProviders((prev) =>
      saveMyProviders(
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      )
    );
  }, []);

  const value = useMemo<WatchRegionContextValue>(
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

export function useWatchRegion(): WatchRegionContextValue {
  const context = useContext(WatchRegionContext);
  if (!context) {
    throw new Error("useWatchRegion must be used within WatchRegionProvider");
  }
  return context;
}
