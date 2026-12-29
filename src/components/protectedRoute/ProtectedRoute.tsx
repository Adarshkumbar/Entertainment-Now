import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

import Spinner from "../../components/spinner/Spinner";
import { useAuth } from "../../context/AuthContext";

type ProtectedRouteProps = {
  children: ReactNode;
};

/**
 * Guards routes that require authentication. While Firebase resolves the
 * current session we show a spinner, then redirect unauthenticated users to
 * /login (remembering where they came from).
 */
function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <Spinner initial />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <>{children}</>;
}

export default ProtectedRoute;
