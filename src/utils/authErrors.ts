// Maps Firebase Auth error codes to friendly, user-facing messages.
const MESSAGES: Record<string, string> = {
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/user-not-found": "No account found for that email.",
  "auth/wrong-password": "Incorrect password. Please try again.",
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/invalid-login-credentials": "Incorrect email or password.",
  "auth/email-already-in-use": "An account already exists with that email.",
  "auth/weak-password": "Password should be at least 6 characters.",
  "auth/missing-password": "Please enter your password.",
  "auth/too-many-requests":
    "Too many attempts. Please wait a moment and try again.",
  "auth/network-request-failed":
    "Network error. Check your connection and try again.",
  "auth/operation-not-allowed":
    "This sign-in method is not enabled for this project.",
  "auth/popup-closed-by-user": "Sign-in popup was closed before completing.",
  "auth/cancelled-popup-request": "Sign-in popup was closed before completing.",
  "auth/popup-blocked":
    "The sign-in popup was blocked. Please allow popups and try again.",
  "auth/account-exists-with-different-credential":
    "An account already exists with this email using a different sign-in method. Sign in with your original method first.",
  "auth/unauthorized-domain":
    "This domain is not authorized for sign-in. Add it in Firebase Authentication settings.",
};

type AuthErrorLike = {
  code?: unknown;
  message?: unknown;
};

export const getAuthErrorMessage = (error: unknown): string => {
  const candidate = error as AuthErrorLike | null | undefined;
  const code = typeof candidate?.code === "string" ? candidate.code : "";
  if (code && MESSAGES[code]) return MESSAGES[code];
  const message =
    typeof candidate?.message === "string" ? candidate.message : "";
  return message || "Something went wrong. Please try again.";
};
