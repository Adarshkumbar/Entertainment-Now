import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import dayjs from "dayjs";
import { FaGlobe, FaPen } from "react-icons/fa";

import "../myList/mylist.scss";
import "./profile.scss";

import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import Img from "../../components/lazyLoadImage/Img";
import Spinner from "../../components/spinner/Spinner";
import PosterFallback from "../../assets/no-poster.png";
import ReviewCard from "../../components/reviews/ReviewCard";
import ProfileFormModal from "../../components/profile/ProfileFormModal";
import { useAuth } from "../../context/AuthContext";
import { subscribeLibrary } from "../../services/library";
import { subscribeUserLists } from "../../services/lists";
import {
  subscribeUserDiary,
  subscribeUserReviews,
} from "../../services/reviews";
import { getProfile } from "../../services/users";

const TABS = [
  { key: "library", label: "Library" },
  { key: "diary", label: "Diary" },
  { key: "reviews", label: "Reviews" },
  { key: "lists", label: "Lists" },
];

const formatDate = (value) =>
  value?.toDate
    ? dayjs(value.toDate()).format("MMM D, YYYY")
    : value
    ? dayjs(value).format("MMM D, YYYY")
    : "";

export default function PublicProfile() {
  const { uid } = useParams();
  const { user } = useAuth();
  const { url } = useSelector((state) => state.home);
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("library");
  const [library, setLibrary] = useState([]);
  const [diary, setDiary] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [lists, setLists] = useState([]);
  const [showEdit, setShowEdit] = useState(false);

  const isOwner = !!user && user.uid === uid;
  const canView = !!profile && (profile.isPublic === true || isOwner);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setProfile(null);
    getProfile(uid)
      .then((data) => {
        if (!active) return;
        if (!data) setError("This profile was not found.");
        else if (data.isPublic !== true && data.uid !== user?.uid) {
          setError("This profile is private.");
        } else {
          setProfile(data);
        }
      })
      .catch(() => {
        if (active) setError("Could not load this profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid, user?.uid]);

  useEffect(() => {
    if (!canView) return undefined;
    return subscribeLibrary(uid, setLibrary, () => {});
  }, [uid, canView]);

  useEffect(() => {
    if (!canView) return undefined;
    return subscribeUserDiary(uid, setDiary, () => {});
  }, [uid, canView]);

  useEffect(() => {
    if (!canView) return undefined;
    return subscribeUserReviews(uid, setReviews, () => {});
  }, [uid, canView]);

  useEffect(() => {
    if (!canView) return undefined;
    return subscribeUserLists(
      uid,
      (data) => setLists(data.filter((item) => item.isPublic === true)),
      () => {}
    );
  }, [uid, canView]);

  const posterFor = (item) =>
    item.posterPath && url?.poster
      ? url.poster + item.posterPath
      : PosterFallback;

  const stats = profile?.stats || {};
  const name = profile?.displayName || "Member";

  return (
    <>
      <Header />
      <div className="myListPage profilePage">
        <ContentWrapper>
          {loading ? (
            <Spinner />
          ) : error ? (
            <div className="emptyState">
              <p>{error}</p>
              <button type="button" onClick={() => navigate("/lists")}>
                Browse lists
              </button>
            </div>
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
                  <div>
                    <h1>{name}</h1>
                    {profile.bio && <p className="account">{profile.bio}</p>}
                    <div className="listMeta">
                      <span>
                        <FaGlobe aria-hidden="true" /> Public profile
                      </span>
                      <span>{stats.watched ?? 0} watched</span>
                      <span>{stats.watchlist ?? 0} watchlist</span>
                      <span>{stats.ratings ?? 0} ratings</span>
                      <span>{stats.reviews ?? 0} reviews</span>
                      <span>{stats.lists ?? 0} lists</span>
                    </div>
                  </div>
                </div>
                {isOwner && (
                  <div className="actions">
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
                      onClick={() => navigate("/mylist")}
                    >
                      My library
                    </button>
                  </div>
                )}
              </div>

              <div
                className="listTabs"
                role="tablist"
                aria-label="Profile sections"
              >
                {TABS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.key}
                    className={tab === item.key ? "isActive" : ""}
                    onClick={() => setTab(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {tab === "library" &&
                (library.length === 0 ? (
                  <div className="emptyState">
                    <p>No library titles to show yet.</p>
                  </div>
                ) : (
                  <div className="profileGrid">
                    {library.slice(0, 48).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="profileTitleCard"
                        onClick={() =>
                          navigate(`/${item.mediaType}/${item.tmdbId}`)
                        }
                      >
                        <Img src={posterFor(item)} />
                        <strong>{item.title}</strong>
                        <span className="listItemMeta">
                          {item.status || "Untracked"}
                          {item.rating != null
                            ? ` • ⭐ ${Number(item.rating).toFixed(1)}`
                            : ""}
                        </span>
                      </button>
                    ))}
                  </div>
                ))}

              {tab === "diary" &&
                (diary.length === 0 ? (
                  <div className="emptyState">
                    <p>No diary entries yet.</p>
                  </div>
                ) : (
                  <div className="listItems">
                    {diary.slice(0, 30).map((item) => (
                      <div key={item.id} className="listItemRow">
                        <div
                          className="listItemPoster"
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            navigate(`/${item.mediaType}/${item.tmdbId}`)
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              navigate(`/${item.mediaType}/${item.tmdbId}`);
                            }
                          }}
                        >
                          <Img src={posterFor(item)} />
                        </div>
                        <div className="listItemBody">
                          <button
                            type="button"
                            className="listItemTitle"
                            onClick={() =>
                              navigate(`/${item.mediaType}/${item.tmdbId}`)
                            }
                          >
                            {item.title}
                          </button>
                          <span className="listItemMeta">
                            {formatDate(item.watchedOn)}
                            {item.rating != null
                              ? ` • ⭐ ${Number(item.rating).toFixed(1)}`
                              : ""}
                            {item.rewatch ? " • Rewatch" : ""}
                          </span>
                          {item.review && (
                            <p className="listItemNote">{item.review}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

              {tab === "reviews" &&
                (reviews.length === 0 ? (
                  <div className="emptyState">
                    <p>No reviews published yet.</p>
                  </div>
                ) : (
                  <div className="profileReviews">
                    {reviews.map((review) => (
                      <ReviewCard key={review.id} review={review} showMedia />
                    ))}
                  </div>
                ))}

              {tab === "lists" &&
                (lists.length === 0 ? (
                  <div className="emptyState">
                    <p>No public lists yet.</p>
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
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
            </>
          )}
        </ContentWrapper>
      </div>
      <Footer />

      <ProfileFormModal
        show={showEdit}
        onClose={() => setShowEdit(false)}
        uid={user?.uid}
        profile={profile}
      />
    </>
  );
}
