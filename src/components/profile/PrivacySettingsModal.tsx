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
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";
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
  labelKey: TranslationKey;
  icon: typeof FaBookOpen;
  descriptionKey: TranslationKey;
  scopeKey: TranslationKey;
};

const SECTION_OPTIONS: SectionOption[] = [
  {
    key: "library",
    labelKey: "privacy.libraryLabel",
    icon: FaBookOpen,
    descriptionKey: "privacy.libraryDescription",
    scopeKey: "privacy.libraryHint",
  },
  {
    key: "diary",
    labelKey: "privacy.diaryLabel",
    icon: FaCalendarAlt,
    descriptionKey: "privacy.diaryDescription",
    scopeKey: "privacy.diaryHint",
  },
  {
    key: "reviews",
    labelKey: "privacy.reviewsLabel",
    icon: FaStar,
    descriptionKey: "privacy.reviewsDescription",
    scopeKey: "privacy.reviewsHint",
  },
  {
    key: "lists",
    labelKey: "privacy.listsLabel",
    icon: FaList,
    descriptionKey: "privacy.listsDescription",
    scopeKey: "privacy.listsHint",
  },
];

export default function PrivacySettingsModal({
  show,
  onClose,
  uid,
  profile,
}: PrivacySettingsModalProps) {
  const { t } = useI18n();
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
      setError(getErrorMessage(err, t("privacy.saveError")));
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
          <h2 id="privacyModalTitle">{t("privacy.title")}</h2>
          <button
            type="button"
            className="iconBtn"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>
        <p className="modalSubtitle">{t("privacy.body")}</p>

        <form onSubmit={submit}>
          <label className="privacyOption privacyMasterOption">
            <span className="privacyOptionText">
              <span className="privacyOptionTitle">
                {isPublic ? (
                  <FaGlobe aria-hidden="true" />
                ) : (
                  <FaLock aria-hidden="true" />
                )}
                {t("privacy.publicProfile")}
              </span>
              <span className="privacyOptionDesc">
                {isPublic
                  ? t("privacy.publicDescription")
                  : t("privacy.privateDescription")}
              </span>
              <span className="privacyOptionScope">
                {t("privacy.blockNote")}
              </span>
            </span>
            <input
              ref={initialFocusRef}
              type="checkbox"
              className="privacySwitchInput"
              checked={isPublic}
              onChange={(event) => setIsPublic(event.target.checked)}
              aria-label={t("privacy.publicProfile")}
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
                      <Icon aria-hidden="true" /> {t(item.labelKey)}
                    </span>
                    <span className="privacyOptionDesc">
                      {t(item.descriptionKey)}
                    </span>
                    <span className="privacyOptionScope">
                      {t(item.scopeKey)}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    className="privacySwitchInput"
                    checked={sections[item.key]}
                    onChange={() => toggleSection(item.key)}
                    aria-label={t("privacy.showOnProfile", {
                      label: t(item.labelKey),
                    })}
                  />
                  <span className="privacySwitch" aria-hidden="true" />
                </label>
              );
            })}
          </div>

          <p className="privacyNote">{t("privacy.emailNote")}</p>

          {error && (
            <p className="formError" role="alert">
              {error}
            </p>
          )}

          <div className="modalActions">
            <button type="button" className="ghostBtn" onClick={onClose}>
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              className="primaryBtn"
              disabled={busy || !dirty}
            >
              {busy ? t("common.saving") : t("privacy.savePrivacy")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
