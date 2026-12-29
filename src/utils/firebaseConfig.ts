// Firebase client configuration.
//
// Firebase web config values are public identifiers (they are safe to ship to
// the browser). They are read from VITE_* env vars so they are not hard-coded
// in the source tree. Real protection comes from Firestore Security Rules
// (firestore.rules), API-key restrictions, and App Check — NOT from hiding
// these values.

import { initializeApp, getApps, getApp } from "firebase/app";
import type { FirebaseOptions } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

if (!firebaseConfig.apiKey) {
  // Non-fatal so the rest of the site still works during local dev.
  console.warn(
    "[firebase] Missing VITE_FIREBASE_* environment variables. " +
      "Authentication and My List will not work until they are configured."
  );
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const firebaseAuth = getAuth(app);
export const db = getFirestore(app);
