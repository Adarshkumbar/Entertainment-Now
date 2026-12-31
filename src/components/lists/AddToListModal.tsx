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
import { useI18n } from "../../i18n";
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
  const { t } = useI18n();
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
        setError(t("lists.loadError"));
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
  }, [show, uid, t]);

  if (!show || !uid || !media) return null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedId) {
      setError(t("lists.createOrSelect"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await addListItem(selectedId, uid, media, { note });
      onClose?.();
    } catch (err) {
      setError(getErrorMessage(err, t("lists.addError")));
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
            <h2 id="addToListTitle">{t("lists.addToList")}</h2>
            <button
              type="button"
              className="iconBtn"
              onClick={onClose}
              aria-label={t("common.close")}
            >
              <FaTimes aria-hidden="true" />
            </button>
          </div>
          <p className="modalSubtitle">
            {media.title || media.name || t("common.thisTitle")}
          </p>

          {loading ? (
            <p className="fieldHint">{t("lists.loadingLists")}</p>
          ) : lists.length === 0 ? (
            <div className="listsModalEmpty">
              <p>{t("lists.noLists")}</p>
              <button
                type="button"
                className="primaryBtn"
                onClick={() => setShowCreate(true)}
              >
                {t("lists.createAList")}
              </button>
            </div>
          ) : (
            <form onSubmit={submit}>
              <div className="formRow">
                <label htmlFor="addToListSelect">{t("lists.chooseList")}</label>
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
                <label htmlFor="addToListNote">{t("lists.noteOptional")}</label>
                <textarea
                  id="addToListNote"
                  rows={3}
                  maxLength={MAX_ITEM_NOTE}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={t("lists.notePlaceholder")}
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
                  {t("lists.newList")}
                </button>
                <button
                  type="submit"
                  className="primaryBtn"
                  disabled={busy || !selectedId}
                >
                  {busy ? t("common.adding") : t("lists.addToList")}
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
