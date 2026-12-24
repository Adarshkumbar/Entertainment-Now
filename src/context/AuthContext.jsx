import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { firebaseAuth } from "../utils/firebaseConfig";
import { ensureProfile, migrateLegacyList } from "../services/users";
import { migrateReviewVoteFields } from "../services/reviews";

const AuthContext = createContext({ user: null, initializing: true });

/**
 * Provides the currently signed-in Firebase user to the whole app and
 * subscribes to auth changes exactly once (never inside render).
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      setUser(currentUser);
      setInitializing(false);

      if (currentUser) {
        ensureProfile(currentUser)
          .catch(() => {})
          .then(() => migrateLegacyList(currentUser.uid))
          .catch(() => {})
          .then(() => migrateReviewVoteFields(currentUser.uid))
          .catch(() => {
            // Profile setup/migrations are best-effort; never block the UI.
          });
      }
    });
    return unsubscribe;
  }, []);

  const value = useMemo(() => ({ user, initializing }), [user, initializing]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
