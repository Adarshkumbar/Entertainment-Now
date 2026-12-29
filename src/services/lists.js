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

import { db } from "../utils/firebaseConfig";
import { authorSnapshot, itemKey, normalizeMedia } from "./media";
import { refreshStats } from "./users";

const listsCol = () => collection(db, "lists");
const listRef = (listId) => doc(db, "lists", listId);
const itemsCol = (listId) => collection(db, "lists", listId, "items");
const itemRef = (listId, mediaKey) =>
  doc(db, "lists", listId, "items", mediaKey);

const touchStats = (uid) => {
  refreshStats(uid).catch(() => {});
};

const assertOwner = async (listId, uid) => {
  const snapshot = await getDoc(listRef(listId));
  if (!snapshot.exists()) throw new Error("That list was not found.");
  if (snapshot.data().uid !== uid) {
    throw new Error("You can only change your own lists.");
  }
  return snapshot.data();
};

export const createList = async (uid, user, options = {}) => {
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

export const updateList = async (listId, uid, patch = {}) => {
  await assertOwner(listId, uid);
  const changes = {};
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

export const deleteList = async (listId, uid) => {
  await assertOwner(listId, uid);
  const items = await getDocs(itemsCol(listId));
  const batch = writeBatch(db);
  items.docs.forEach((entry) => batch.delete(entry.ref));
  batch.delete(listRef(listId));
  await batch.commit();
  touchStats(uid);
};

export const getList = async (listId) => {
  if (!listId) return null;
  const snapshot = await getDoc(listRef(listId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
};

export const subscribeUserLists = (uid, onData, onError) => {
  if (!uid) return () => {};
  const q = query(
    listsCol(),
    where("uid", "==", uid),
    orderBy("updatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const subscribePublicUserLists = (uid, onData, onError) => {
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
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const subscribePublicLists = (onData, onError, limitCount = 24) => {
  const q = query(
    listsCol(),
    where("isPublic", "==", true),
    orderBy("updatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs
          .slice(0, limitCount)
          .map((entry) => ({ id: entry.id, ...entry.data() }))
      );
    },
    (error) => onError?.(error)
  );
};

export const subscribeListItems = (listId, onData, onError) => {
  if (!listId) return () => {};
  const q = query(itemsCol(listId), orderBy("order", "asc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
    },
    (error) => onError?.(error)
  );
};

export const addListItem = async (listId, uid, media, options = {}) => {
  if (!uid) throw new Error("You must be signed in to edit a list.");
  const list = await assertOwner(listId, uid);
  const snapshot = normalizeMedia(media);
  if (!snapshot.tmdbId || !snapshot.mediaType) {
    throw new Error("This title is missing an id or type.");
  }

  const key = itemKey(snapshot.mediaType, snapshot.tmdbId);
  const ref = itemRef(listId, key);
  const existing = await getDoc(ref);

  const order =
    options.order != null
      ? Number(options.order)
      : existing.exists()
      ? existing.data().order
      : (list.itemCount || 0) + 1;

  const batch = writeBatch(db);
  batch.set(
    ref,
    {
      ...snapshot,
      mediaKey: key,
      order,
      note: String(options.note || existing.data()?.note || "")
        .trim()
        .slice(0, 500),
      addedAt: existing.exists()
        ? existing.data().addedAt || serverTimestamp()
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  if (!existing.exists()) {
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

export const removeListItem = async (listId, uid, mediaKey) => {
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

export const updateListItem = async (listId, uid, mediaKey, patch = {}) => {
  await assertOwner(listId, uid);
  const changes = {};
  if (patch.order !== undefined) changes.order = Number(patch.order);
  if (patch.note !== undefined) {
    changes.note = String(patch.note).trim().slice(0, 500);
  }
  if (!Object.keys(changes).length) return;
  changes.updatedAt = serverTimestamp();
  await setDoc(itemRef(listId, mediaKey), changes, { merge: true });
};
