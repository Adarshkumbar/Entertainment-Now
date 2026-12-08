import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import { itemKey, isValidRating, normalizeMedia } from "./media";
import { refreshStats } from "./users";

export const STATUSES = ["watchlist", "watching", "watched", "dropped"];

const libraryCol = (uid) => collection(db, "users", uid, "library");
const libraryRef = (uid, mediaType, id) =>
  doc(db, "users", uid, "library", itemKey(mediaType, id));

const snapshotOnly = (media) => ({
  ...normalizeMedia(media),
  favorite: false,
  liked: false,
  rating: null,
  ratedAt: null,
  watchedAt: null,
  lastWatchedAt: null,
  rewatchCount: 0,
  note: "",
  tags: [],
  addedAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

const requireMedia = (media) => {
  if (!media) {
    throw new Error(
      "This title needs its TMDB snapshot before it can be saved."
    );
  }
  return media;
};

const touchStats = (uid) => {
  refreshStats(uid).catch(() => {});
};

/** Read a user's full state for one title (watchlist, rating, favorite, ...). */
export const getLibraryEntry = async (uid, mediaType, id) => {
  if (!uid) return null;
  const snapshot = await getDoc(libraryRef(uid, mediaType, id));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};

/** Live subscription to a single title entry. */
export const subscribeLibraryEntry = (
  uid,
  mediaType,
  id,
  onData,
  onError
) => {
  if (!uid) return () => {};
  return onSnapshot(
    libraryRef(uid, mediaType, id),
    (snapshot) => {
      onData(
        snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null
      );
    },
    (error) => onError?.(error)
  );
};

export const subscribeLibrary = (uid, onData, onError) => {
  if (!uid) return () => {};
  const q = query(libraryCol(uid), orderBy("updatedAt", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const subscribeWatchlist = (uid, onData, onError) => {
  if (!uid) return () => {};
  const q = query(
    libraryCol(uid),
    where("status", "==", "watchlist"),
    orderBy("addedAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const isInWatchlist = async (uid, mediaType, id) => {
  if (!uid) return false;
  const entry = await getLibraryEntry(uid, mediaType, id);
  return entry?.status === "watchlist";
};

export const addToWatchlist = async (uid, media) => {
  if (!uid) throw new Error("You must be signed in to save titles.");
  const snapshot = normalizeMedia(media);
  if (!snapshot.tmdbId || !snapshot.mediaType) {
    throw new Error("This title is missing an id or type and can't be saved.");
  }

  const ref = libraryRef(uid, snapshot.mediaType, snapshot.tmdbId);
  const existing = await getDoc(ref);

  if (existing.exists()) {
    // Re-adding to the watchlist must not wipe a rating or favorite state.
    await setDoc(
      ref,
      { status: "watchlist", updatedAt: serverTimestamp() },
      { merge: true }
    );
  } else {
    await setDoc(ref, {
      ...snapshotOnly(snapshot),
      status: "watchlist",
    });
  }

  touchStats(uid);
};

export const removeFromWatchlist = async (uid, mediaType, id) => {
  if (!uid) throw new Error("You must be signed in to change your list.");
  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists() || snapshot.data().status !== "watchlist") return;

  const data = snapshot.data();
  const onlyWatchlist =
    !data.favorite &&
    !data.liked &&
    data.rating == null &&
    !data.note &&
    (!data.tags || data.tags.length === 0) &&
    !data.watchedAt;

  if (onlyWatchlist) {
    await deleteDoc(ref);
  } else {
    await setDoc(
      ref,
      { status: null, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }

  touchStats(uid);
};

export const setStatus = async (uid, mediaType, id, status, media) => {
  if (!uid) throw new Error("You must be signed in to change a title.");
  if (status !== null && !STATUSES.includes(status)) {
    throw new Error("Unknown watch status.");
  }

  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const data = snapshot.exists() ? snapshot.data() : null;
  const changes = snapshot.exists()
    ? {}
    : snapshotOnly(requireMedia(media));

  changes.status = status;
  changes.updatedAt = serverTimestamp();

  if (status === "watched") {
    if (!data?.watchedAt) changes.watchedAt = serverTimestamp();
    changes.lastWatchedAt = serverTimestamp();
    if (data?.status === "watched") changes.rewatchCount = increment(1);
  }

  await setDoc(ref, changes, { merge: true });
  touchStats(uid);
};

export const setRating = async (uid, mediaType, id, rating, media) => {
  if (!uid) throw new Error("You must be signed in to rate titles.");
  if (!isValidRating(rating)) {
    throw new Error("Ratings must be between 0.5 and 10 in half-point steps.");
  }

  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const changes = snapshot.exists()
    ? {}
    : snapshotOnly(requireMedia(media));

  changes.rating = rating == null ? null : Number(rating);
  changes.ratedAt = rating == null ? null : serverTimestamp();
  changes.updatedAt = serverTimestamp();

  if (rating != null) {
    changes.status = "watched";
    changes.lastWatchedAt = serverTimestamp();
    if (!snapshot.exists() || !snapshot.data().watchedAt) {
      changes.watchedAt = serverTimestamp();
    }
  } else if (!snapshot.exists()) {
    changes.status = null;
  }

  await setDoc(ref, changes, { merge: true });
  touchStats(uid);
};

export const toggleFavorite = async (uid, mediaType, id, media) => {
  if (!uid) throw new Error("You must be signed in to favorite titles.");

  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const data = snapshot.exists() ? snapshot.data() : null;
  const favorite = !data?.favorite;
  const changes = { favorite, updatedAt: serverTimestamp() };

  if (!snapshot.exists()) {
    Object.assign(changes, snapshotOnly(requireMedia(media)));
    changes.favorite = favorite;
  }

  await setDoc(ref, changes, { merge: true });
  touchStats(uid);
};

export const toggleLiked = async (uid, mediaType, id, media) => {
  if (!uid) throw new Error("You must be signed in to like titles.");

  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const data = snapshot.exists() ? snapshot.data() : null;
  const liked = !data?.liked;
  const changes = { liked, updatedAt: serverTimestamp() };

  if (!snapshot.exists()) {
    Object.assign(changes, snapshotOnly(requireMedia(media)));
    changes.liked = liked;
  }

  await setDoc(ref, changes, { merge: true });
};

export const deleteLibraryEntry = async (uid, mediaType, id) => {
  if (!uid) throw new Error("You must be signed in to change your library.");
  await deleteDoc(libraryRef(uid, mediaType, id));
  touchStats(uid);
};

export const setNote = async (uid, mediaType, id, note, media) => {
  if (!uid) throw new Error("You must be signed in to edit a title.");
  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const changes = snapshot.exists()
    ? {}
    : snapshotOnly(requireMedia(media));
  changes.note = String(note || "").slice(0, 2000);
  changes.updatedAt = serverTimestamp();
  await setDoc(ref, changes, { merge: true });
};

export const setTags = async (uid, mediaType, id, tags, media) => {
  if (!uid) throw new Error("You must be signed in to edit a title.");
  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const changes = snapshot.exists()
    ? {}
    : snapshotOnly(requireMedia(media));
  changes.tags = Array.isArray(tags)
    ? [...new Set(tags.map((tag) => String(tag).trim()).filter(Boolean))].slice(
        0,
        10
      )
    : [];
  changes.updatedAt = serverTimestamp();
  await setDoc(ref, changes, { merge: true });
};
