import type { DocumentSnapshot, QueryDocumentSnapshot } from "firebase/firestore";

import type { WithId } from "../types/domain";

export const withId = <T>(snapshot: DocumentSnapshot): WithId<T> | null => {
  if (!snapshot.exists()) return null;
  return { ...(snapshot.data() as T), id: snapshot.id };
};

export const listWithIds = <T>(
  snapshots: QueryDocumentSnapshot[]
): WithId<T>[] =>
  snapshots.map((snapshot) => ({
    ...(snapshot.data() as T),
    id: snapshot.id,
  }));
