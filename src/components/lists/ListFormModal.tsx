import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { FaTimes } from "react-icons/fa";

import type { AuthUserLike, CuratedList } from "../../types/domain";
import { createList, updateList } from "../../services/lists";
import { getErrorMessage } from "../../utils/errors";
import { useI18n } from "../../i18n";
import "./style.scss";

type ListFormModalProps = {
  show: boolean;
  onClose?: () => void;
  onSaved?: (listId: string) => void;
  uid?: string | null;
  user?: AuthUserLike | null;
  list?: CuratedList | null;
};

const MAX_TITLE = 120;
const MAX_DESCRIPTION = 2000;

export default function ListFormModal({
  show,
  onClose,
  onSaved,
  uid,
  user,
  list = null,
}: ListFormModalProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [isRanked, setIsRanked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<(() => void) | undefined>(onClose);
  const listRef = useRef(list);
  closeRef.current = onClose;
  listRef.current = list;

  useEffect(() => {
    if (!show) return undefined;
    const active = document.activeElement;
    restoreRef.current = active instanceof HTMLElement ? active : null;
    const current = listRef.current;
    setTitle(current?.title || "");
    setDescription(current?.description || "");
    setIsPublic(!!current?.isPublic);
    setIsRanked(!!current?.isRanked);
    setBusy(false);
    setError("");
    fieldRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      restoreRef.current?.focus();
    };
  }, [show]);

  if (!show || !uid) return null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = { title, description, isPublic, isRanked };
      const listId = list?.id
        ? await updateList(list.id, uid, payload).then(() => list.id)
        : await createList(uid, user ?? {}, payload);
      onSaved?.(listId);
      onClose?.();
    } catch (err) {
      setError(getErrorMessage(err, t("lists.saveError")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modalOverlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className="listsModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="listFormTitle"
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const focusable =
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button, textarea, input:not([type="hidden"])'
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
          <h2 id="listFormTitle">
            {list ? t("lists.editList") : t("lists.createListTitle")}
          </h2>
          <button
            type="button"
            className="iconBtn"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="formRow">
            <label htmlFor="listTitleInput">{t("lists.titleLabel")}</label>
            <input
              ref={fieldRef}
              id="listTitleInput"
              type="text"
              maxLength={MAX_TITLE}
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t("lists.titlePlaceholder")}
            />
          </div>

          <div className="formRow">
            <label htmlFor="listDescriptionInput">
              {t("lists.descriptionLabel")}
            </label>
            <textarea
              id="listDescriptionInput"
              rows={3}
              maxLength={MAX_DESCRIPTION}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t("lists.descriptionPlaceholder")}
            />
            <span className="fieldHint">
              {description.length} / {MAX_DESCRIPTION}
            </span>
          </div>

          <div className="modalToggles">
            <label className="toggleRow">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(event) => setIsPublic(event.target.checked)}
              />
              <span>{t("lists.publicList")}</span>
            </label>
            <label className="toggleRow">
              <input
                type="checkbox"
                checked={isRanked}
                onChange={(event) => setIsRanked(event.target.checked)}
              />
              <span>{t("lists.rankedList")}</span>
            </label>
          </div>

          {error && (
            <p className="formError" role="alert">
              {error}
            </p>
          )}

          <div className="modalActions">
            <button type="button" className="ghostBtn" onClick={onClose}>
              {t("common.cancel")}
            </button>
            <button type="submit" className="primaryBtn" disabled={busy}>
              {busy
                ? t("common.saving")
                : list
                ? t("watchLog.saveChanges")
                : t("lists.createList")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
