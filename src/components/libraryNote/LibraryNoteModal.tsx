import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { FaTimes } from "react-icons/fa";

import type { MediaInput, MediaType } from "../../types/domain";
import { setNote, setTags } from "../../services/library";
import { getErrorMessage } from "../../utils/errors";
import { useI18n } from "../../i18n";
import "./style.scss";

type LibraryNoteModalProps = {
  show: boolean;
  onClose?: () => void;
  uid?: string | null;
  mediaType?: MediaType | null;
  id?: number | string | null;
  media?: MediaInput | null;
  initialNote?: string | null;
  initialTags?: string[] | null;
};

const MAX_NOTE = 2000;
const MAX_TAGS = 10;

const cleanTags = (value: string | null | undefined): string[] =>
  [
    ...new Set(
      String(value || "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
    ),
  ].slice(0, MAX_TAGS);

export default function LibraryNoteModal({
  show,
  onClose,
  uid,
  mediaType,
  id,
  media,
  initialNote = "",
  initialTags = [],
}: LibraryNoteModalProps) {
  const { t } = useI18n();
  const [note, setNoteValue] = useState("");
  const [tags, setTagsValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<(() => void) | undefined>(onClose);
  const initialRef = useRef({ initialNote, initialTags });
  closeRef.current = onClose;
  initialRef.current = { initialNote, initialTags };

  useEffect(() => {
    if (!show) return undefined;
    const active = document.activeElement;
    restoreRef.current = active instanceof HTMLElement ? active : null;
    setNoteValue(String(initialRef.current.initialNote || ""));
    setTagsValue(
      Array.isArray(initialRef.current.initialTags)
        ? initialRef.current.initialTags.join(", ")
        : ""
    );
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

  if (!show || !uid || !mediaType || !id) return null;

  const parsedTags = cleanTags(tags);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await Promise.all([
        setNote(uid, mediaType, id, note, media),
        setTags(uid, mediaType, id, parsedTags, media),
      ]);
      onClose?.();
    } catch (err) {
      setError(getErrorMessage(err, t("note.saveError")));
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
        className="libraryNoteModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="libraryNoteTitle"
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
          <div>
            <h2 id="libraryNoteTitle">{t("note.title")}</h2>
            <p className="modalSubtitle">
              {media?.title || media?.name || t("common.thisTitle")}
            </p>
          </div>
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
            <label htmlFor="libraryNoteText">{t("note.noteLabel")}</label>
            <textarea
              ref={fieldRef}
              id="libraryNoteText"
              rows={5}
              maxLength={MAX_NOTE}
              value={note}
              onChange={(event) => setNoteValue(event.target.value)}
              placeholder={t("note.notePlaceholder")}
            />
            <span className="fieldHint">{note.length} / {MAX_NOTE}</span>
          </div>

          <div className="formRow">
            <label htmlFor="libraryNoteTags">{t("note.tagsLabel")}</label>
            <input
              id="libraryNoteTags"
              type="text"
              value={tags}
              onChange={(event) => setTagsValue(event.target.value)}
              placeholder={t("note.tagsPlaceholder")}
            />
            <span className="fieldHint">
              {t("note.tagsHint", {
                count: parsedTags.length,
                max: MAX_TAGS,
              })}
            </span>
            {parsedTags.length > 0 && (
              <div className="tagPreview">
                {parsedTags.map((tag) => (
                  <span key={tag} className="tagChip">
                    {tag}
                  </span>
                ))}
              </div>
            )}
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
              {busy ? t("common.saving") : t("note.saveNote")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
