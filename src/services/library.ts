import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import type { FieldValue, FirestoreError } from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import type {
  LibraryDocument,
  LibraryEntry,
  LibraryWrite,
  MediaInput,
  MediaSnapshot,
  MediaType,
  WatchStatus,
} from "../types/domain";
import { itemKey, isValidRating, normalizeMedia } from "./media";
import { refreshStats } from "./users";
import { listWithIds, withId } from "./firestoreUtils";

export const STATUSES: WatchStatus[] = [
  "watchlist",
  "watching",
  "watched",
  "dropped",
];

interface LibrarySeed extends MediaSnapshot {
  favorite: boolean;
  liked: boolean;
  rating: number | null;
  ratedAt: null;
  watchedAt: null;
  lastWatchedAt: null;
  rewatchCount: number;
  note: string;
  tags: string[];
  addedAt: FieldValue;
  updatedAt: FieldValue;
}

const libraryCol = (uid: string) =>
  collection(db, "users", uid, "library");
const libraryRef = (uid: string, mediaType: MediaType, id: number | string) =>
  doc(db, "users", uid, "library", itemKey(mediaType, id));

const snapshotOnly = (media: MediaInput | MediaSnapshot): LibrarySeed => ({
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

const requireMedia = (
  media: MediaInput | null | undefined
): MediaInput => {
  if (!media) {
    throw new Error(
      "This title needs its TMDB snapshot before it can be saved."
    );
  }
  return media;
};

const touchStats = (uid: string) => {
  refreshStats(uid).catch(() => {});
};

/** Read a user's full state for one title (watchlist, rating, favorite, ...). */
export const getLibraryEntry = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string
): Promise<LibraryEntry | null> => {
  if (!uid) return null;
  const snapshot = await getDoc(libraryRef(uid, mediaType, id));
  return withId<LibraryDocument>(snapshot);
};

/** Live subscription to a single title entry. */
export const subscribeLibraryEntry = (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string,
  onData: (entry: LibraryEntry | null) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  return onSnapshot(
    libraryRef(uid, mediaType, id),
    (snapshot) => {
      onData(withId<LibraryDocument>(snapshot));
    },
    (error) => onError?.(error)
  );
};

export const subscribeLibrary = (
  uid: string | null | undefined,
  onData: (entries: LibraryEntry[]) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  const q = query(libraryCol(uid), orderBy("updatedAt", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<LibraryDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const subscribeWatchlist = (
  uid: string | null | undefined,
  onData: (entries: LibraryEntry[]) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  const q = query(
    libraryCol(uid),
    where("status", "==", "watchlist"),
    orderBy("addedAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<LibraryDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const isInWatchlist = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string
): Promise<boolean> => {
  if (!uid) return false;
  const entry = await getLibraryEntry(uid, mediaType, id);
  return entry?.status === "watchlist";
};

export const addToWatchlist = async (
  uid: string | null | undefined,
  media: MediaInput | null | undefined
): Promise<void> => {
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

export const removeFromWatchlist = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to change your list.");
  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) return;
  const data = snapshot.data() as LibraryDocument;
  if (data.status !== "watchlist") return;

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

export const setStatus = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string,
  status: WatchStatus | null,
  media: MediaInput | null | undefined
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to change a title.");
  if (status !== null && !STATUSES.includes(status)) {
    throw new Error("Unknown watch status.");
  }

  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const changes: LibraryWrite = snapshot.exists()
    ? {}
    : snapshotOnly(requireMedia(media));

  changes.status = status;
  changes.updatedAt = serverTimestamp();

  await setDoc(ref, changes, { merge: true });
  touchStats(uid);
};

export const setRating = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string,
  rating: number | null,
  media: MediaInput | null | undefined
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to rate titles.");
  if (!isValidRating(rating)) {
    throw new Error("Ratings must be between 0.5 and 10 in half-point steps.");
  }

  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const changes: LibraryWrite = snapshot.exists()
    ? {}
    : snapshotOnly(requireMedia(media));

  changes.rating = rating == null ? null : Number(rating);
  changes.ratedAt = rating == null ? null : serverTimestamp();
  changes.updatedAt = serverTimestamp();

  if (rating == null && !snapshot.exists()) {
    changes.status = null;
  }

  await setDoc(ref, changes, { merge: true });
  touchStats(uid);
};

export const toggleFavorite = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string,
  media: MediaInput | null | undefined
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to favorite titles.");

  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const data = snapshot.exists() ? (snapshot.data() as LibraryDocument) : null;
  const favorite = !data?.favorite;
  const changes: LibraryWrite = { favorite, updatedAt: serverTimestamp() };

  if (!snapshot.exists()) {
    Object.assign(changes, snapshotOnly(requireMedia(media)));
    changes.favorite = favorite;
  }

  await setDoc(ref, changes, { merge: true });
  touchStats(uid);
};

export const toggleLiked = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string,
  media: MediaInput | null | undefined
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to like titles.");

  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const data = snapshot.exists() ? (snapshot.data() as LibraryDocument) : null;
  const liked = !data?.liked;
  const changes: LibraryWrite = { liked, updatedAt: serverTimestamp() };

  if (!snapshot.exists()) {
    Object.assign(changes, snapshotOnly(requireMedia(media)));
    changes.liked = liked;
  }

  await setDoc(ref, changes, { merge: true });
};

export const deleteLibraryEntry = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to change your library.");
  await deleteDoc(libraryRef(uid, mediaType, id));
  touchStats(uid);
};

export const setNote = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string,
  note: string | null | undefined,
  media: MediaInput | null | undefined
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to edit a title.");
  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const changes: LibraryWrite = snapshot.exists()
    ? {}
    : snapshotOnly(requireMedia(media));
  changes.note = String(note || "").slice(0, 2000);
  changes.updatedAt = serverTimestamp();
  await setDoc(ref, changes, { merge: true });
};

export const setTags = async (
  uid: string | null | undefined,
  mediaType: MediaType,
  id: number | string,
  tags: string[] | null | undefined,
  media: MediaInput | null | undefined
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to edit a title.");
  const ref = libraryRef(uid, mediaType, id);
  const snapshot = await getDoc(ref);
  const changes: LibraryWrite = snapshot.exists()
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
