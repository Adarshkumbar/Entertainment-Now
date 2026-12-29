import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { FirestoreError } from "firebase/firestore";

import { db } from "../utils/firebaseConfig";
import type {
  AuthUserLike,
  CuratedList,
  CuratedListDocument,
  ListItem,
  ListItemDocument,
  MediaInput,
} from "../types/domain";
import {
  authorSnapshot,
  isResolvedMedia,
  itemKey,
  normalizeMedia,
} from "./media";
import { refreshStats } from "./users";
import { listWithIds, withId } from "./firestoreUtils";

export interface ListCreateOptions {
  title?: string | null;
  description?: string | null;
  isPublic?: boolean;
  isRanked?: boolean;
}

export interface ListUpdatePatch {
  title?: string | null;
  description?: string | null;
  isPublic?: boolean;
  isRanked?: boolean;
}

export interface ListItemAddOptions {
  order?: number | string | null;
  note?: string | null;
}

export interface ListItemUpdatePatch {
  order?: number | string;
  note?: string | null;
}

const listsCol = () => collection(db, "lists");
const listRef = (listId: string) => doc(db, "lists", listId);
const itemsCol = (listId: string) => collection(db, "lists", listId, "items");
const itemRef = (listId: string, mediaKey: string) =>
  doc(db, "lists", listId, "items", mediaKey);

const touchStats = (uid: string) => {
  refreshStats(uid).catch(() => {});
};

const assertOwner = async (
  listId: string,
  uid: string
): Promise<CuratedListDocument> => {
  const snapshot = await getDoc(listRef(listId));
  if (!snapshot.exists()) throw new Error("That list was not found.");
  const data = snapshot.data() as CuratedListDocument;
  if (data.uid !== uid) {
    throw new Error("You can only change your own lists.");
  }
  return data;
};

export const createList = async (
  uid: string | null | undefined,
  user: AuthUserLike,
  options: ListCreateOptions = {}
): Promise<string> => {
  if (!uid) throw new Error("You must be signed in to create a list.");
  const title = String(options.title || "").trim().slice(0, 120);
  if (!title) throw new Error("Give your list a title.");

  const ref = doc(listsCol());
  await setDoc(ref, {
    uid,
    owner: authorSnapshot(user),
    title,
    description: String(options.description || "").trim().slice(0, 2000),
    isPublic: !!options.isPublic,
    isRanked: !!options.isRanked,
    itemCount: 0,
    coverPosterPath: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  touchStats(uid);
  return ref.id;
};

export const updateList = async (
  listId: string,
  uid: string,
  patch: ListUpdatePatch = {}
): Promise<void> => {
  await assertOwner(listId, uid);
  const changes: Partial<CuratedListDocument> = {};
  if (patch.title !== undefined) {
    const title = String(patch.title).trim().slice(0, 120);
    if (!title) throw new Error("Give your list a title.");
    changes.title = title;
  }
  if (patch.description !== undefined) {
    changes.description = String(patch.description).trim().slice(0, 2000);
  }
  if (patch.isPublic !== undefined) changes.isPublic = !!patch.isPublic;
  if (patch.isRanked !== undefined) changes.isRanked = !!patch.isRanked;
  if (!Object.keys(changes).length) return;
  changes.updatedAt = serverTimestamp();
  await setDoc(listRef(listId), changes, { merge: true });
};

export const deleteList = async (
  listId: string,
  uid: string
): Promise<void> => {
  await assertOwner(listId, uid);
  const items = await getDocs(itemsCol(listId));
  const batch = writeBatch(db);
  items.docs.forEach((entry) => batch.delete(entry.ref));
  batch.delete(listRef(listId));
  await batch.commit();
  touchStats(uid);
};

export const getList = async (
  listId: string | null | undefined
): Promise<CuratedList | null> => {
  if (!listId) return null;
  const snapshot = await getDoc(listRef(listId));
  return withId<CuratedListDocument>(snapshot);
};

export const subscribeUserLists = (
  uid: string | null | undefined,
  onData: (lists: CuratedList[]) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  const q = query(
    listsCol(),
    where("uid", "==", uid),
    orderBy("updatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<CuratedListDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const subscribePublicUserLists = (
  uid: string | null | undefined,
  onData: (lists: CuratedList[]) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!uid) return () => {};
  const q = query(
    listsCol(),
    where("uid", "==", uid),
    where("isPublic", "==", true),
    orderBy("updatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<CuratedListDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const subscribePublicLists = (
  onData: (lists: CuratedList[]) => void,
  onError?: (error: FirestoreError) => void,
  limitCount = 24
) => {
  const q = query(
    listsCol(),
    where("isPublic", "==", true),
    orderBy("updatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        listWithIds<CuratedListDocument>(snapshot.docs).slice(0, limitCount)
      );
    },
    (error) => onError?.(error)
  );
};

export const subscribeListItems = (
  listId: string | null | undefined,
  onData: (items: ListItem[]) => void,
  onError?: (error: FirestoreError) => void
) => {
  if (!listId) return () => {};
  const q = query(itemsCol(listId), orderBy("order", "asc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(listWithIds<ListItemDocument>(snapshot.docs));
    },
    (error) => onError?.(error)
  );
};

export const addListItem = async (
  listId: string,
  uid: string,
  media: MediaInput | null | undefined,
  options: ListItemAddOptions = {}
): Promise<void> => {
  if (!uid) throw new Error("You must be signed in to edit a list.");
  const list = await assertOwner(listId, uid);
  const snapshot = normalizeMedia(media);
  if (!isResolvedMedia(snapshot)) {
    throw new Error("This title is missing an id or type.");
  }

  const key = itemKey(snapshot.mediaType, snapshot.tmdbId);
  const ref = itemRef(listId, key);
  const existing = await getDoc(ref);
  const existingData = existing.exists()
    ? (existing.data() as ListItemDocument)
    : null;

  const order =
    options.order != null
      ? Number(options.order)
      : existingData
      ? existingData.order
      : (list.itemCount || 0) + 1;

  const batch = writeBatch(db);
  batch.set(
    ref,
    {
      ...snapshot,
      mediaKey: key,
      order,
      note: String(options.note || existingData?.note || "")
        .trim()
        .slice(0, 500),
      addedAt: existingData
        ? existingData.addedAt || serverTimestamp()
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  if (!existingData) {
    batch.set(
      listRef(listId),
      {
        itemCount: increment(1),
        coverPosterPath: snapshot.posterPath || list.coverPosterPath || "",
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  await batch.commit();
};

export const removeListItem = async (
  listId: string,
  uid: string,
  mediaKey: string
): Promise<void> => {
  await assertOwner(listId, uid);
  const batch = writeBatch(db);
  batch.delete(itemRef(listId, mediaKey));
  batch.set(
    listRef(listId),
    { itemCount: increment(-1), updatedAt: serverTimestamp() },
    { merge: true }
  );
  await batch.commit();
};

export const updateListItem = async (
  listId: string,
  uid: string,
  mediaKey: string,
  patch: ListItemUpdatePatch = {}
): Promise<void> => {
  await assertOwner(listId, uid);
  const changes: Partial<
    Pick<ListItemDocument, "order" | "note" | "updatedAt">
  > = {};
  if (patch.order !== undefined) changes.order = Number(patch.order);
  if (patch.note !== undefined) {
    changes.note = String(patch.note).trim().slice(0, 500);
  }
  if (!Object.keys(changes).length) return;
  changes.updatedAt = serverTimestamp();
  await setDoc(itemRef(listId, mediaKey), changes, { merge: true });
};
