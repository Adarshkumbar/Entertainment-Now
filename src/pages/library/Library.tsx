import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { signOut } from "firebase/auth";
import type { User } from "firebase/auth";
import {
  FaChevronDown,
  FaDownload,
  FaGlobe,
  FaLock,
  FaPen,
  FaShieldAlt,
  FaSignOutAlt,
  FaUserCircle,
} from "react-icons/fa";

import "./library.scss";

import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import ProfileFormModal from "../../components/profile/ProfileFormModal";
import PrivacySettingsModal from "../../components/profile/PrivacySettingsModal";
import DataPortabilityModal from "../../components/dataPortability/DataPortabilityModal";
import { firebaseAuth } from "../../utils/firebaseConfig";
import { useAuth } from "../../context/AuthContext";
import {
  sectionEnabled,
  subscribeProfile,
  updateProfile,
} from "../../services/users";
import { useWatchRegion } from "../../context/WatchRegionContext";
import type { UserProfileWithId } from "../../types/domain";
import { LibraryPanel } from "../myList/MyList";
import { ListsPanel } from "../lists/Lists";
import TonightPicker from "../../components/tonight/TonightPicker";
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";

type HubTabKey = "library" | "tonight" | "diary" | "lists" | "discover";

type HubTab = {
  key: HubTabKey;
  labelKey: TranslationKey;
  titleKey: TranslationKey;
  subtitleKey: TranslationKey;
};

const HUB_TABS: HubTab[] = [
  {
    key: "library",
    labelKey: "library.hubTitle",
    titleKey: "library.yourLibrary",
    subtitleKey: "library.yourLibrarySubtitle",
  },
  {
    key: "tonight",
    labelKey: "library.tonight",
    titleKey: "library.tonightTitle",
    subtitleKey: "library.tonightSubtitle",
  },
  {
    key: "diary",
    labelKey: "library.diary",
    titleKey: "library.yourDiary",
    subtitleKey: "library.yourDiarySubtitle",
  },
  {
    key: "lists",
    labelKey: "library.myLists",
    titleKey: "library.myLists",
    subtitleKey: "library.myListsSubtitle",
  },
  {
    key: "discover",
    labelKey: "library.discover",
    titleKey: "library.discoverLists",
    subtitleKey: "library.discoverSubtitle",
  },
];

const isHubTabKey = (value: string | null): value is HubTabKey =>
  HUB_TABS.some((tab) => tab.key === value);

type AccountMenuProps = {
  user: User;
};

