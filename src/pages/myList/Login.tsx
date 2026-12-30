import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  GithubAuthProvider,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import type { AuthProvider } from "firebase/auth";

import "./signup.scss";
import csm from "../../gifs/csm power.gif";
import { firebaseAuth } from "../../utils/firebaseConfig";
import { getAuthErrorMessage } from "../../utils/authErrors";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n";

const googleProvider = new GoogleAuthProvider();
const githubProvider = new GithubAuthProvider();

type AuthLocationState = {
  from?: string;
};

type ProviderName = "google" | "github";

type LoginFormValues = {
  email: string;
  password: string;
};

function Login() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as AuthLocationState | null;
  const redirectTo = state?.from || "/lists?tab=library";

  const [formValues, setFormValues] = useState<LoginFormValues>({
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [providerLoading, setProviderLoading] = useState<ProviderName | "">("");

  useEffect(() => {
    if (user) navigate(redirectTo, { replace: true });
  }, [user, redirectTo, navigate]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleLogIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(
        firebaseAuth,
        formValues.email,
        formValues.password
      );
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleProviderSignIn = async (
    provider: AuthProvider,
    name: ProviderName
  ) => {
    setError("");
    setProviderLoading(name);
    try {
      await signInWithPopup(firebaseAuth, provider);
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setProviderLoading("");
    }
  };

  return (
    <div className="content-nice">
      <div className="container" style={{ overflow: "hidden" }}>
        <img src={csm} alt="" />
      </div>
      <div className="content">
        <button className="authHomeBtn" onClick={() => navigate("/")}>
          {t("common.goHome")}
        </button>
        <div className="signUp">{t("auth.loginTitle")}</div>
        <h2>{t("auth.loginSubtitle")}</h2>

        <div className="forForm">
          <form className="form" onSubmit={handleLogIn}>
            <input
              type="email"
              name="email"
              placeholder={t("auth.emailPlaceholder")}
              autoComplete="email"
              required
              value={formValues.email}
              onChange={handleChange}
            />
            <input
              type="password"
              name="password"
              placeholder={t("auth.passwordPlaceholder")}
              autoComplete="current-password"
              required
              value={formValues.password}
              onChange={handleChange}
            />
            {error && (
              <p className="authError" role="alert">
                {error}
              </p>
            )}
            <button type="submit" disabled={submitting || Boolean(providerLoading)}>
              {submitting ? t("auth.loggingIn") : t("auth.loginButton")}
            </button>
            <div className="authDivider">
              <span>{t("common.or")}</span>
            </div>
            <button
              type="button"
              className="authProviderBtn"
              onClick={() => handleProviderSignIn(googleProvider, "google")}
              disabled={submitting || Boolean(providerLoading)}
            >
              {providerLoading === "google"
                ? t("common.connecting")
                : t("auth.continueGoogle")}
            </button>
            <button
              type="button"
              className="authProviderBtn"
              onClick={() => handleProviderSignIn(githubProvider, "github")}
              disabled={submitting || Boolean(providerLoading)}
            >
              {providerLoading === "github"
                ? t("common.connecting")
                : t("auth.continueGitHub")}
            </button>
            <p className="authSwitch">
              {t("auth.noAccount")} <Link to="/signup">{t("auth.signUpLink")}</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Login;
