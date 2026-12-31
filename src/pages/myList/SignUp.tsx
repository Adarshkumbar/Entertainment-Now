import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  GithubAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import type { AuthProvider } from "firebase/auth";

import "./signup.scss";
import spiderman from "../../gifs/spiderman aross.jpg";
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

type SignUpFormValues = {
  email: string;
  password: string;
  confirmPassword: string;
};

function SignUp() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as AuthLocationState | null;
  const redirectTo = state?.from || "/lists?tab=library";

  const [formValues, setFormValues] = useState<SignUpFormValues>({
    email: "",
    password: "",
    confirmPassword: "",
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

  const handleSignUp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (formValues.password.length < 6) {
      setError(t("auth.passwordTooShort"));
      return;
    }
    if (formValues.password !== formValues.confirmPassword) {
      setError(t("auth.passwordsMismatch"));
      return;
    }

    setSubmitting(true);
    try {
      await createUserWithEmailAndPassword(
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
        <img src={spiderman} alt="" />
      </div>
      <div className="content">
        <button className="authHomeBtn" onClick={() => navigate("/")}>
          {t("common.goHome")}
        </button>
        <div className="signUp">{t("auth.signUpTitle")}</div>
        <h2>{t("auth.signUpSubtitle")}</h2>

        <div className="forForm">
          <form className="form" onSubmit={handleSignUp}>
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
              placeholder={t("auth.passwordMinPlaceholder")}
              autoComplete="new-password"
              required
              minLength={6}
              value={formValues.password}
              onChange={handleChange}
            />
            <input
              type="password"
              name="confirmPassword"
              placeholder={t("auth.confirmPasswordPlaceholder")}
              autoComplete="new-password"
              required
              value={formValues.confirmPassword}
              onChange={handleChange}
            />
            {error && (
              <p className="authError" role="alert">
                {error}
              </p>
            )}
            <button type="submit" disabled={submitting || Boolean(providerLoading)}>
              {submitting
                ? t("auth.creatingAccount")
                : t("auth.signUpButton")}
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
              {t("auth.alreadyHaveAccount")}{" "}
              <Link to="/login">{t("auth.loginLink")}</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

export default SignUp;
