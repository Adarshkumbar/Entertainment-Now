import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import { authorSnapshot, itemKey, RATING_MIN } from "./media";

export const profileRef = (uid) => doc(db, "users", uid);

export const PROFILE_SECTIONS = ["library", "diary", "reviews", "lists"];

export const defaultVisibility = () => ({
  library: true,
  diary: true,
  reviews: true,
  lists: true,
});

export const normalizeVisibility = (value) => {
  const visibility = defaultVisibility();
  if (value && typeof value === "object") {
    PROFILE_SECTIONS.forEach((key) => {
      if (typeof value[key] === "boolean") visibility[key] = value[key];
    });
  }
  return visibility;
};

export const sectionEnabled = (profile, section) =>
  profile?.visibility?.[section] !== false;

const emptyStats = () => ({
  watchlist: 0,
  watched: 0,
  favorites: 0,
  ratings: 0,
  reviews: 0,
  lists: 0,
});

/**
 * Create the user's profile document the first time they sign in. Existing
 * documents are never overwritten so profile edits and stats survive.
 */
export const ensureProfile = async (user) => {
  if (!user?.uid) return null;

  const ref = profileRef(user.uid);
  const snapshot = await getDoc(ref);

  if (snapshot.exists()) {
    const data = snapshot.data();
    const patch = {};
    if (data.displayName === undefined) {
      patch.displayName = authorSnapshot(user).displayName;
    }
    if (data.photoURL === undefined) patch.photoURL = user.photoURL || "";
    if (data.bio === undefined) patch.bio = "";
    if (data.isPublic === undefined) patch.isPublic = false;
    if (
      !data.visibility ||
      PROFILE_SECTIONS.some((key) => data.visibility[key] === undefined)
    ) {
      patch.visibility = normalizeVisibility(data.visibility);
    }
    if (data.stats === undefined) patch.stats = emptyStats();
    if (Object.keys(patch).length) {
      patch.updatedAt = serverTimestamp();
      await setDoc(ref, patch, { merge: true });
    }
    return { ...data, ...patch };
  }

  const profile = {
    uid: user.uid,
    displayName: authorSnapshot(user).displayName,
    photoURL: user.photoURL || "",
    bio: "",
    isPublic: false,
    visibility: defaultVisibility(),
    stats: emptyStats(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(ref, profile);
  return profile;
};

export const getProfile = async (uid) => {
  if (!uid) return null;
  const snapshot = await getDoc(profileRef(uid));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};

export const subscribeProfile = (uid, onData, onError) => {
  if (!uid) return () => {};
  return onSnapshot(
    profileRef(uid),
    (snapshot) => {
      onData(
        snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null
      );
    },
    (error) => onError?.(error)
  );
};

const PROFILE_FIELDS = ["displayName", "photoURL", "bio", "isPublic"];

export const updateProfile = async (uid, patch) => {
  if (!uid) throw new Error("You must be signed in to edit your profile.");
  const changes = {};
  PROFILE_FIELDS.forEach((field) => {
    if (patch[field] !== undefined) changes[field] = patch[field];
  });
  if (
    changes.isPublic !== undefined &&
    typeof changes.isPublic !== "boolean"
  ) {
    throw new Error("Profile visibility must be true or false.");
  }
  if (patch.visibility !== undefined) {
    if (
      !patch.visibility ||
      typeof patch.visibility !== "object" ||
      Array.isArray(patch.visibility)
    ) {
      throw new Error("Section visibility must be a set of true/false values.");
    }
    const keys = Object.keys(patch.visibility);
    if (
      keys.some(
        (key) =>
          !PROFILE_SECTIONS.includes(key) ||
          typeof patch.visibility[key] !== "boolean"
      )
    ) {
      throw new Error(
        "Section visibility only accepts true/false values for library, diary, reviews, and lists."
      );
    }
    if (keys.length) changes.visibility = { ...patch.visibility };
  }
  if (!Object.keys(changes).length) return;
  changes.updatedAt = serverTimestamp();
  await setDoc(profileRef(uid), changes, { merge: true });
};

/**
 * Recompute the denormalized counters shown on a profile. Cheap for normal
 * library sizes and safe to run after each write.
 */
export const refreshStats = async (uid) => {
  if (!uid) return null;

  const library = collection(db, "users", uid, "library");
  const reviews = collection(db, "reviews");
  const lists = collection(db, "lists");

  const [watchlist, watched, favorites, ratings, reviewsCount, listsCount] =
    await Promise.all([
      getCountFromServer(query(library, where("status", "==", "watchlist"))),
      getCountFromServer(query(library, where("status", "==", "watched"))),
      getCountFromServer(query(library, where("favorite", "==", true))),
      getCountFromServer(query(library, where("rating", ">=", RATING_MIN))),
      getCountFromServer(query(reviews, where("uid", "==", uid))),
      getCountFromServer(query(lists, where("uid", "==", uid))),
    ]);

  const stats = {
    watchlist: watchlist.data().count,
    watched: watched.data().count,
    favorites: favorites.data().count,
    ratings: ratings.data().count,
    reviews: reviewsCount.data().count,
    lists: listsCount.data().count,
  };

  await setDoc(
    profileRef(uid),
    { stats, updatedAt: serverTimestamp() },
    { merge: true }
  );
  return stats;
};

/**
 * One-time, idempotent migration from the old `users/{uid}/list` collection to
 * the new `users/{uid}/library` model. Runs as the signed-in user, so it needs
 * no service-account credentials. Each legacy doc becomes a watchlist entry
 * (existing library docs are left untouched). The legacy docs are removed and
 * a flag is stored on the profile so the scan only happens once.
 */
export const migrateLegacyList = async (uid) => {
  if (!uid) return 0;

  const profile = await getDoc(profileRef(uid));
  if (profile.exists() && profile.data()?.migrations?.listToLibrary) return 0;

  const legacy = await getDocs(collection(db, "users", uid, "list"));
  let batch = writeBatch(db);
  let queued = 0;
  let migrated = 0;

  const commitIfNeeded = async () => {
    if (queued >= 400) {
      await batch.commit();
      batch = writeBatch(db);
      queued = 0;
    }
  };

  for (const entry of legacy.docs) {
    const data = entry.data();
    if (data.mediaType && data.tmdbId) {
      const libraryRef = doc(
        db,
        "users",
        uid,
        "library",
        itemKey(data.mediaType, data.tmdbId)
      );
      const existing = await getDoc(libraryRef);
      if (!existing.exists()) {
        batch.set(libraryRef, {
          mediaType: data.mediaType,
          tmdbId: data.tmdbId,
          title: data.title || "",
          posterPath: data.posterPath || "",
          releaseDate: data.releaseDate || "",
          voteAverage: data.voteAverage ?? null,
          status: "watchlist",
          favorite: false,
          liked: false,
          rating: null,
          ratedAt: null,
          watchedAt: null,
          lastWatchedAt: null,
          rewatchCount: 0,
          note: "",
          tags: [],
          addedAt: data.addedAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        queued += 1;
        migrated += 1;
      }
    }

    batch.delete(entry.ref);
    queued += 1;
    await commitIfNeeded();
  }

  if (queued > 0) await batch.commit();

  await setDoc(
    profileRef(uid),
    { migrations: { listToLibrary: true }, updatedAt: serverTimestamp() },
    { merge: true }
  );

  return migrated;
};
