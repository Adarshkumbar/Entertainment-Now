import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import dayjs from "dayjs";
import type { Timestamp } from "firebase/firestore";
import { FaGlobe, FaLock, FaPen, FaShieldAlt } from "react-icons/fa";

import "../myList/mylist.scss";
import "../lists/lists.scss";
import "./profile.scss";

import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import Img from "../../components/lazyLoadImage/Img";
import Spinner from "../../components/spinner/Spinner";
import PosterFallback from "../../assets/no-poster.png";
import ReviewCard from "../../components/reviews/ReviewCard";
import ProfileFormModal from "../../components/profile/ProfileFormModal";
import PrivacySettingsModal from "../../components/profile/PrivacySettingsModal";
import { useAuth } from "../../context/AuthContext";
import { subscribeLibrary } from "../../services/library";
import {
  subscribePublicUserLists,
  subscribeUserLists,
} from "../../services/lists";
import {
  subscribeUserDiary,
  subscribeUserReviews,
} from "../../services/reviews";
import {
  sectionEnabled,
  subscribeProfile,
} from "../../services/users";
import type { RootState } from "../../store/store";
import type {
  CuratedList,
  DiaryEntry,
  LibraryEntry,
  ProfileSection,
  ProfileStats,
  Review,
  UserProfileWithId,
  WatchStatus,
} from "../../types/domain";

type ProfileTab = {
  key: ProfileSection;
  label: string;
};

type ProfileStatus = "loading" | "ready" | "unavailable" | "error";

const TABS: ProfileTab[] = [
  { key: "library", label: "Library" },
  { key: "diary", label: "Diary" },
  { key: "reviews", label: "Reviews" },
  { key: "lists", label: "Lists" },
];

const STATUS_LABELS: Record<WatchStatus, string> = {
  watchlist: "Watchlist",
  watching: "Watching",
  watched: "Watched",
  dropped: "Dropped",
};

const EMPTY_LOADED: Record<ProfileSection, boolean> = {
  library: false,
  diary: false,
  reviews: false,
  lists: false,
};

const EMPTY_ERRORS: Record<ProfileSection, string> = {
  library: "",
  diary: "",
  reviews: "",
  lists: "",
};

const formatDate = (value: Timestamp | null | undefined) =>
  value ? dayjs(value.toDate()).format("MMM D, YYYY") : "";

const mediaPath = (item: { mediaType: string; tmdbId: number | string }) =>
  `/${item.mediaType === "tv" ? "tv" : "movie"}/${item.tmdbId}`;

