import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { signOut } from "firebase/auth";
import type { User } from "firebase/auth";
import {
  FaChevronDown,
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

type HubTabKey = "library" | "diary" | "lists" | "discover";

type HubTab = {
  key: HubTabKey;
  label: string;
  title: string;
  subtitle: string;
};

const HUB_TABS: HubTab[] = [
  {
    key: "library",
    label: "Library",
    title: "Your Library",
    subtitle: "Your saved titles, ratings, and watch states",
  },
  {
    key: "diary",
    label: "Diary",
    title: "Your Diary",
    subtitle: "A dated history of what you've watched",
  },
  {
    key: "lists",
    label: "My Lists",
    title: "My Lists",
    subtitle: "Curated collections you've created",
  },
  {
    key: "discover",
    label: "Discover",
    title: "Discover Lists",
    subtitle: "Public collections from the community",
  },
];

const isHubTabKey = (value: string | null): value is HubTabKey =>
  HUB_TABS.some((tab) => tab.key === value);

type AccountMenuProps = {
  user: User;
};

function AccountMenu({ user }: AccountMenuProps) {
  const navigate = useNavigate();
  const { resetWatchRegion } = useWatchRegion();
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfileWithId | null>(null);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [showPrivacyForm, setShowPrivacyForm] = useState(false);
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
      setError("Could not load your profile. Please refresh and try again.");
    });
  }, [user]);

  const togglePublic = async () => {
    setError("");
    try {
      await updateProfile(user.uid, { isPublic: !profile?.isPublic });
    } catch {
      setError("Could not update your profile visibility.");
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
      setError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  };

  const displayName =
    profile?.displayName || user.displayName || user.email || "Account";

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
        <div className="accountMenuPanel" role="menu" aria-label="Account menu">
          <div className="accountMenuIdentity">
            <strong>{profile?.displayName || user.displayName || "Member"}</strong>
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
            <FaPen aria-hidden="true" /> Edit profile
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
            {profile?.isPublic ? "View public profile" : "Preview profile"}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={togglePublic}
            disabled={!profile}
            title={
              profile?.isPublic
                ? sectionEnabled(profile, "library")
                  ? "Profile is public and Library is visible - click to make private"
                  : "Profile is public, Library tab is hidden - click to make private"
                : "Profile is private - click to make public (uses your section settings)"
            }
          >
            {profile?.isPublic ? (
              <FaGlobe aria-hidden="true" />
            ) : (
              <FaLock aria-hidden="true" />
            )}
            Profile visibility: {profile?.isPublic ? "Public" : "Private"}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setShowPrivacyForm(true);
            }}
            disabled={!profile}
            title="Choose which sections appear on your public profile"
          >
            <FaShieldAlt aria-hidden="true" /> Privacy settings
          </button>

          <div className="accountMenuDivider" />

          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            <FaSignOutAlt aria-hidden="true" />
            {signingOut ? "Signing out..." : "Sign out"}
          </button>

          {error && (
            <p className="accountMenuError" role="alert">
              {error}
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
    </div>
  );
}

export default function Library() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get("tab");
  const validRequested: HubTabKey = isHubTabKey(requestedTab)
    ? requestedTab
    : "library";
  const activeTab: HubTabKey = user ? validRequested : "discover";
  const currentTab = HUB_TABS.find((tab) => tab.key === activeTab) || HUB_TABS[0];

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
                {user ? "Your space" : "Public collections"}
              </p>
              <h1>{currentTab.title}</h1>
              <p className="account">{currentTab.subtitle}</p>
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
                  Sign in
                </button>
              )}
            </div>
          </div>

          <div className="hubTabs" role="tablist" aria-label="Library sections">
            {HUB_TABS.map((tab) => {
              const requiresAuth = !user && tab.key !== "discover";
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.key}
                  className={`hubTab ${activeTab === tab.key ? "isActive" : ""}`}
                  title={requiresAuth ? "Sign in to view" : undefined}
                  aria-label={
                    requiresAuth ? `${tab.label} (sign in required)` : undefined
                  }
                  onClick={() => handleTabClick(tab.key)}
                >
                  {tab.label}
                  {requiresAuth && <FaLock aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {user && activeTab === "library" && <LibraryPanel section="library" />}
          {user && activeTab === "diary" && <LibraryPanel section="diary" />}
          {user && activeTab === "lists" && <ListsPanel view="mine" />}
          {activeTab === "discover" && <ListsPanel view="discover" />}
        </ContentWrapper>
      </div>
      <Footer />
    </>
  );
}
