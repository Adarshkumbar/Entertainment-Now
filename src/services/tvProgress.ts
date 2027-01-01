import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import type { FirestoreError } from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import type {
  MediaInput,
  MediaSnapshot,
  TvProgress,
  TvProgressDocument,
} from "../types/domain";
import { listWithIds, withId } from "./firestoreUtils";
import { itemKey, normalizeMedia } from "./media";
import { t } from "../i18n";

export interface EpisodePosition {
  seasonNumber: number;
  episodeNumber: number;
}

export const episodeKey = (
  seasonNumber: number,
  episodeNumber: number
): string => `s${seasonNumber}e${episodeNumber}`;

export const isValidEpisodePosition = (
  seasonNumber: number,
  episodeNumber: number
): boolean =>
  Number.isInteger(seasonNumber) &&
  Number.isInteger(episodeNumber) &&
  seasonNumber >= 1 &&
  seasonNumber <= 1000 &&
  episodeNumber >= 1 &&
  episodeNumber <= 10000;

const progressCol = (uid: string) =>
  collection(db, "users", uid, "tvProgress");

const progressRef = (uid: string, mediaKey: string) =>
  doc(db, "users", uid, "tvProgress", mediaKey);

type TvSnapshot = MediaSnapshot & { mediaType: "tv"; tmdbId: number };

const requireTvSnapshot = (
  media: MediaInput | MediaSnapshot | null | undefined
): TvSnapshot => {
  const snapshot = normalizeMedia(media);
  if (
    snapshot.mediaType !== "tv" ||
    !snapshot.tmdbId ||
    !Number.isFinite(Number(snapshot.tmdbId))
  ) {
    throw new Error(t("errors.missingTitleIdShort"));
  }
  return {
    ...snapshot,
    mediaType: "tv",
    tmdbId: Number(snapshot.tmdbId),
  };
};

const snapshotFields = (snapshot: TvSnapshot) => ({
  mediaType: snapshot.mediaType,
  tmdbId: snapshot.tmdbId,
  title: snapshot.title,
  posterPath: snapshot.posterPath,
  voteAverage: snapshot.voteAverage,
  releaseDate: snapshot.releaseDate,
});

export const getTvProgress = async (
  uid: string | null | undefined,
  mediaKey: string
): Promise<TvProgress | null> => {
  if (!uid) return null;
  const snapshot = await getDoc(progressRef(uid, mediaKey));
  return withId<TvProgressDocument>(snapshot);
};

export const subscribeTvProgress = (
  uid: string | null | undefined,
  mediaKey: string,
  onData: (progress: TvProgress | null) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  return onSnapshot(
    progressRef(uid, mediaKey),
    (snapshot) => {
      onData(withId<TvProgressDocument>(snapshot));
    },
    (error) => onError?.(error)
  );
};

export const subscribeAllTvProgress = (
  uid: string | null | undefined,
  onData: (progress: TvProgress[]) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  const q = query(
    progressCol(uid),
    where("mediaType", "==", "tv"),
    orderBy("updatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<TvProgressDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

type EpisodeChange = EpisodePosition & { watched: boolean };

const applyEpisodeChanges = async (
  uid: string | null | undefined,
  media: MediaInput | MediaSnapshot | null | undefined,
  changes: EpisodeChange[]
): Promise<void> => {
  if (!uid) throw new Error(t("errors.signInTvProgress"));
  if (!changes.length) return;
  changes.forEach(({ seasonNumber, episodeNumber }) => {
    if (!isValidEpisodePosition(seasonNumber, episodeNumber)) {
      throw new Error(t("errors.missingTitleIdShort"));
    }
  });

  const snapshot = requireTvSnapshot(media);
  const mediaKey = itemKey("tv", snapshot.tmdbId);
  const ref = progressRef(uid, mediaKey);

  await runTransaction(db, async (transaction) => {
    const currentSnapshot = await transaction.get(ref);
    const current = currentSnapshot.exists()
      ? (currentSnapshot.data() as TvProgressDocument)
      : null;
    const watchedEpisodes: Record<string, true> = {
      ...(current?.watchedEpisodes || {}),
    };

    changes.forEach(({ seasonNumber, episodeNumber, watched }) => {
      const key = episodeKey(seasonNumber, episodeNumber);
      if (watched) {
        watchedEpisodes[key] = true;
      } else {
        delete watchedEpisodes[key];
      }
    });

    const watchedCount = Object.keys(watchedEpisodes).length;
    if (!watchedCount) {
      if (currentSnapshot.exists()) transaction.delete(ref);
      return;
    }

    transaction.set(ref, {
      ...snapshotFields(snapshot),
      mediaKey,
      watchedEpisodes,
      watchedCount,
      updatedAt: serverTimestamp(),
    });
  });
};

export const setEpisodeWatched = async (
  uid: string | null | undefined,
  media: MediaInput | MediaSnapshot | null | undefined,
  seasonNumber: number,
  episodeNumber: number,
  watched: boolean
): Promise<void> => {
  await applyEpisodeChanges(uid, media, [
    { seasonNumber, episodeNumber, watched },
  ]);
};

export const markEpisodesWatched = async (
  uid: string | null | undefined,
  media: MediaInput | MediaSnapshot | null | undefined,
  episodes: EpisodePosition[],
  watched = true
): Promise<void> => {
  await applyEpisodeChanges(
    uid,
    media,
    episodes.map((episode) => ({ ...episode, watched }))
  );
};

export const clearTvProgress = async (
  uid: string | null | undefined,
  mediaKey: string
): Promise<void> => {
  if (!uid) throw new Error(t("errors.signInTvProgress"));
  await deleteDoc(progressRef(uid, mediaKey));
};
