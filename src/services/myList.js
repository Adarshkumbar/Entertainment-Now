import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";

import { db } from "../utils/firebaseConfig";

export { itemKey } from "./media";

const newShareId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
};

/**
 * Publish the first 10 titles as a publicly readable share snapshot and return
 * the share id. Only the owner can create/delete their share (see rules).
 */
export const createShare = async (uid, items) => {
  if (!uid) throw new Error("You must be signed in to share a list.");
  if (!items.length) throw new Error("Add some titles before sharing.");

  const shareId = newShareId();
  await setDoc(doc(db, "shares", shareId), {
    ownerUid: uid,
    items: items.slice(0, 10).map((item) => ({
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      title: item.title,
      posterPath: item.posterPath,
      voteAverage: item.voteAverage,
      releaseDate: item.releaseDate,
    })),
    createdAt: serverTimestamp(),
  });
  return shareId;
};

export const getShare = async (shareId) => {
  const snapshot = await getDoc(doc(db, "shares", shareId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};
