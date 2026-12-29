import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";

import { db } from "../utils/firebaseConfig";

export { itemKey } from "./media";

export const shareIdForUser = (uid) => `share_${uid}`;

export const publishShare = async (uid, items) => {
  if (!uid) throw new Error("You must be signed in to share a list.");
  if (!items.length) throw new Error("Add some titles before sharing.");

  const shareId = shareIdForUser(uid);
  const ref = doc(db, "shares", shareId);
  const existing = await getDoc(ref);
  await setDoc(ref, {
    ownerUid: uid,
    items: items.slice(0, 10).map((item, index) => ({
      rank: index + 1,
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      title: item.title || "",
      posterPath: item.posterPath || "",
      voteAverage: item.voteAverage ?? null,
      releaseDate: item.releaseDate || "",
    })),
    createdAt:
      existing.exists() && existing.data().createdAt
        ? existing.data().createdAt
        : serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return shareId;
};

export const deleteShare = async (uid) => {
  if (!uid) throw new Error("You must be signed in to manage your share.");
  await deleteDoc(doc(db, "shares", shareIdForUser(uid)));
};

export const getShare = async (shareId) => {
  const snapshot = await getDoc(doc(db, "shares", shareId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};
