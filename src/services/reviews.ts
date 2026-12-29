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
import type {
  CollectionReference,
  DocumentReference,
  FirestoreError,
} from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import type {
  AuthUserLike,
  Comment,
  CommentDocument,
  DiaryEntry,
  DiaryEntryDocument,
  LibraryDocument,
  LibraryWrite,
  MediaInput,
  RequiredMediaSnapshot,
  Review,
  ReviewDocument,
  ReviewVote,
  ReviewVoteDocument,
  TimeInput,
  VoteValue,
} from "../types/domain";
import {
  authorSnapshot,
  isResolvedMedia,
  isValidRating,
  itemKey,
  normalizeMedia,
} from "./media";
import { refreshStats } from "./users";
import { listWithIds, withId } from "./firestoreUtils";

export interface WatchEntryOptions {
  watchedOn?: TimeInput;
  rewatch?: boolean;
  rating?: number | null;
  review?: string | null;
  containsSpoilers?: boolean;
  tags?: string[] | null;
}

export type WatchEntryUpdates = WatchEntryOptions;

export interface CommentOptions {
  containsSpoilers?: boolean;
  parentId?: string | null;
}

const diaryCol = (uid: string) => collection(db, "users", uid, "diary");
const diaryRef = (uid: string, entryId: string) =>
  doc(db, "users", uid, "diary", entryId);
const reviewRef = (entryId: string) => doc(db, "reviews", entryId);
const reviewsCol = () => collection(db, "reviews");
const voteRef = (reviewId: string, uid: string) =>
  doc(db, "reviews", reviewId, "votes", uid);
const libraryRef = (uid: string, mediaKey: string) =>
  doc(db, "users", uid, "library", mediaKey);

const MAX_BODY = 20000;
const MAX_COMMENT = 5000;

const diaryRefsForMedia = async (
  uid: string,
  mediaKey: string
): Promise<DocumentReference[]> => {
  const snapshot = await getDocs(
    query(diaryCol(uid), where("mediaKey", "==", mediaKey))
  );
  return snapshot.docs.map((docSnap) => docSnap.ref);
};

const toTimestamp = (value: TimeInput): Timestamp => {
  if (value instanceof Timestamp) return value;
  if (value && typeof value === "object" && "toDate" in value) {
    return Timestamp.fromDate(value.toDate());
  }
  const date = value instanceof Date ? value : new Date(value || Date.now());
  return Timestamp.fromDate(date);
};

const watchedMillis = (value: TimeInput): number => {
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis?: unknown }).toMillis === "function"
  ) {
    return Number((value as { toMillis: () => number }).toMillis());
  }
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : 0;
};

type DiaryMilestone = Pick<DiaryEntryDocument, "watchedOn" | "rewatch">;

const librarySyncChanges = (
  libData: LibraryDocument | null,
  entries: DiaryMilestone[],
  extraChanges: LibraryWrite = {}
): LibraryWrite => {
  const changes: LibraryWrite = {
    ...extraChanges,
    updatedAt: serverTimestamp(),
  };
  if (entries.length) {
    const sorted = [...entries].sort(
      (a, b) => watchedMillis(a.watchedOn) - watchedMillis(b.watchedOn)
    );
    changes.watchedAt = toTimestamp(sorted[0].watchedOn);
    changes.lastWatchedAt = toTimestamp(sorted[sorted.length - 1].watchedOn);
    changes.rewatchCount = sorted.filter(
      (entry) => entry.rewatch === true
    ).length;
  } else {
    changes.watchedAt = null;
    changes.lastWatchedAt = null;
    changes.rewatchCount = 0;
    if (libData?.status === "watched") changes.status = null;
  }
  return changes;
};

interface SnapshotSource extends RequiredMediaSnapshot {
  mediaKey?: string | null;
}

const snapshotFields = (source: SnapshotSource) => ({
  mediaType: source.mediaType,
  tmdbId: source.tmdbId,
  title: source.title || "",
  posterPath: source.posterPath || "",
  voteAverage: source.voteAverage ?? null,
  releaseDate: source.releaseDate || "",
  mediaKey: source.mediaKey || itemKey(source.mediaType, source.tmdbId),
});

const cleanReview = (review: unknown): string =>
  String(review || "")
    .trim()
    .slice(0, MAX_BODY);

