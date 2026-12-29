import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import type {
  RequiredMediaSnapshot,
  ShareDocument,
  ShareItem,
  ShareSnapshot,
} from "../types/domain";
import { withId } from "./firestoreUtils";

export { itemKey } from "./media";

export const shareIdForUser = (uid: string): string => `share_${uid}`;

export const publishShare = async (
  uid: string | null | undefined,
  items: readonly RequiredMediaSnapshot[]
): Promise<string> => {
  if (!uid) throw new Error("You must be signed in to share a list.");
  if (!items.length) throw new Error("Add some titles before sharing.");

  const shareId = shareIdForUser(uid);
  const ref = doc(db, "shares", shareId);
  const existing = await getDoc(ref);
  const existingData = existing.exists()
    ? (existing.data() as Partial<ShareDocument>)
    : null;
  await setDoc(ref, {
    ownerUid: uid,
    items: items.slice(0, 10).map(
      (item, index): ShareItem => ({
        rank: index + 1,
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        title: item.title || "",
        posterPath: item.posterPath || "",
        voteAverage: item.voteAverage ?? null,
        releaseDate: item.releaseDate || "",
      })
    ),
    createdAt: existingData?.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return shareId;
};

export const deleteShare = async (
  uid: string | null | undefined
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to manage your share.");
  await deleteDoc(doc(db, "shares", shareIdForUser(uid)));
};

export const getShare = async (
  shareId: string
): Promise<ShareSnapshot | null> => {
  const snapshot = await getDoc(doc(db, "shares", shareId));
  return withId<ShareDocument>(snapshot);
};
