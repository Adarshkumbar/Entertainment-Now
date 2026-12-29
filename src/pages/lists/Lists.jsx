import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  FaGlobe,
  FaLock,
  FaPen,
  FaPlus,
  FaTrash,
} from "react-icons/fa";

import "../myList/mylist.scss";
import "./lists.scss";

import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import Img from "../../components/lazyLoadImage/Img";
import Spinner from "../../components/spinner/Spinner";
import PosterFallback from "../../assets/no-poster.png";
import ListFormModal from "../../components/lists/ListFormModal";
import { useAuth } from "../../context/AuthContext";
import {
  deleteList,
  subscribePublicLists,
  subscribeUserLists,
} from "../../services/lists";

export default function Lists() {
  const { user } = useAuth();
  const { url } = useSelector((state) => state.home);
  const navigate = useNavigate();

  const [tab, setTab] = useState("mine");
  const [myLists, setMyLists] = useState([]);
  const [publicLists, setPublicLists] = useState([]);
  const [loadingMine, setLoadingMine] = useState(false);
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (!user) {
      setMyLists([]);
      setTab("discover");
      return undefined;
    }
    setLoadingMine(true);
    return subscribeUserLists(
      user.uid,
      (data) => {
        setMyLists(data);
        setLoadingMine(false);
      },
      () => {
        setError("Could not load your lists.");
        setLoadingMine(false);
      }
    );
  }, [user]);

  useEffect(() => {
    setLoadingPublic(true);
    return subscribePublicLists(
      (data) => {
        setPublicLists(data);
        setLoadingPublic(false);
      },
      () => {
        setError("Could not load public lists.");
        setLoadingPublic(false);
      }
    );
  }, []);

  const activeTab = user ? tab : "discover";
  const lists = activeTab === "mine" ? myLists : publicLists;
  const loading = activeTab === "mine" ? loadingMine : loadingPublic;

  const handleDelete = async (event, list) => {
    event.stopPropagation();
    if (!window.confirm(`Delete "${list.title}" and all of its items?`)) return;
    setError("");
    try {
      await deleteList(list.id, user.uid);
    } catch (err) {
      setError(err?.message || "Could not delete that list.");
    }
  };

  const handleEdit = (event, list) => {
    event.stopPropagation();
    setEditing(list);
    setShowForm(true);
  };

  return (
    <>
      <Header />
      <div className="myListPage listsPage">
        <ContentWrapper>
          <div className="myListHeader">
            <div>
              <h1>Lists</h1>
              <p className="account">
                Curated collections of movies and shows
              </p>
            </div>
            {user && (
              <button
                type="button"
                className="shareBtn"
                onClick={() => {
                  setEditing(null);
                  setShowForm(true);
                }}
              >
                <FaPlus aria-hidden="true" /> Create list
              </button>
            )}
          </div>

          {user && (
            <div className="listTabs" role="tablist" aria-label="List views">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "mine"}
                className={activeTab === "mine" ? "isActive" : ""}
                onClick={() => setTab("mine")}
              >
                My lists ({myLists.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "discover"}
                className={activeTab === "discover" ? "isActive" : ""}
                onClick={() => setTab("discover")}
              >
                Discover ({publicLists.length})
              </button>
            </div>
          )}

          {error && (
            <p className="myListError" role="alert">
              {error}
            </p>
          )}

          {loading && <Spinner />}

          {!loading && !user && !publicLists.length && (
            <div className="emptyState">
              <p>No public lists yet. Sign in to create and share one.</p>
              <button
                type="button"
                onClick={() =>
                  navigate("/login", { state: { from: "/lists" } })
                }
              >
                Sign in
              </button>
            </div>
          )}

          {!loading && user && activeTab === "discover" && !publicLists.length && (
            <div className="emptyState">
              <p>No public lists yet. Be the first to share one.</p>
            </div>
          )}

          {!loading && activeTab === "mine" && !myLists.length && (
            <div className="emptyState">
              <p>You haven&apos;t created any lists yet.</p>
              <button type="button" onClick={() => setShowForm(true)}>
                Create your first list
              </button>
            </div>
          )}

          {!loading && lists.length > 0 && (
            <div className="listsGrid">
              {lists.map((list) => {
                const poster =
                  list.coverPosterPath && url?.poster
                    ? url.poster + list.coverPosterPath
                    : PosterFallback;
                const isOwner = user?.uid === list.uid;
                return (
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
                      <Img src={poster} />
                      <span className="listCountBadge">
                        {list.itemCount || 0} titles
                      </span>
                      {isOwner && (
                        <div className="listCardActions">
                          <button
                            type="button"
                            onClick={(event) => handleEdit(event, list)}
                            aria-label={`Edit ${list.title}`}
                          >
                            <FaPen aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={(event) => handleDelete(event, list)}
                            aria-label={`Delete ${list.title}`}
                          >
                            <FaTrash aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="listCardBody">
                      <h3>{list.title}</h3>
                      {list.description && <p>{list.description}</p>}
                      <div className="listMeta">
                        <span>
                          {list.isPublic ? (
                            <FaGlobe aria-hidden="true" />
                          ) : (
                            <FaLock aria-hidden="true" />
                          )}
                          {list.isPublic ? " Public" : " Private"}
                        </span>
                        {list.isRanked && <span>Ranked</span>}
                        {list.uid ? (
                          <button
                            type="button"
                            className="ownerLink"
                            onClick={(event) => {
                              event.stopPropagation();
                              navigate(`/u/${list.uid}`);
                            }}
                            onKeyDown={(event) => event.stopPropagation()}
                          >
                            by {list.owner?.displayName || "Member"}
                          </button>
                        ) : (
                          <span>by {list.owner?.displayName || "Member"}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ContentWrapper>
      </div>
      <Footer />

      <ListFormModal
        show={showForm}
        onClose={() => {
          setShowForm(false);
          setEditing(null);
        }}
        uid={user?.uid}
        user={user}
        list={editing}
      />
    </>
  );
}