export default function PublicProfile() {
  const { uid } = useParams<{ uid: string }>();
  const { user } = useAuth();
  const { url } = useSelector((state: RootState) => state.home);
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfileWithId | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>("loading");
  const [tab, setTab] = useState<ProfileSection>("library");
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [diary, setDiary] = useState<DiaryEntry[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [lists, setLists] = useState<CuratedList[]>([]);
  const [loadedSections, setLoadedSections] =
    useState<Record<ProfileSection, boolean>>(EMPTY_LOADED);
  const [sectionErrors, setSectionErrors] =
    useState<Record<ProfileSection, string>>(EMPTY_ERRORS);
  const [showEdit, setShowEdit] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const isOwner = !!user && user.uid === uid;
  const canView =
    profileStatus === "ready" &&
    !!profile &&
    (isOwner || profile.isPublic === true);

  const canReadLibrary = canView && (isOwner || sectionEnabled(profile, "library"));
  const canReadDiary = canView && (isOwner || sectionEnabled(profile, "diary"));
  const canReadReviews = canView && (isOwner || sectionEnabled(profile, "reviews"));
  const canReadLists = canView && (isOwner || sectionEnabled(profile, "lists"));

  useEffect(() => {
    setProfileStatus("loading");
    setProfile(null);
    setLibrary([]);
    setDiary([]);
    setReviews([]);
    setLists([]);
    setLoadedSections(EMPTY_LOADED);
    setSectionErrors(EMPTY_ERRORS);
    setShowEdit(false);
    setShowPrivacy(false);

    if (!uid) {
      setProfileStatus("unavailable");
      return undefined;
    }

    return subscribeProfile(
      uid,
      (data) => {
        if (!data) {
          setProfile(null);
          setProfileStatus("unavailable");
          return;
        }
        setProfile(data);
        setProfileStatus("ready");
      },
      (err) => {
        setProfile(null);
        setProfileStatus(
          err?.code === "permission-denied" ? "unavailable" : "error"
        );
      }
    );
  }, [uid, user?.uid, reloadKey]);

  useEffect(() => {
    if (!canReadLibrary) {
      setLibrary([]);
      return undefined;
    }
    return subscribeLibrary(
      uid,
      (data) => {
        setLibrary(data);
        setLoadedSections((prev) => ({ ...prev, library: true }));
        setSectionErrors((prev) => ({ ...prev, library: "" }));
      },
      () => {
        setLibrary([]);
        setLoadedSections((prev) => ({ ...prev, library: true }));
        setSectionErrors((prev) => ({
          ...prev,
          library: "Could not load library titles right now.",
        }));
      }
    );
  }, [uid, canReadLibrary]);

  useEffect(() => {
    if (!canReadDiary) {
      setDiary([]);
      return undefined;
    }
    return subscribeUserDiary(
      uid,
      (data) => {
        setDiary(data);
        setLoadedSections((prev) => ({ ...prev, diary: true }));
        setSectionErrors((prev) => ({ ...prev, diary: "" }));
      },
      () => {
        setDiary([]);
        setLoadedSections((prev) => ({ ...prev, diary: true }));
        setSectionErrors((prev) => ({
          ...prev,
          diary: "Could not load diary entries right now.",
        }));
      }
    );
  }, [uid, canReadDiary]);

  useEffect(() => {
    if (!canReadReviews) {
      setReviews([]);
      return undefined;
    }
    return subscribeUserReviews(
      uid,
      (data) => {
        setReviews(data);
        setLoadedSections((prev) => ({ ...prev, reviews: true }));
        setSectionErrors((prev) => ({ ...prev, reviews: "" }));
      },
      () => {
        setReviews([]);
        setLoadedSections((prev) => ({ ...prev, reviews: true }));
        setSectionErrors((prev) => ({
          ...prev,
          reviews: "Could not load reviews right now.",
        }));
      }
    );
  }, [uid, canReadReviews]);

  useEffect(() => {
    if (!canReadLists) {
      setLists([]);
      return undefined;
    }
    const handleData = (data: CuratedList[]) => {
      setLists(isOwner ? data : data.filter((item) => item.isPublic === true));
      setLoadedSections((prev) => ({ ...prev, lists: true }));
      setSectionErrors((prev) => ({ ...prev, lists: "" }));
    };
    const handleError = () => {
      setLists([]);
      setLoadedSections((prev) => ({ ...prev, lists: true }));
      setSectionErrors((prev) => ({
        ...prev,
        lists: "Could not load lists right now.",
      }));
    };
    if (isOwner) return subscribeUserLists(uid, handleData, handleError);
    return subscribePublicUserLists(uid, handleData, handleError);
  }, [uid, canReadLists, isOwner]);

  const posterFor = (item: { posterPath: string }) =>
    item.posterPath && url?.poster
      ? url.poster + item.posterPath
      : PosterFallback;

  const stats: Partial<ProfileStats> = profile?.stats || {};
  const name = profile?.displayName || "Member";
  const visibleTabs: ProfileTab[] = canView
    ? TABS.filter((item) => isOwner || sectionEnabled(profile, item.key))
    : [];
  const activeTab: ProfileSection | null = visibleTabs.some(
    (item) => item.key === tab
  )
    ? tab
    : visibleTabs[0]?.key || null;
  const hiddenLabels = TABS.filter(
    (item) => !sectionEnabled(profile, item.key)
  ).map((item) => item.label);

  const openLogin = () =>
    navigate("/login", { state: { from: `/u/${uid}` } });

  const renderUnavailable = () => (
    <div className="emptyState profilePrivateState">
      <div className="stateIcon" aria-hidden="true">
        <FaLock />
      </div>
      <p>
        {profileStatus === "error"
          ? "Could not load this profile"
          : "This profile is private"}
      </p>
      <span>
        {profileStatus === "error"
          ? "Something went wrong while loading this profile. Please try again later."
          : "This profile is private or no longer available. You can still browse public lists and titles."}
      </span>
      <div className="emptyStateActions">
        {profileStatus === "error" && (
          <button
            type="button"
            className="primaryStateBtn"
            onClick={() => setReloadKey((value) => value + 1)}
          >
            Try again
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate("/lists?tab=discover")}
        >
          Browse lists
        </button>
        <button type="button" onClick={() => navigate("/explore/movie")}>
          Explore titles
        </button>
        {!user && profileStatus !== "error" && (
          <button
            type="button"
            className="primaryStateBtn"
            onClick={openLogin}
          >
            Sign in
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Header />
      <div className="myListPage profilePage">
        <ContentWrapper>
          {profileStatus === "loading" ? (
            <div className="sectionLoading">
              <Spinner />
            </div>
          ) : !canView || !profile ? (
            renderUnavailable()
          ) : (
            <>
              <div className="myListHeader profileHeader">
                <div className="profileIdentity">
                  {profile.photoURL ? (
                    <Img className="profileAvatar" src={profile.photoURL} />
                  ) : (
                    <div className="profileAvatar fallback">
                      {name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="profileIdentityText">
                    <h1>{name}</h1>
                    {profile.bio && <p className="account">{profile.bio}</p>}
                    <div className="listMeta profileStats">
                      <span>
                        {profile.isPublic ? (
                          <>
                            <FaGlobe aria-hidden="true" /> Public profile
                          </>
                        ) : (
                          <>
                            <FaLock aria-hidden="true" /> Private profile
                          </>
                        )}
                      </span>
                      {canReadLibrary && (
                        <>
                          <span>{stats.watched ?? 0} watched</span>
                          <span>{stats.watchlist ?? 0} watchlist</span>
                          <span>{stats.ratings ?? 0} ratings</span>
                        </>
                      )}
                      {canReadReviews && (
                        <span>{stats.reviews ?? 0} reviews</span>
                      )}
                      {canReadLists && (
                        <span>
                          {isOwner ? stats.lists ?? lists.length : lists.length}{" "}
                          lists
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {isOwner && (
                  <div className="actions">
                    <button
                      type="button"
                      className="visibilityBtn"
                      onClick={() => setShowPrivacy(true)}
                    >
                      <FaShieldAlt aria-hidden="true" /> Privacy
                    </button>
                    <button
                      type="button"
                      className="visibilityBtn"
                      onClick={() => setShowEdit(true)}
                    >
                      <FaPen aria-hidden="true" /> Edit profile
                    </button>
                    <button
                      type="button"
                      className="shareBtn"
                      onClick={() => navigate("/lists?tab=library")}
                    >
                      My library
                    </button>
                  </div>
                )}
              </div>

              {isOwner && !profile.isPublic && (
                <div className="profileNotice">
                  <FaLock aria-hidden="true" />
                  <div>
                    <strong>Your profile is private.</strong>
                    <span>
                      Only you can see this page. Enable Public profile in
                      Privacy settings to share the sections you choose.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPrivacy(true)}
                  >
                    Privacy settings
                  </button>
                </div>
              )}

              {isOwner && profile.isPublic && hiddenLabels.length > 0 && (
                <div className="profileNotice">
                  <FaShieldAlt aria-hidden="true" />
                  <div>
                    <strong>Some sections are hidden from visitors.</strong>
                    <span>
                      Hidden: {hiddenLabels.join(", ")}. Only you see these tabs
                      with a Hidden badge.
                    </span>
                  </div>
                </div>
              )}

              {visibleTabs.length === 0 ? (
                <div className="emptyState">
                  <p>No public sections on this profile yet.</p>
                  <span>
                    This member has turned off all profile sections. Check back
                    later or explore public lists and titles.
                  </span>
                  <div className="emptyStateActions">
                    <button
                      type="button"
                      onClick={() => navigate("/lists?tab=discover")}
                    >
                      Browse lists
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/explore/movie")}
                    >
                      Explore titles
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className="listTabs profileTabs"
                    role="tablist"
                    aria-label="Profile sections"
                  >
                    {visibleTabs.map((item) => {
                      const isHiddenSection =
                        isOwner && !sectionEnabled(profile, item.key);
                      return (
                        <button
                          key={item.key}
                          id={`profile-tab-${item.key}`}
                          type="button"
                          role="tab"
                          aria-selected={activeTab === item.key}
                          aria-controls={`profile-panel-${item.key}`}
                          className={`${
                            activeTab === item.key ? "isActive" : ""
                          } ${isHiddenSection ? "isHiddenSection" : ""}`.trim()}
                          onClick={() => setTab(item.key)}
                        >
                          {item.label}
                          {isHiddenSection && (
                            <span className="hiddenTabBadge">
                              <FaLock aria-hidden="true" /> Hidden
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="profileTabPanel"
                    role="tabpanel"
                    id={`profile-panel-${activeTab}`}
                    aria-labelledby={`profile-tab-${activeTab}`}
                  >
                    {activeTab === "library" &&
                    (sectionErrors.library ? (
                      <div className="emptyState">
                        <p>Could not load library</p>
                        <span>{sectionErrors.library}</span>
                      </div>
                    ) : !loadedSections.library ? (
                      <div className="sectionLoading">
                        <Spinner />
                      </div>
                    ) : library.length === 0 ? (
                      <div className="emptyState">
                        <p>
                          {isOwner
                            ? "No library titles to show yet."
                            : "No library titles to show."}
                        </p>
                        {isOwner && (
                          <>
                            <span>
                              Add titles from any movie or show page to build
                              your library.
                            </span>
                            <div className="emptyStateActions">
                              <button
                                type="button"
                                onClick={() => navigate("/explore/movie")}
                              >
                                Explore titles
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="profileGrid">
                        {library.slice(0, 48).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className="profileTitleCard"
                            onClick={() => navigate(mediaPath(item))}
                          >
                            <Img src={posterFor(item)} />
                            <strong>{item.title || "Untitled"}</strong>
                            <span className="listItemMeta">
                              {item.status
                                ? STATUS_LABELS[item.status]
                                : "Untracked"}
                              {item.rating != null
                                ? ` - ${Number(item.rating).toFixed(1)}/10`
                                : ""}
                            </span>
                          </button>
                        ))}
                      </div>
                    ))}

                  {activeTab === "diary" &&
                    (sectionErrors.diary ? (
                      <div className="emptyState">
                        <p>Could not load diary</p>
                        <span>{sectionErrors.diary}</span>
                      </div>
                    ) : !loadedSections.diary ? (
                      <div className="sectionLoading">
                        <Spinner />
                      </div>
                    ) : diary.length === 0 ? (
                      <div className="emptyState">
                        <p>
                          {isOwner
                            ? "No diary entries yet."
                            : "No diary entries to show."}
                        </p>
                      </div>
                    ) : (
                      <div className="listItems">
                        {diary.slice(0, 30).map((item) => (
                          <div key={item.id} className="listItemRow profileDiaryRow">
                            <div
                              className="listItemPoster"
                              role="button"
                              tabIndex={0}
                              onClick={() => navigate(mediaPath(item))}
                              onKeyDown={(event) => {
                                if (
                                  event.key === "Enter" ||
                                  event.key === " "
                                ) {
                                  event.preventDefault();
                                  navigate(mediaPath(item));
                                }
                              }}
                            >
                              <Img src={posterFor(item)} />
                            </div>
                            <div className="listItemBody">
                              <button
                                type="button"
                                className="listItemTitle"
                                onClick={() => navigate(mediaPath(item))}
                              >
                                {item.title || "Untitled"}
                              </button>
                              <div className="listItemMeta profileDiaryMeta">
                                <span>{formatDate(item.watchedOn)}</span>
                                {item.rating != null && (
                                  <span>
                                    {Number(item.rating).toFixed(1)}/10
                                  </span>
                                )}
                                {item.rewatch && <span>Rewatch</span>}
                                {item.review?.trim() && (
                                  <span
                                    className="diaryReviewFlag"
                                    title="Diary review text is not shown on profile pages"
                                  >
                                    Diary review
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}

                  {activeTab === "reviews" &&
                    (sectionErrors.reviews ? (
                      <div className="emptyState">
                        <p>Could not load reviews</p>
                        <span>{sectionErrors.reviews}</span>
                      </div>
                    ) : !loadedSections.reviews ? (
                      <div className="sectionLoading">
                        <Spinner />
                      </div>
                    ) : reviews.length === 0 ? (
                      <div className="emptyState">
                        <p>
                          {isOwner
                            ? "No reviews published yet."
                            : "No published reviews to show."}
                        </p>
                      </div>
                    ) : (
                      <div className="profileReviews">
                        {reviews.map((review) => (
                          <ReviewCard
                            key={review.id}
                            review={review}
                            showMedia
                          />
                        ))}
                      </div>
                    ))}

                  {activeTab === "lists" &&
                    (sectionErrors.lists ? (
                      <div className="emptyState">
                        <p>Could not load lists</p>
                        <span>{sectionErrors.lists}</span>
                      </div>
                    ) : !loadedSections.lists ? (
                      <div className="sectionLoading">
                        <Spinner />
                      </div>
                    ) : lists.length === 0 ? (
                      <div className="emptyState">
                        <p>
                          {isOwner
                            ? "No lists created yet."
                            : "No public lists to show."}
                        </p>
                        {isOwner && (
                          <>
                            <span>
                              Only lists you mark Public appear to visitors on
                              this tab.
                            </span>
                            <div className="emptyStateActions">
                              <button
                                type="button"
                                onClick={() => navigate("/lists?tab=lists")}
                              >
                                Go to my lists
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="listsGrid">
                        {lists.map((list) => (
                          <div
                            key={list.id}
                            className="listCard"
                            role="button"
                            tabIndex={0}
                            onClick={() => navigate(`/lists/${list.id}`)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                navigate(`/lists/${list.id}`);
                              }
                            }}
                          >
                            <div className="listCover">
                              <Img
                                src={
                                  list.coverPosterPath && url?.poster
                                    ? url.poster + list.coverPosterPath
                                    : PosterFallback
                                }
                              />
                              <span className="listCountBadge">
                                {list.itemCount || 0} titles
                              </span>
                            </div>
                            <div className="listCardBody">
                              <h3>{list.title}</h3>
                              {list.description && <p>{list.description}</p>}
                              <div className="listMeta">
                                <span>
                                  {list.isPublic ? (
                                    <>
                                      <FaGlobe aria-hidden="true" /> Public
                                    </>
                                  ) : (
                                    <>
                                      <FaLock aria-hidden="true" /> Private
                                    </>
                                  )}
                                </span>
                                {list.isRanked && <span>Ranked</span>}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </ContentWrapper>
      </div>
      <Footer />

      {isOwner && (
        <>
          <ProfileFormModal
            show={showEdit}
            onClose={() => setShowEdit(false)}
            uid={user?.uid}
            profile={profile}
          />
          <PrivacySettingsModal
            show={showPrivacy}
            onClose={() => setShowPrivacy(false)}
            uid={user?.uid}
            profile={profile}
          />
        </>
      )}
    </>
  );
}
