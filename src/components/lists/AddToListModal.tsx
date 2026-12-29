import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { FaTimes } from "react-icons/fa";

import type {
  AuthUserLike,
  CuratedList,
  MediaInput,
} from "../../types/domain";
import { addListItem, subscribeUserLists } from "../../services/lists";
import { getErrorMessage } from "../../utils/errors";
import ListFormModal from "./ListFormModal";
import "./style.scss";

type AddToListModalProps = {
  show: boolean;
  onClose?: () => void;
  uid?: string | null;
  user?: AuthUserLike | null;
  media?: MediaInput | null;
};

const MAX_ITEM_NOTE = 500;

export default function AddToListModal({
  show,
  onClose,
  uid,
  user,
  media,
}: AddToListModalProps) {
  const [lists, setLists] = useState<CuratedList[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const restoreRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<(() => void) | undefined>(onClose);
  const createRef = useRef(showCreate);
  closeRef.current = onClose;
  createRef.current = showCreate;

  useEffect(() => {
    if (!show || !uid) return undefined;
    const active = document.activeElement;
    restoreRef.current = active instanceof HTMLElement ? active : null;
    setLoading(true);
    setError("");
    setNote("");
    setShowCreate(false);

    const unsubscribe = subscribeUserLists(
      uid,
      (data) => {
        setLists(data);
        setSelectedId((prev) => prev || data[0]?.id || "");
        setLoading(false);
      },
      () => {
        setError("Could not load your lists.");
        setLoading(false);
      }
    );

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !createRef.current) closeRef.current?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      unsubscribe();
      window.removeEventListener("keydown", onKeyDown);
      restoreRef.current?.focus();
    };
  }, [show, uid]);

  if (!show || !uid || !media) return null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedId) {
      setError("Create or select a list first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await addListItem(selectedId, uid, media, { note });
      onClose?.();
    } catch (err) {
      setError(getErrorMessage(err, "Could not add this title to your list."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div
        className="modalOverlay"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !showCreate) onClose?.();
        }}
      >
        <div
          className="listsModal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="addToListTitle"
          onKeyDown={(event) => {
            if (event.key !== "Tab") return;
            const focusable =
              event.currentTarget.querySelectorAll<HTMLElement>(
                'button, textarea, select, input:not([type="hidden"])'
              );
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first.focus();
            }
          }}
        >
          <div className="modalHead">
            <h2 id="addToListTitle">Add to list</h2>
            <button
              type="button"
              className="iconBtn"
              onClick={onClose}
              aria-label="Close"
            >
              <FaTimes aria-hidden="true" />
            </button>
          </div>
          <p className="modalSubtitle">
            {media.title || media.name || "This title"}
          </p>

          {loading ? (
            <p className="fieldHint">Loading your lists…</p>
          ) : lists.length === 0 ? (
            <div className="listsModalEmpty">
              <p>You don&apos;t have any lists yet.</p>
              <button
                type="button"
                className="primaryBtn"
                onClick={() => setShowCreate(true)}
              >
                Create a list
              </button>
            </div>
          ) : (
            <form onSubmit={submit}>
              <div className="formRow">
                <label htmlFor="addToListSelect">Choose a list</label>
                <select
                  id="addToListSelect"
                  value={selectedId}
                  onChange={(event) => setSelectedId(event.target.value)}
                >
                  {lists.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} ({item.itemCount || 0})
                    </option>
                  ))}
                </select>
              </div>

              <div className="formRow">
                <label htmlFor="addToListNote">Note (optional)</label>
                <textarea
                  id="addToListNote"
                  rows={3}
                  maxLength={MAX_ITEM_NOTE}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Why does it belong on this list?"
                />
                <span className="fieldHint">
                  {note.length} / {MAX_ITEM_NOTE}
                </span>
              </div>

              {error && (
                <p className="formError" role="alert">
                  {error}
                </p>
              )}

              <div className="modalActions">
                <button
                  type="button"
                  className="ghostBtn"
                  onClick={() => setShowCreate(true)}
                >
                  New list
                </button>
                <button
                  type="submit"
                  className="primaryBtn"
                  disabled={busy || !selectedId}
                >
                  {busy ? "Adding…" : "Add to list"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <ListFormModal
        show={showCreate}
        onClose={() => setShowCreate(false)}
        onSaved={(listId) => setSelectedId(listId)}
        uid={uid}
        user={user}
      />
    </>
  );
}
