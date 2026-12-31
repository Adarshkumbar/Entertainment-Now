import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { FaTimes } from "react-icons/fa";

import type { UserProfile } from "../../types/domain";
import { updateProfile } from "../../services/users";
import { getErrorMessage } from "../../utils/errors";
import { useI18n } from "../../i18n";
import "../lists/style.scss";

type ProfileFormModalProps = {
  show: boolean;
  onClose?: () => void;
  uid?: string | null;
  profile?: UserProfile | null;
};

const MAX_NAME = 60;
const MAX_BIO = 280;
const MAX_PHOTO = 500;

export default function ProfileFormModal({
  show,
  onClose,
  uid,
  profile,
}: ProfileFormModalProps) {
  const { t } = useI18n();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [photoURL, setPhotoURL] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<(() => void) | undefined>(onClose);
  const profileRef = useRef(profile);
  closeRef.current = onClose;
  profileRef.current = profile;

  useEffect(() => {
    if (!show) return undefined;
    const active = document.activeElement;
    restoreRef.current = active instanceof HTMLElement ? active : null;
    const current = profileRef.current;
    setDisplayName(current?.displayName || "");
    setBio(current?.bio || "");
    setPhotoURL(current?.photoURL || "");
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
    const name = displayName.trim();
    const photo = photoURL.trim();
    if (!name) {
      setError(t("profileForm.displayNameRequired"));
      return;
    }
    if (photo && !/^https?:\/\//i.test(photo)) {
      setError(t("profileForm.avatarUrlInvalid"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await updateProfile(uid, {
        displayName: name,
        bio: bio.trim(),
        photoURL: photo,
      });
      onClose?.();
    } catch (err) {
      setError(getErrorMessage(err, t("profileForm.saveError")));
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
        aria-labelledby="profileFormTitle"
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
          <h2 id="profileFormTitle">{t("profileForm.editProfile")}</h2>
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
            <label htmlFor="profileNameInput">{t("profileForm.displayName")}</label>
            <input
              ref={fieldRef}
              id="profileNameInput"
              type="text"
              maxLength={MAX_NAME}
              required
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder={t("profileForm.displayNamePlaceholder")}
            />
          </div>

          <div className="formRow">
            <label htmlFor="profileBioInput">{t("profileForm.bio")}</label>
            <textarea
              id="profileBioInput"
              rows={3}
              maxLength={MAX_BIO}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder={t("profileForm.bioPlaceholder")}
            />
            <span className="fieldHint">
              {bio.length} / {MAX_BIO}
            </span>
          </div>

          <div className="formRow">
            <label htmlFor="profilePhotoInput">{t("profileForm.avatarUrl")}</label>
            <input
              id="profilePhotoInput"
              type="url"
              maxLength={MAX_PHOTO}
              value={photoURL}
              onChange={(event) => setPhotoURL(event.target.value)}
              placeholder="https://..."
            />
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
              {busy ? t("common.saving") : t("profileForm.saveProfile")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