function AccountMenu({ user }: AccountMenuProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { resetWatchRegion } = useWatchRegion();
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfileWithId | null>(null);
  const [error, setError] = useState<TranslationKey | "">("");
  const [signingOut, setSigningOut] = useState(false);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [showPrivacyForm, setShowPrivacyForm] = useState(false);
  const [showDataModal, setShowDataModal] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        !menuRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    setProfile(null);
    return subscribeProfile(user.uid, setProfile, () => {
      setError("library.profileLoadError");
    });
  }, [user]);

  const togglePublic = async () => {
    setError("");
    try {
      await updateProfile(user.uid, { isPublic: !profile?.isPublic });
    } catch {
      setError("library.visibilityError");
    }
  };

  const handleSignOut = async () => {
    setError("");
    setSigningOut(true);
    try {
      await signOut(firebaseAuth);
      resetWatchRegion();
      setOpen(false);
      navigate("/");
    } catch {
      setError("library.signOutError");
    } finally {
      setSigningOut(false);
    }
  };

  const displayName =
    profile?.displayName || user.displayName || user.email || t("nav.account");

  return (
    <div className="accountMenu" ref={menuRef}>
      <button
        type="button"
        className="accountMenuTrigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setError("");
          setOpen((value) => !value);
        }}
      >
        <FaUserCircle aria-hidden="true" />
        <span className="accountMenuName">{displayName}</span>
        <FaChevronDown aria-hidden="true" />
      </button>

      {open && (
        <div
          className="accountMenuPanel"
          role="menu"
          aria-label={t("library.accountMenu")}
        >
          <div className="accountMenuIdentity">
            <strong>
              {profile?.displayName || user.displayName || t("common.member")}
            </strong>
            {user.email && <span>{user.email}</span>}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setShowProfileForm(true);
            }}
            disabled={!profile}
          >
            <FaPen aria-hidden="true" /> {t("library.editProfile")}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              navigate(`/u/${user.uid}`);
            }}
          >
            {profile?.isPublic ? (
              <FaGlobe aria-hidden="true" />
            ) : (
              <FaLock aria-hidden="true" />
            )}
            {profile?.isPublic
              ? t("library.viewPublicProfile")
              : t("library.previewProfile")}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={togglePublic}
            disabled={!profile}
            title={
              profile?.isPublic
                ? sectionEnabled(profile, "library")
                  ? t("library.visibilityPublic")
                  : t("library.visibilityPublicLibraryHidden")
                : t("library.visibilityPrivate")
            }
          >
            {profile?.isPublic ? (
              <FaGlobe aria-hidden="true" />
            ) : (
              <FaLock aria-hidden="true" />
            )}
            {t("library.profileVisibility")}{" "}
            {profile?.isPublic ? t("common.public") : t("common.private")}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setShowPrivacyForm(true);
            }}
            disabled={!profile}
            title={t("library.privacyTitle")}
          >
            <FaShieldAlt aria-hidden="true" /> {t("library.privacySettings")}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setShowDataModal(true);
            }}
          >
            <FaDownload aria-hidden="true" /> {t("library.dataPortability")}
          </button>

          <div className="accountMenuDivider" />

          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            <FaSignOutAlt aria-hidden="true" />
            {signingOut ? t("library.signingOut") : t("library.signOut")}
          </button>

          {error && (
            <p className="accountMenuError" role="alert">
              {t(error)}
            </p>
          )}
        </div>
      )}

      <ProfileFormModal
        show={showProfileForm}
        onClose={() => setShowProfileForm(false)}
        uid={user.uid}
        profile={profile}
      />

      <PrivacySettingsModal
        show={showPrivacyForm}
        onClose={() => setShowPrivacyForm(false)}
        uid={user.uid}
        profile={profile}
      />

      {showDataModal && (
        <DataPortabilityModal
          show={showDataModal}
          onClose={() => setShowDataModal(false)}
          uid={user.uid}
          user={user}
        />
      )}
    </div>
  );
}

export default function Library() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get("tab");
  const validRequested: HubTabKey = isHubTabKey(requestedTab)
    ? requestedTab
    : "library";
  const activeTab: HubTabKey = user ? validRequested : "discover";
  const currentTab =
    HUB_TABS.find((tab) => tab.key === activeTab) || HUB_TABS[0];

  const handleTabClick = (key: HubTabKey) => {
    if (!user && key !== "discover") {
      navigate("/login", { state: { from: `/lists?tab=${key}` } });
      return;
    }
    setSearchParams({ tab: key });
  };

  return (
    <>
      <Header />
      <div className="myListPage libraryHubPage">
        <ContentWrapper>
          <div className="myListHeader libraryHubHeader">
            <div>
              <p className="libraryEyebrow">
                {user ? t("library.yourSpace") : t("library.publicCollections")}
              </p>
              <h1>{t(currentTab.titleKey)}</h1>
              <p className="account">{t(currentTab.subtitleKey)}</p>
            </div>
            <div className="actions">
              {user ? (
                <AccountMenu user={user} />
              ) : (
                <button
                  type="button"
                  className="shareBtn"
                  onClick={() =>
                    navigate("/login", {
                      state: { from: "/lists?tab=discover" },
                    })
                  }
                >
                  {t("common.signIn")}
                </button>
              )}
            </div>
          </div>

          <div
            className="hubTabs"
            role="tablist"
            aria-label={t("library.sectionsAria")}
          >
            {HUB_TABS.map((tab) => {
              const requiresAuth = !user && tab.key !== "discover";
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.key}
                  className={`hubTab ${activeTab === tab.key ? "isActive" : ""}`}
                  title={requiresAuth ? t("library.signInToView") : undefined}
                  aria-label={
                    requiresAuth
                      ? t("library.signInRequired", {
                          label: t(tab.labelKey),
                        })
                      : undefined
                  }
                  onClick={() => handleTabClick(tab.key)}
                >
                  {t(tab.labelKey)}
                  {requiresAuth && <FaLock aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {user && activeTab === "library" && <LibraryPanel section="library" />}
          {user && activeTab === "tonight" && <TonightPicker />}
          {user && activeTab === "diary" && <LibraryPanel section="diary" />}
          {user && activeTab === "lists" && <ListsPanel view="mine" />}
          {activeTab === "discover" && <ListsPanel view="discover" />}
        </ContentWrapper>
      </div>
      <Footer />
    </>
  );
}
