import { useEffect, useRef, useState } from "react";
import { FaTimes } from "react-icons/fa";

import { setNote, setTags } from "../../services/library";
import "./style.scss";

const MAX_NOTE = 2000;
const MAX_TAGS = 10;

const cleanTags = (value) =>
  [...new Set(String(value || "").split(",").map((tag) => tag.trim()).filter(Boolean))]
    .slice(0, MAX_TAGS);

export default function LibraryNoteModal({
  show,
  onClose,
  uid,
  mediaType,
  id,
  media,
  initialNote = "",
  initialTags = [],
}) {
  const [note, setNoteValue] = useState("");
  const [tags, setTagsValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldRef = useRef(null);
  const restoreRef = useRef(null);
  const closeRef = useRef(onClose);
  const initialRef = useRef({ initialNote, initialTags });
  closeRef.current = onClose;
  initialRef.current = { initialNote, initialTags };

  useEffect(() => {
    if (!show) return undefined;
    restoreRef.current = document.activeElement;
    setNoteValue(String(initialRef.current.initialNote || ""));
    setTagsValue(
      Array.isArray(initialRef.current.initialTags)
        ? initialRef.current.initialTags.join(", ")
        : ""
    );
    setBusy(false);
    setError("");
    fieldRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") closeRef.current?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      restoreRef.current?.focus?.();
    };
  }, [show]);

  if (!show || !uid || !mediaType || !id) return null;

  const parsedTags = cleanTags(tags);

  const submit = async (event) => {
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
      setError(err?.message || "Could not save your note and tags.");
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
          const focusable = event.currentTarget.querySelectorAll(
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
            <h2 id="libraryNoteTitle">Private note &amp; tags</h2>
            <p className="modalSubtitle">
              {media?.title || media?.name || "This title"}
            </p>
          </div>
          <button
            type="button"
            className="iconBtn"
            onClick={onClose}
            aria-label="Close"
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="formRow">
            <label htmlFor="libraryNoteText">Note (private)</label>
            <textarea
              ref={fieldRef}
              id="libraryNoteText"
              rows={5}
              maxLength={MAX_NOTE}
              value={note}
              onChange={(event) => setNoteValue(event.target.value)}
              placeholder="Why did you watch it? What stood out?"
            />
            <span className="fieldHint">{note.length} / {MAX_NOTE}</span>
          </div>

          <div className="formRow">
            <label htmlFor="libraryNoteTags">Tags (comma separated)</label>
            <input
              id="libraryNoteTags"
              type="text"
              value={tags}
              onChange={(event) => setTagsValue(event.target.value)}
              placeholder="rewatch, cozy, sci-fi"
            />
            <span className="fieldHint">
              {parsedTags.length} / {MAX_TAGS} tags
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
              Cancel
            </button>
            <button type="submit" className="primaryBtn" disabled={busy}>
              {busy ? "Saving…" : "Save note"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
