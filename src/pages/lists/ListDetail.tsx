import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  FaArrowDown,
  FaArrowUp,
  FaGlobe,
  FaLock,
  FaPen,
  FaPlus,
  FaTimes,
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
  getList,
  removeListItem,
  subscribeListItems,
  updateListItem,
} from "../../services/lists";
import type { RootState } from "../../store/store";
import type { CuratedList, ListItem } from "../../types/domain";
import { getErrorMessage } from "../../utils/errors";

export default function ListDetail() {
  const { listId } = useParams<{ listId: string }>();
  const { user } = useAuth();
  const { url } = useSelector((state: RootState) => state.home);
  const navigate = useNavigate();

  const [list, setList] = useState<CuratedList | null>(null);
  const [items, setItems] = useState<ListItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const isOwner = !!user && !!list && user.uid === list.uid;
  const canView = !!list && (list.isPublic === true || isOwner);
  const listsHubPath = isOwner
    ? "/lists?tab=lists"
    : "/lists?tab=discover";

  useEffect(() => {
    let active = true;
    setLoadingList(true);
    setError("");
    getList(listId)
      .then((data) => {
        if (!active) return;
        setList(data);
        if (!data) setError("This list was not found.");
        else if (data.isPublic !== true && data.uid !== user?.uid) {
          setError("This list is private.");
        }
      })
      .catch(() => {
        if (active) setError("Could not load this list.");
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [listId, user?.uid]);

  useEffect(() => {
    if (!canView) {
      setItems([]);
      return undefined;
    }
    setLoadingItems(true);
    return subscribeListItems(
      listId,
      (data) => {
        setItems(data);
        setLoadingItems(false);
      },
      () => {
        setActionError("Could not load the titles in this list.");
        setLoadingItems(false);
      }
    );
  }, [listId, canView]);

  const handleDeleteList = async () => {
    if (!listId || !list || !user) return;
    if (!window.confirm(`Delete "${list.title}" and all of its items?`)) return;
    setActionError("");
    try {
      await deleteList(listId, user.uid);
      navigate("/lists?tab=lists");
    } catch (err) {
      setActionError(getErrorMessage(err, "Could not delete this list."));
    }
  };

  const handleRemoveItem = async (item: ListItem) => {
    if (!listId || !user) return;
    if (!window.confirm(`Remove "${item.title}" from this list?`)) return;
    setActionError("");
    try {
      await removeListItem(listId, user.uid, item.mediaKey);
    } catch (err) {
      setActionError(getErrorMessage(err, "Could not remove that title."));
    }
  };

  const handleSaveNote = async (item: ListItem) => {
    if (!listId || !user) return;
    setActionError("");
    try {
      await updateListItem(listId, user.uid, item.mediaKey, {
        note: noteDraft,
      });
      setEditingNote(null);
      setNoteDraft("");
    } catch (err) {
      setActionError(getErrorMessage(err, "Could not save that note."));
    }
  };

  const handleMove = async (index: number, direction: number) => {
    const target = index + direction;
    if (!listId || !user) return;
    if (target < 0 || target >= items.length) return;
    setActionError("");
    const reordered = [...items];
    [reordered[index], reordered[target]] = [
      reordered[target],
      reordered[index],
    ];
    try {
      await Promise.all(
        reordered.map((item, position) =>
          updateListItem(listId, user.uid, item.mediaKey, {
            order: position + 1,
          })
        )
      );
    } catch (err) {
      setActionError(getErrorMessage(err, "Could not reorder this list."));
    }
  };

  return (
    <>
      <Header />
      <div className="myListPage listsPage listDetailPage">
        <ContentWrapper>
          {loadingList || loadingItems ? (
            <Spinner />
          ) : error || !list ? (
            <div className="emptyState">
              <p>{error || "This list was not found."}</p>
              <button
                type="button"
                onClick={() => navigate("/lists?tab=discover")}
              >
                Back to lists
              </button>
            </div>
          ) : (
            <>
              <div className="myListHeader">
                <div>
                  <h1>{list.title}</h1>
                  <p className="account">
                    {list.description ||
                      `A list by ${list.owner?.displayName || "Member"}`}
                  </p>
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
                    <span>{items.length} titles</span>
                    {list.uid && (
                      <button
                        type="button"
                        className="ownerLink"
                        onClick={() => navigate(`/u/${list.uid}`)}
                      >
                        by {list.owner?.displayName || "Member"}
                      </button>
                    )}
                  </div>
                </div>
                <div className="actions">
                  <button
                    type="button"
                    className="shareBtn"
                    onClick={() => navigate(listsHubPath)}
                  >
                    All lists
                  </button>
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        className="visibilityBtn"
                        onClick={() => setShowEdit(true)}
                      >
                        <FaPen aria-hidden="true" /> Edit list
                      </button>
                      <button
                        type="button"
                        className="signOutBtn"
                        onClick={handleDeleteList}
                      >
                        <FaTrash aria-hidden="true" /> Delete
                      </button>
                      <button
                        type="button"
                        className="shareBtn"
                        onClick={() => navigate("/explore/movie")}
                      >
                        <FaPlus aria-hidden="true" /> Find titles
                      </button>
                    </>
                  )}
                </div>
              </div>

              {actionError && (
                <p className="myListError" role="alert">
                  {actionError}
                </p>
              )}

              {items.length === 0 ? (
                <div className="emptyState">
                  <p>
                    {isOwner
                      ? "This list is empty. Open any title and choose Add to list."
                      : "This list has no titles yet."}
                  </p>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => navigate("/explore/movie")}
                    >
                      Explore titles
                    </button>
                  )}
                </div>
              ) : (
                <div className="listItems">
                  {items.map((item, index) => {
                    const poster =
                      item.posterPath && url?.poster
                        ? url.poster + item.posterPath
                        : PosterFallback;
                    return (
                      <div key={item.mediaKey || item.id} className="listItemRow">
                        {list.isRanked && (
                          <span className="listRank">{index + 1}</span>
                        )}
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
                          <Img src={poster} />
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
                            {item.releaseDate
                              ? item.releaseDate.slice(0, 4)
                              : "TBA"}
                            {item.voteAverage != null
                              ? ` • ⭐ ${Number(item.voteAverage).toFixed(1)}`
                              : ""}
                          </span>
                          {editingNote === item.mediaKey ? (
                            <div className="listNoteEditor">
                              <input
                                type="text"
                                maxLength={500}
                                value={noteDraft}
                                onChange={(event) =>
                                  setNoteDraft(event.target.value)
                                }
                                aria-label={`Note for ${item.title}`}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveNote(item)}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingNote(null)}
                                aria-label="Cancel note edit"
                              >
                                <FaTimes aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            item.note && <p className="listItemNote">{item.note}</p>
                          )}
                        </div>
                        {isOwner && (
                          <div className="listItemActions">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => handleMove(index, -1)}
                              aria-label={`Move ${item.title} up`}
                            >
                              <FaArrowUp aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={index === items.length - 1}
                              onClick={() => handleMove(index, 1)}
                              aria-label={`Move ${item.title} down`}
                            >
                              <FaArrowDown aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNote(item.mediaKey);
                                setNoteDraft(item.note || "");
                              }}
                              aria-label={`Edit note for ${item.title}`}
                            >
                              <FaPen aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item)}
                              aria-label={`Remove ${item.title}`}
                            >
                              <FaTrash aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </ContentWrapper>
      </div>
      <Footer />

      <ListFormModal
        show={showEdit}
        onClose={() => setShowEdit(false)}
        uid={user?.uid}
        user={user}
        list={list}
      />
    </>
  );
}
