import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import {
  authorSnapshot,
  isValidRating,
  itemKey,
  normalizeMedia,
} from "./media";
import { refreshStats } from "./users";

const diaryCol = (uid) => collection(db, "users", uid, "diary");
const diaryRef = (uid, entryId) => doc(db, "users", uid, "diary", entryId);
const reviewRef = (entryId) => doc(db, "reviews", entryId);
const reviewsCol = () => collection(db, "reviews");
const voteRef = (reviewId, uid) =>
  doc(db, "reviews", reviewId, "votes", uid);
const libraryRef = (uid, mediaKey) =>
  doc(db, "users", uid, "library", mediaKey);

const MAX_BODY = 20000;
const MAX_COMMENT = 5000;

const toTimestamp = (value) => {
  if (value instanceof Timestamp) return value;
  if (value?.toDate) return Timestamp.fromDate(value.toDate());
  const date = value instanceof Date ? value : new Date(value || Date.now());
  return Timestamp.fromDate(date);
};

const snapshotFields = (source) => ({
  mediaType: source.mediaType,
  tmdbId: source.tmdbId,
  title: source.title || "",
  posterPath: source.posterPath || "",
  voteAverage: source.voteAverage ?? null,
  releaseDate: source.releaseDate || "",
  mediaKey: source.mediaKey || itemKey(source.mediaType, source.tmdbId),
});

const cleanReview = (review) => String(review || "").trim().slice(0, MAX_BODY);

const touchStats = (uid) => {
  refreshStats(uid).catch(() => {});
};

/**
 * Log a watch (with optional rating and written review). A diary entry is
 * always created; a public review is created only when review text is present.
 * The user's current library state is updated in the same batch.
 */
