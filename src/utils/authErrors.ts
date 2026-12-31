import { t } from "../i18n";
import type { TranslationKey } from "../i18n/locales/en";

const MESSAGES: Record<string, TranslationKey> = {
  "auth/invalid-email": "authError.invalidEmail",
  "auth/user-not-found": "authError.userNotFound",
  "auth/wrong-password": "authError.wrongPassword",
  "auth/invalid-credential": "authError.invalidCredential",
  "auth/invalid-login-credentials": "authError.invalidCredential",
  "auth/email-already-in-use": "authError.emailInUse",
  "auth/weak-password": "authError.weakPassword",
  "auth/missing-password": "authError.missingPassword",
  "auth/too-many-requests": "authError.tooManyRequests",
  "auth/network-request-failed": "authError.network",
  "auth/operation-not-allowed": "authError.operationNotAllowed",
  "auth/popup-closed-by-user": "authError.popupClosed",
  "auth/cancelled-popup-request": "authError.popupClosed",
  "auth/popup-blocked": "authError.popupBlocked",
  "auth/account-exists-with-different-credential": "authError.differentCredential",
  "auth/unauthorized-domain": "authError.unauthorizedDomain",
};

type AuthErrorLike = {
  code?: unknown;
  message?: unknown;
};

export const getAuthErrorMessage = (error: unknown): string => {
  const candidate = error as AuthErrorLike | null | undefined;
  const code = typeof candidate?.code === "string" ? candidate.code : "";
  if (code && MESSAGES[code]) return t(MESSAGES[code]);
  const message =
    typeof candidate?.message === "string" ? candidate.message : "";
  return message || t("authError.generic");
};
