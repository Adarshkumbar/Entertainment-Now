import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  FaBookOpen,
  FaCalendarAlt,
  FaGlobe,
  FaList,
  FaLock,
  FaStar,
  FaTimes,
} from "react-icons/fa";

import type {
  ProfileSection,
  ProfileVisibility,
  UserProfile,
} from "../../types/domain";
import {
  defaultVisibility,
  normalizeVisibility,
  updateProfile,
} from "../../services/users";
import { getErrorMessage } from "../../utils/errors";
import "../lists/style.scss";
import "./privacy.scss";

type PrivacySettingsModalProps = {
  show: boolean;
  onClose?: () => void;
  uid?: string | null;
  profile?: UserProfile | null;
};

type SectionOption = {
  key: ProfileSection;
  label: string;
  icon: typeof FaBookOpen;
  description: string;
  scope: string;
};

const SECTION_OPTIONS: SectionOption[] = [
  {
    key: "library",
    label: "Library",
    icon: FaBookOpen,
    description: "Titles, statuses, and ratings on your profile.",
    scope: "Enforced by Firestore rules. Notes and tags stay private.",
  },
  {
    key: "diary",
    label: "Diary",
    icon: FaCalendarAlt,
    description: "Watch dates, rewatches, and ratings on your profile.",
    scope:
      "Enforced by Firestore rules. Diary review text and tags are never shown.",
  },
  {
    key: "reviews",
    label: "Reviews",
    icon: FaStar,
    description: "The Reviews tab on your profile.",
    scope:
      "Published reviews stay public on the Reviews feed and title pages.",
  },
  {
    key: "lists",
    label: "Lists",
    icon: FaList,
    description: "Lists marked Public on your profile.",
    scope:
      "Only lists with their own Public setting on are ever shown to visitors.",
  },
];

export default function PrivacySettingsModal({
  show,
  onClose,
  uid,
  profile,
}: PrivacySettingsModalProps) {
  const [isPublic, setIsPublic] = useState(false);
  const [sections, setSections] = useState<ProfileVisibility>(
    defaultVisibility
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const initialFocusRef = useRef<HTMLInputElement>(null);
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
    setIsPublic(current?.isPublic === true);
    setSections(normalizeVisibility(current?.visibility));
    setBusy(false);
    setError("");
    initialFocusRef.current?.focus();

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

  const currentVisibility = normalizeVisibility(profile?.visibility);
  const dirty =
    isPublic !== (profile?.isPublic === true) ||
    SECTION_OPTIONS.some((item) => sections[item.key] !== currentVisibility[item.key]);

  const toggleSection = (key: ProfileSection) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await updateProfile(uid, { isPublic, visibility: sections });
      onClose?.();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save privacy settings."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="privacyModalOverlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className="listsModal privacyModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacyModalTitle"
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const focusable =
            event.currentTarget.querySelectorAll<HTMLElement>(
              'button, input:not([type="hidden"]):not([disabled]), [tabindex]:not([tabindex="-1"])'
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
          <h2 id="privacyModalTitle">Privacy settings</h2>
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
          Choose what visitors can see on your public profile. Changes apply
          immediately after saving.
        </p>

        <form onSubmit={submit}>
          <label className="privacyOption privacyMasterOption">
            <span className="privacyOptionText">
              <span className="privacyOptionTitle">
                {isPublic ? (
                  <FaGlobe aria-hidden="true" />
                ) : (
                  <FaLock aria-hidden="true" />
                )}
                Public profile
              </span>
              <span className="privacyOptionDesc">
                {isPublic
                  ? "Visitors can open your profile and see the sections enabled below."
                  : "Your profile page is hidden from visitors. Section switches below apply when you turn this on."}
              </span>
              <span className="privacyOptionScope">
                Turning this off also blocks public library and diary reads in
                Firestore. Shared watchlist links and individually public lists
                or reviews still work.
              </span>
            </span>
            <input
              ref={initialFocusRef}
              type="checkbox"
              className="privacySwitchInput"
              checked={isPublic}
              onChange={(event) => setIsPublic(event.target.checked)}
              aria-label="Public profile"
            />
            <span className="privacySwitch" aria-hidden="true" />
          </label>

          <div className="privacySectionList">
            {SECTION_OPTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <label key={item.key} className="privacyOption">
                  <span className="privacyOptionText">
                    <span className="privacyOptionTitle">
                      <Icon aria-hidden="true" /> {item.label}
                    </span>
                    <span className="privacyOptionDesc">{item.description}</span>
                    <span className="privacyOptionScope">{item.scope}</span>
                  </span>
                  <input
                    type="checkbox"
                    className="privacySwitchInput"
                    checked={sections[item.key]}
                    onChange={() => toggleSection(item.key)}
                    aria-label={`Show ${item.label} on public profile`}
                  />
                  <span className="privacySwitch" aria-hidden="true" />
                </label>
              );
            })}
          </div>

          <p className="privacyNote">
            Your email address, personal notes, tags, and diary review text are
            never displayed on public profile pages.
          </p>

          {error && (
            <p className="formError" role="alert">
              {error}
            </p>
          )}

          <div className="modalActions">
            <button type="button" className="ghostBtn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="primaryBtn"
              disabled={busy || !dirty}
            >
              {busy ? "Saving..." : "Save privacy"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