export const addWatchEntry = async (uid, user, media, options = {}) => {
  if (!uid) throw new Error("You must be signed in to log a watch.");

  const snapshot = normalizeMedia(media);
  if (!snapshot.tmdbId || !snapshot.mediaType) {
    throw new Error("This title is missing an id or type.");
  }

  const {
    watchedOn = new Date(),
    rewatch = false,
    rating = null,
    review = "",
    containsSpoilers = false,
    tags = [],
  } = options;

  if (!isValidRating(rating)) {
    throw new Error("Ratings must be between 0.5 and 10 in half-point steps.");
  }

  const body = cleanReview(review);
  const hasReview = body.length > 0;
  const mediaKey = itemKey(snapshot.mediaType, snapshot.tmdbId);
  const entryRef = doc(diaryCol(uid));
  const entryId = entryRef.id;
  const author = authorSnapshot(user);

  const batch = writeBatch(db);

  batch.set(entryRef, {
    ...snapshot,
    mediaKey,
    watchedOn: toTimestamp(watchedOn),
    rewatch: !!rewatch,
    rating: rating == null ? null : Number(rating),
    review: body,
    containsSpoilers: !!containsSpoilers,
    tags: Array.isArray(tags) ? tags.slice(0, 10) : [],
    hasReview,
    reviewId: hasReview ? entryId : null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (hasReview) {
    batch.set(reviewRef(entryId), {
      entryId,
      uid,
      author,
      ...snapshotFields({ ...snapshot, mediaKey }),
      rating: rating == null ? null : Number(rating),
      body,
      containsSpoilers: !!containsSpoilers,
      upvoteCount: 0,
      downvoteCount: 0,
      score: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const libRef = libraryRef(uid, mediaKey);
  const libSnapshot = await getDoc(libRef);
  const libData = libSnapshot.exists() ? libSnapshot.data() : null;
  const libChanges = {
    ...snapshot,
    status: "watched",
    lastWatchedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (rating != null) {
    libChanges.rating = Number(rating);
    libChanges.ratedAt = serverTimestamp();
  }
  if (!libData?.watchedAt) libChanges.watchedAt = serverTimestamp();
  if (!libData) {
    Object.assign(libChanges, {
      favorite: false,
      liked: false,
      rating: rating == null ? null : Number(rating),
      ratedAt: rating == null ? null : serverTimestamp(),
      rewatchCount: rewatch ? 1 : 0,
      note: "",
      tags: [],
      addedAt: serverTimestamp(),
    });
  } else if (rewatch) {
    libChanges.rewatchCount = (libData.rewatchCount || 0) + 1;
  }

  batch.set(libRef, libChanges, { merge: true });
  await batch.commit();
  touchStats(uid);

  return entryId;
};

export const updateWatchEntry = async (
  uid,
  user,
  entryId,
  updates = {}
) => {
  if (!uid) throw new Error("You must be signed in to edit a watch.");
  if (updates.rating !== undefined && !isValidRating(updates.rating)) {
    throw new Error("Ratings must be between 0.5 and 10 in half-point steps.");
  }

  const entryRef = diaryRef(uid, entryId);
  const entrySnapshot = await getDoc(entryRef);
  if (!entrySnapshot.exists()) throw new Error("That watch entry was not found.");
  const entry = entrySnapshot.data();

  const body =
    updates.review !== undefined
      ? cleanReview(updates.review)
      : String(entry.review || "");
  const hasReview = body.length > 0;
  const rating =
    updates.rating !== undefined
      ? updates.rating == null
        ? null
        : Number(updates.rating)
      : entry.rating ?? null;

  const batch = writeBatch(db);
  const entryChanges = {
    review: body,
    hasReview,
    reviewId: hasReview ? entryId : null,
    updatedAt: serverTimestamp(),
  };
  if (updates.watchedOn !== undefined) {
    entryChanges.watchedOn = toTimestamp(updates.watchedOn);
  }
  if (updates.rewatch !== undefined) entryChanges.rewatch = !!updates.rewatch;
  if (updates.rating !== undefined) entryChanges.rating = rating;
  if (updates.containsSpoilers !== undefined) {
    entryChanges.containsSpoilers = !!updates.containsSpoilers;
  }
  if (updates.tags !== undefined) {
    entryChanges.tags = Array.isArray(updates.tags)
      ? updates.tags.slice(0, 10)
      : [];
  }
  batch.set(entryRef, entryChanges, { merge: true });

  if (hasReview) {
    const ref = reviewRef(entryId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      batch.set(
        ref,
        {
          rating,
          body,
          containsSpoilers:
            updates.containsSpoilers !== undefined
              ? !!updates.containsSpoilers
              : !!entry.containsSpoilers,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      batch.set(ref, {
        entryId,
        uid,
        author: authorSnapshot(user),
        ...snapshotFields({ ...entry, mediaKey: entry.mediaKey }),
        rating,
        body,
        containsSpoilers:
          updates.containsSpoilers !== undefined
            ? !!updates.containsSpoilers
            : !!entry.containsSpoilers,
        upvoteCount: 0,
        downvoteCount: 0,
        score: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } else if (entry.hasReview) {
    batch.delete(reviewRef(entryId));
  }

  if (updates.rating !== undefined && entry.mediaKey) {
    batch.set(
      libraryRef(uid, entry.mediaKey),
      {
        rating,
        ratedAt: rating == null ? null : serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  await batch.commit();
  touchStats(uid);
};

export const deleteWatchEntry = async (uid, entryId) => {
  if (!uid) throw new Error("You must be signed in to delete a watch.");
  const entrySnapshot = await getDoc(diaryRef(uid, entryId));
  if (!entrySnapshot.exists()) return;

  const entry = entrySnapshot.data();
  const batch = writeBatch(db);
  batch.delete(entrySnapshot.ref);

  if (entry?.hasReview || entry?.reviewId === entryId) {
    const reviewSnapshot = await getDoc(reviewRef(entryId));
    if (reviewSnapshot.exists()) batch.delete(reviewSnapshot.ref);
  }

  await batch.commit();
  touchStats(uid);
};

export const getReview = async (entryId) => {
  if (!entryId) return null;
  const snapshot = await getDoc(reviewRef(entryId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};

export const subscribeUserDiary = (uid, onData, onError) => {
  if (!uid) return () => {};
  const q = query(diaryCol(uid), orderBy("watchedOn", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const subscribeUserReviews = (uid, onData, onError) => {
  if (!uid) return () => {};
  const q = query(
    reviewsCol(),
    where("uid", "==", uid),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const subscribeMediaReviews = (mediaKey, onData, onError) => {
  if (!mediaKey) return () => {};
  const q = query(
    reviewsCol(),
    where("mediaKey", "==", mediaKey),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const subscribeRecentReviews = (onData, onError, limitCount = 50) => {
  const q = query(
    reviewsCol(),
    orderBy("createdAt", "desc"),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const subscribePopularReviews = (onData, onError, limitCount = 50) => {
  const q = query(
    reviewsCol(),
    orderBy("score", "desc"),
    orderBy("createdAt", "desc"),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const subscribeMyVote = (reviewId, uid, onData, onError) => {
  if (!reviewId || !uid) return () => {};
  return onSnapshot(
    voteRef(reviewId, uid),
    (snapshot) => {
      onData(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
    },
    (error) => onError?.(error)
  );
};

const cleanVote = (value) => {
  const vote = Number(value);
  if (vote !== 1 && vote !== -1) {
    throw new Error("Votes must be an upvote or a downvote.");
  }
  return vote;
};

export const castVote = async (reviewId, uid, value) => {
  if (!uid) throw new Error("You must be signed in to vote.");
  const next = cleanVote(value);

  await runTransaction(db, async (transaction) => {
    const parentRef = reviewRef(reviewId);
    const parentSnapshot = await transaction.get(parentRef);
    if (!parentSnapshot.exists()) {
      throw new Error("That review no longer exists.");
    }

    const currentSnapshot = await transaction.get(voteRef(reviewId, uid));
    const previous = currentSnapshot.exists()
      ? cleanVote(currentSnapshot.data().value)
      : 0;
    if (previous === next) return;

    const data = parentSnapshot.data();
    const upvoteCount = Number(data.upvoteCount ?? 0);
    const downvoteCount = Number(data.downvoteCount ?? 0);
    const upvoteDelta = (next === 1 ? 1 : 0) - (previous === 1 ? 1 : 0);
    const downvoteDelta = (next === -1 ? 1 : 0) - (previous === -1 ? 1 : 0);
    const nextUpvotes = upvoteCount + upvoteDelta;
    const nextDownvotes = downvoteCount + downvoteDelta;

    transaction.set(
      voteRef(reviewId, uid),
      {
        uid,
        value: next,
        createdAt: currentSnapshot.exists()
          ? currentSnapshot.data().createdAt ?? serverTimestamp()
          : serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    transaction.update(parentRef, {
      upvoteCount: nextUpvotes,
      downvoteCount: nextDownvotes,
      score: nextUpvotes - nextDownvotes,
      updatedAt: serverTimestamp(),
    });
  });
};

export const removeVote = async (reviewId, uid) => {
  if (!uid) throw new Error("You must be signed in to vote.");

  await runTransaction(db, async (transaction) => {
    const parentRef = reviewRef(reviewId);
    const parentSnapshot = await transaction.get(parentRef);
    if (!parentSnapshot.exists()) {
      throw new Error("That review no longer exists.");
    }

    const currentSnapshot = await transaction.get(voteRef(reviewId, uid));
    if (!currentSnapshot.exists()) return;

    const previous = cleanVote(currentSnapshot.data().value);
    const data = parentSnapshot.data();
    const upvoteCount = Number(data.upvoteCount ?? 0);
    const downvoteCount = Number(data.downvoteCount ?? 0);
    const nextUpvotes = upvoteCount - (previous === 1 ? 1 : 0);
    const nextDownvotes = downvoteCount - (previous === -1 ? 1 : 0);

    transaction.delete(voteRef(reviewId, uid));
    transaction.update(parentRef, {
      upvoteCount: nextUpvotes,
      downvoteCount: nextDownvotes,
      score: nextUpvotes - nextDownvotes,
      updatedAt: serverTimestamp(),
    });
  });
};

export const migrateReviewVoteFields = async (uid) => {
  if (!uid) return 0;
  const snapshot = await getDocs(
    query(reviewsCol(), where("uid", "==", uid))
  );
  let batch = writeBatch(db);
  let queued = 0;
  let migrated = 0;

  for (const entry of snapshot.docs) {
    const data = entry.data();
    if (
      data.score == null ||
      data.upvoteCount == null ||
      data.downvoteCount == null
    ) {
      const upvoteCount = Number(data.upvoteCount ?? 0);
      const downvoteCount = Number(data.downvoteCount ?? 0);
      batch.set(
        entry.ref,
        {
          upvoteCount,
          downvoteCount,
          score: upvoteCount - downvoteCount,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      queued += 1;
      migrated += 1;
      if (queued >= 400) {
        await batch.commit();
        batch = writeBatch(db);
        queued = 0;
      }
    }
  }

  if (queued > 0) await batch.commit();
  return migrated;
};

const addComment = (col, uid, user, body, options = {}) => {
  const text = String(body || "").trim().slice(0, MAX_COMMENT);
  if (!text) throw new Error("Write something before posting.");
  const ref = doc(col);
  return setDoc(ref, {
    uid,
    author: authorSnapshot(user),
    body: text,
    containsSpoilers: !!options.containsSpoilers,
    parentId: options.parentId || null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }).then(() => ref.id);
};

const commentCol = (col) => query(col, orderBy("createdAt", "asc"));

const subscribeComments = (col, onData, onError) =>
  onSnapshot(
    commentCol(col),
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );

/** Comments that live under a specific review. */
export const addReviewComment = (reviewId, uid, user, body, options) => {
  if (!uid) throw new Error("You must be signed in to comment.");
  return addComment(
    collection(db, "reviews", reviewId, "comments"),
    uid,
    user,
    body,
    options
  );
};

export const subscribeReviewComments = (reviewId, onData, onError) =>
  subscribeComments(
    collection(db, "reviews", reviewId, "comments"),
    onData,
    onError
  );

export const deleteReviewComment = async (reviewId, commentId, uid) => {
  const ref = doc(db, "reviews", reviewId, "comments", commentId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists() || snapshot.data().uid !== uid) {
    throw new Error("You can only delete your own comment.");
  }
  await deleteDoc(ref);
};

/** Title-level discussion threads, independent of any review. */
export const addTitleComment = (mediaKey, uid, user, body, options) => {
  if (!uid) throw new Error("You must be signed in to comment.");
  return addComment(
    collection(db, "media", mediaKey, "comments"),
    uid,
    user,
    body,
    options
  );
};

export const subscribeTitleComments = (mediaKey, onData, onError) =>
  subscribeComments(
    collection(db, "media", mediaKey, "comments"),
    onData,
    onError
  );

export const deleteTitleComment = async (mediaKey, commentId, uid) => {
  const ref = doc(db, "media", mediaKey, "comments", commentId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists() || snapshot.data().uid !== uid) {
    throw new Error("You can only delete your own comment.");
  }
  await deleteDoc(ref);
};