const touchStats = (uid: string) => {
  refreshStats(uid).catch(() => {});
};

const DELETE_BATCH_LIMIT = 450;

const reviewChildRefs = (reviewId: string) =>
  Promise.all([
    getDocs(collection(db, "reviews", reviewId, "votes")),
    getDocs(collection(db, "reviews", reviewId, "comments")),
  ]).then(([votes, comments]) => [
    ...votes.docs.map((snap) => snap.ref),
    ...comments.docs.map((snap) => snap.ref),
  ]);

const deleteReviewChildren = async (reviewId: string): Promise<void> => {
  const refs = await reviewChildRefs(reviewId);
  for (let i = 0; i < refs.length; i += DELETE_BATCH_LIMIT) {
    const batch = writeBatch(db);
    refs.slice(i, i + DELETE_BATCH_LIMIT).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
};

const deleteReviewWithChildren = async (reviewId: string): Promise<void> => {
  const refs = await reviewChildRefs(reviewId);
  if (!refs.length) {
    await deleteDoc(reviewRef(reviewId));
    return;
  }
  for (let i = 0; i < refs.length; i += DELETE_BATCH_LIMIT) {
    const batch = writeBatch(db);
    refs.slice(i, i + DELETE_BATCH_LIMIT).forEach((ref) => batch.delete(ref));
    if (i + DELETE_BATCH_LIMIT >= refs.length) {
      batch.delete(reviewRef(reviewId));
    }
    await batch.commit();
  }
};

/**
 * Log a watch (with optional rating and written review). A diary entry is
 * always created; a public review is created only when review text is present.
 * The user's current library state is updated in the same batch.
 */
export const addWatchEntry = async (
  uid: string | null | undefined,
  user: AuthUserLike,
  media: MediaInput | null | undefined,
  options: WatchEntryOptions = {}
): Promise<string> => {
  if (!uid) throw new Error("You must be signed in to log a watch.");

  const snapshot = normalizeMedia(media);
  if (!isResolvedMedia(snapshot)) {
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
  const [libSnapshot, diarySnapshot] = await Promise.all([
    getDoc(libRef),
    getDocs(query(diaryCol(uid), where("mediaKey", "==", mediaKey))),
  ]);
  const libData = libSnapshot.exists()
    ? (libSnapshot.data() as LibraryDocument)
    : null;
  const entries: DiaryMilestone[] = [
    ...diarySnapshot.docs.map(
      (docSnap) => docSnap.data() as DiaryEntryDocument
    ),
    { watchedOn: toTimestamp(watchedOn), rewatch: !!rewatch },
  ];
  const extraChanges: LibraryWrite = {
    ...snapshot,
    status: "watched",
    ...(rating != null
      ? { rating: Number(rating), ratedAt: serverTimestamp() }
      : {}),
  };
  if (!libData) {
    Object.assign(extraChanges, {
      favorite: false,
      liked: false,
      rating: rating == null ? null : Number(rating),
      ratedAt: rating == null ? null : serverTimestamp(),
      note: "",
      tags: [],
      addedAt: serverTimestamp(),
    });
  }

  batch.set(libRef, librarySyncChanges(libData, entries, extraChanges), {
    merge: true,
  });
  await batch.commit();
  touchStats(uid);

  return entryId;
};

export const updateWatchEntry = async (
  uid: string | null | undefined,
  user: AuthUserLike,
  entryId: string,
  updates: WatchEntryUpdates = {}
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to edit a watch.");
  if (updates.rating !== undefined && !isValidRating(updates.rating)) {
    throw new Error("Ratings must be between 0.5 and 10 in half-point steps.");
  }

  const entryRef = diaryRef(uid, entryId);
  const existingEntry = await getDoc(entryRef);
  if (!existingEntry.exists()) throw new Error("That watch entry was not found.");
  const previous = existingEntry.data() as DiaryEntryDocument;
  const previousMediaKey =
    previous.mediaKey || itemKey(previous.mediaType, previous.tmdbId);
  const relatedDiaryRefs = previousMediaKey
    ? await diaryRefsForMedia(uid, previousMediaKey)
    : [];
  const previousBody =
    updates.review !== undefined
      ? cleanReview(updates.review)
      : String(previous.review || "");
  if (!previousBody && previous.hasReview) {
    await deleteReviewChildren(entryId);
  }

  await runTransaction(db, async (transaction) => {
    const entrySnapshot = await transaction.get(entryRef);
    if (!entrySnapshot.exists()) throw new Error("That watch entry was not found.");
    const current = entrySnapshot.data() as DiaryEntryDocument;

    const body =
      updates.review !== undefined
        ? cleanReview(updates.review)
        : String(current.review || "");
    const hasReview = body.length > 0;
    const rating =
      updates.rating !== undefined
        ? updates.rating == null
          ? null
          : Number(updates.rating)
        : current.rating ?? null;

    const entryChanges: Partial<DiaryEntryDocument> = {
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

    const mediaKey =
      current.mediaKey || itemKey(current.mediaType, current.tmdbId);
    const reviewSnapshot = await transaction.get(reviewRef(entryId));
    const libSnapshot = mediaKey
      ? await transaction.get(libraryRef(uid, mediaKey))
      : null;
    const shouldSyncLibrary =
      !!mediaKey && (libSnapshot?.exists() || updates.rating !== undefined);
    const relatedEntries: DiaryEntryDocument[] = [];
    if (shouldSyncLibrary && mediaKey) {
      const linkedRefs =
        previousMediaKey === mediaKey ? relatedDiaryRefs : [];
      let includedCurrentEntry = false;
      for (const ref of linkedRefs) {
        if (ref.id === entryId) {
          includedCurrentEntry = true;
          relatedEntries.push({ ...current, ...entryChanges });
          continue;
        }
        const relatedSnapshot = await transaction.get(ref);
        if (relatedSnapshot.exists()) {
          relatedEntries.push(
            relatedSnapshot.data() as DiaryEntryDocument
          );
        }
      }
      if (!includedCurrentEntry) {
        relatedEntries.push({ ...current, ...entryChanges });
      }
    }

    transaction.set(entryRef, entryChanges, { merge: true });

    if (hasReview) {
      const containsSpoilers =
        updates.containsSpoilers !== undefined
          ? !!updates.containsSpoilers
          : !!current.containsSpoilers;
      if (reviewSnapshot.exists()) {
        transaction.set(
          reviewRef(entryId),
          {
            rating,
            body,
            containsSpoilers,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        transaction.set(reviewRef(entryId), {
          entryId,
          uid,
          author: authorSnapshot(user),
          ...snapshotFields({ ...current, mediaKey }),
          rating,
          body,
          containsSpoilers,
          upvoteCount: 0,
          downvoteCount: 0,
          score: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else if (current.hasReview) {
      transaction.delete(reviewRef(entryId));
    }

    if (shouldSyncLibrary && mediaKey) {
      const extraChanges: LibraryWrite =
        updates.rating !== undefined
          ? { rating, ratedAt: rating == null ? null : serverTimestamp() }
          : {};
      transaction.set(
        libraryRef(uid, mediaKey),
        librarySyncChanges(
          libSnapshot?.exists()
            ? (libSnapshot.data() as LibraryDocument)
            : null,
          relatedEntries,
          extraChanges
        ),
        { merge: true }
      );
    }
  });
  touchStats(uid);
};

export const deleteWatchEntry = async (
  uid: string | null | undefined,
  entryId: string
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to delete a watch.");
  const entryRef = diaryRef(uid, entryId);
  const entrySnapshot = await getDoc(entryRef);
  if (!entrySnapshot.exists()) return;

  const entry = entrySnapshot.data() as DiaryEntryDocument;
  const previewMediaKey =
    entry.mediaKey || itemKey(entry.mediaType, entry.tmdbId);
  const relatedDiaryRefs = previewMediaKey
    ? await diaryRefsForMedia(uid, previewMediaKey)
    : [];
  if (entry?.hasReview || entry?.reviewId === entryId) {
    await deleteReviewWithChildren(entryId);
  }

  const mediaKey = await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(entryRef);
    if (!snapshot.exists()) return null;
    const current = snapshot.data() as DiaryEntryDocument;
    const key = current.mediaKey || itemKey(current.mediaType, current.tmdbId);

    const libSnapshot = key
      ? await transaction.get(libraryRef(uid, key))
      : null;
    const remaining: DiaryEntryDocument[] = [];
    if (key && libSnapshot?.exists()) {
      const linkedRefs =
        previewMediaKey === key ? relatedDiaryRefs : [];
      for (const ref of linkedRefs) {
        if (ref.id === entryId) continue;
        const relatedSnapshot = await transaction.get(ref);
        if (relatedSnapshot.exists()) {
          remaining.push(relatedSnapshot.data() as DiaryEntryDocument);
        }
      }
    }

    transaction.delete(entryRef);

    if (key && libSnapshot?.exists()) {
      transaction.set(
        libraryRef(uid, key),
        librarySyncChanges(
          libSnapshot.data() as LibraryDocument,
          remaining
        ),
        { merge: true }
      );
    }
    return key;
  });

  if (mediaKey) touchStats(uid);
};

export const getReview = async (
  entryId: string | null | undefined
): Promise<Review | null> => {
  if (!entryId) return null;
  const snapshot = await getDoc(reviewRef(entryId));
  return withId<ReviewDocument>(snapshot);
};

export const subscribeUserDiary = (
  uid: string | null | undefined,
  onData: (entries: DiaryEntry[]) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  const q = query(diaryCol(uid), orderBy("watchedOn", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<DiaryEntryDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const subscribeUserReviews = (
  uid: string | null | undefined,
  onData: (reviews: Review[]) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  const q = query(
    reviewsCol(),
    where("uid", "==", uid),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<ReviewDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const subscribeMediaReviews = (
  mediaKey: string | null | undefined,
  onData: (reviews: Review[]) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!mediaKey) return () => {};
  const q = query(
    reviewsCol(),
    where("mediaKey", "==", mediaKey),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<ReviewDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const subscribeRecentReviews = (
  onData: (reviews: Review[]) => void,
  onError?: (error: FirestoreError) => void,
  limitCount = 50
) => {
  const q = query(
    reviewsCol(),
    orderBy("createdAt", "desc"),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<ReviewDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const subscribePopularReviews = (
  onData: (reviews: Review[]) => void,
  onError?: (error: FirestoreError) => void,
  limitCount = 50
) => {
  const q = query(
    reviewsCol(),
    orderBy("score", "desc"),
    orderBy("createdAt", "desc"),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<ReviewDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const subscribeMyVote = (
  reviewId: string | null | undefined,
  uid: string | null | undefined,
  onData: (vote: ReviewVote | null) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!reviewId || !uid) return () => {};
  return onSnapshot(
    voteRef(reviewId, uid),
    (snapshot) => {
      onData(withId<ReviewVoteDocument>(snapshot));
    },
    (error) => onError?.(error)
  );
};

const cleanVote = (value: unknown): VoteValue => {
  const vote = Number(value);
  if (vote !== 1 && vote !== -1) {
    throw new Error("Votes must be an upvote or a downvote.");
  }
  return vote;
};

export const castVote = async (
  reviewId: string,
  uid: string | null | undefined,
  value: number | string
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to vote.");
  const next = cleanVote(value);

  await runTransaction(db, async (transaction) => {
    const parentRef = reviewRef(reviewId);
    const parentSnapshot = await transaction.get(parentRef);
    if (!parentSnapshot.exists()) {
      throw new Error("That review no longer exists.");
    }

    const currentSnapshot = await transaction.get(voteRef(reviewId, uid));
    const currentVote = currentSnapshot.exists()
      ? (currentSnapshot.data() as ReviewVoteDocument)
      : null;
    const previous = currentVote ? cleanVote(currentVote.value) : 0;
    if (previous === next) return;

    const data = parentSnapshot.data() as ReviewDocument;
    const upvoteCount = Number(data.upvoteCount ?? 0);
    const downvoteCount = Number(data.downvoteCount ?? 0);
    const upvoteDelta =
      (next === 1 ? 1 : 0) - (previous === 1 ? 1 : 0);
    const downvoteDelta =
      (next === -1 ? 1 : 0) - (previous === -1 ? 1 : 0);
    const nextUpvotes = upvoteCount + upvoteDelta;
    const nextDownvotes = downvoteCount + downvoteDelta;

    transaction.set(
      voteRef(reviewId, uid),
      {
        uid,
        value: next,
        createdAt: currentVote
          ? currentVote.createdAt ?? serverTimestamp()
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

export const removeVote = async (
  reviewId: string,
  uid: string | null | undefined
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to vote.");

  await runTransaction(db, async (transaction) => {
    const parentRef = reviewRef(reviewId);
    const parentSnapshot = await transaction.get(parentRef);
    if (!parentSnapshot.exists()) {
      throw new Error("That review no longer exists.");
    }

    const currentSnapshot = await transaction.get(voteRef(reviewId, uid));
    if (!currentSnapshot.exists()) return;

    const currentVote = currentSnapshot.data() as ReviewVoteDocument;
    const previous = cleanVote(currentVote.value);
    const data = parentSnapshot.data() as ReviewDocument;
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

export const migrateReviewVoteFields = async (
  uid: string | null | undefined
): Promise<number> => {
  if (!uid) return 0;
  const snapshot = await getDocs(
    query(reviewsCol(), where("uid", "==", uid))
  );
  let batch = writeBatch(db);
  let queued = 0;
  let migrated = 0;

  for (const entry of snapshot.docs) {
    const data = entry.data() as Partial<ReviewDocument>;
    const upvoteCount = Number(data.upvoteCount ?? 0);
    const downvoteCount = Number(data.downvoteCount ?? 0);
    const score = upvoteCount - downvoteCount;
    const needsBackfill =
      data.score == null ||
      data.upvoteCount == null ||
      data.downvoteCount == null ||
      data.score !== score;
    if (!needsBackfill) continue;

    batch.set(
      entry.ref,
      { upvoteCount, downvoteCount, score, updatedAt: serverTimestamp() },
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

  if (queued > 0) await batch.commit();
  return migrated;
};

const addComment = (
  col: CollectionReference,
  uid: string,
  user: AuthUserLike,
  body: string | null | undefined,
  options: CommentOptions = {}
): Promise<string> => {
  const text = String(body || "")
    .trim()
    .slice(0, MAX_COMMENT);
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

const commentCol = (col: CollectionReference) =>
  query(col, orderBy("createdAt", "asc"));

const subscribeComments = (
  col: CollectionReference,
  onData: (comments: Comment[]) => void,
  onError?: (error: FirestoreError) => void
) =>
  onSnapshot(
    commentCol(col),
    (snapshot) => {
      onData(listWithIds<CommentDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );

/** Comments that live under a specific review. */
export const addReviewComment = (
  reviewId: string,
  uid: string | null | undefined,
  user: AuthUserLike,
  body: string | null | undefined,
  options?: CommentOptions
): Promise<string> => {
  if (!uid) throw new Error("You must be signed in to comment.");
  return addComment(
    collection(db, "reviews", reviewId, "comments"),
    uid,
    user,
    body,
    options
  );
};

export const subscribeReviewComments = (
  reviewId: string,
  onData: (comments: Comment[]) => void,
  onError?: (error: FirestoreError) => void
) =>
  subscribeComments(
    collection(db, "reviews", reviewId, "comments"),
    onData,
    onError
  );

export const deleteReviewComment = async (
  reviewId: string,
  commentId: string,
  uid: string
): Promise<void> => {
  const ref = doc(db, "reviews", reviewId, "comments", commentId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    throw new Error("You can only delete your own comment.");
  }
  const data = snapshot.data() as CommentDocument;
  if (data.uid !== uid) {
    throw new Error("You can only delete your own comment.");
  }
  await deleteDoc(ref);
};

/** Title-level discussion threads, independent of any review. */
export const addTitleComment = (
  mediaKey: string,
  uid: string | null | undefined,
  user: AuthUserLike,
  body: string | null | undefined,
  options?: CommentOptions
): Promise<string> => {
  if (!uid) throw new Error("You must be signed in to comment.");
  return addComment(
    collection(db, "media", mediaKey, "comments"),
    uid,
    user,
    body,
    options
  );
};

export const subscribeTitleComments = (
  mediaKey: string,
  onData: (comments: Comment[]) => void,
  onError?: (error: FirestoreError) => void
) =>
  subscribeComments(
    collection(db, "media", mediaKey, "comments"),
    onData,
    onError
  );

export const deleteTitleComment = async (
  mediaKey: string,
  commentId: string,
  uid: string
): Promise<void> => {
  const ref = doc(db, "media", mediaKey, "comments", commentId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    throw new Error("You can only delete your own comment.");
  }
  const data = snapshot.data() as CommentDocument;
  if (data.uid !== uid) {
    throw new Error("You can only delete your own comment.");
  }
  await deleteDoc(ref);
};
