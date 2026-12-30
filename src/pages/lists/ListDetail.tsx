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
import { useI18n } from "../../i18n";
import type { TranslationKey } from "../../i18n/locales/en";

export default function ListDetail() {
  const { t, tp } = useI18n();
  const { listId } = useParams<{ listId: string }>();
  const { user } = useAuth();
  const { url } = useSelector((state: RootState) => state.home);
  const navigate = useNavigate();

  const [list, setList] = useState<CuratedList | null>(null);
  const [items, setItems] = useState<ListItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [error, setError] = useState<TranslationKey | "">("");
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
        if (!data) setError("lists.notFound");
        else if (data.isPublic !== true && data.uid !== user?.uid) {
          setError("lists.private");
        }
      })
      .catch(() => {
        if (active) setError("lists.loadDetailError");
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
        setActionError(t("lists.titlesLoadError"));
        setLoadingItems(false);
      }
    );
  }, [listId, canView, t]);

  const handleDeleteList = async () => {
    if (!listId || !list || !user) return;
    if (!window.confirm(t("lists.deleteConfirm", { title: list.title }))) {
      return;
    }
    setActionError("");
    try {
      await deleteList(listId, user.uid);
      navigate("/lists?tab=lists");
    } catch (err) {
      setActionError(getErrorMessage(err, t("lists.deleteError")));
    }
  };

  const handleRemoveItem = async (item: ListItem) => {
    if (!listId || !user) return;
    if (!window.confirm(t("lists.removeConfirm", { title: item.title }))) {
      return;
    }
    setActionError("");
    try {
      await removeListItem(listId, user.uid, item.mediaKey);
    } catch (err) {
      setActionError(getErrorMessage(err, t("lists.removeError")));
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
      setActionError(getErrorMessage(err, t("lists.noteSaveError")));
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
      setActionError(getErrorMessage(err, t("lists.reorderError")));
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
              <p>{error ? t(error) : t("lists.notFound")}</p>
              <button
                type="button"
                onClick={() => navigate("/lists?tab=discover")}
              >
                {t("lists.backToLists")}
              </button>
            </div>
          ) : (
            <>
              <div className="myListHeader">
                <div>
                  <h1>{list.title}</h1>
                  <p className="account">
                    {list.description ||
                      t("lists.by", {
                        name: list.owner?.displayName || t("common.member"),
                      })}
                  </p>
                  <div className="listMeta">
                    <span>
                      {list.isPublic ? (
                        <FaGlobe aria-hidden="true" />
                      ) : (
                        <FaLock aria-hidden="true" />
                      )}
                      {list.isPublic
                        ? t("common.public")
                        : t("common.private")}
                    </span>
                    {list.isRanked && (
                      <span>{t("common.ranked")}</span>
                    )}
                    <span>{tp("plural.title", items.length)}</span>
                    {list.uid && (
                      <button
                        type="button"
                        className="ownerLink"
                        onClick={() => navigate(`/u/${list.uid}`)}
                      >
                        {t("common.by")}{" "}
                        {list.owner?.displayName || t("common.member")}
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
                    {t("lists.allLists")}
                  </button>
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        className="visibilityBtn"
                        onClick={() => setShowEdit(true)}
                      >
                        <FaPen aria-hidden="true" /> {t("lists.editList")}
                      </button>
                      <button
                        type="button"
                        className="signOutBtn"
                        onClick={handleDeleteList}
                      >
                        <FaTrash aria-hidden="true" /> {t("common.delete")}
                      </button>
                      <button
                        type="button"
                        className="shareBtn"
                        onClick={() => navigate("/explore/movie")}
                      >
                        <FaPlus aria-hidden="true" /> {t("lists.findTitles")}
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
                      ? t("lists.emptyOwn")
                      : t("lists.emptyOther")}
                  </p>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => navigate("/explore/movie")}
                    >
                      {t("lists.exploreTitles")}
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
                              : t("common.tba")}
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
                                aria-label={t("lists.noteFor", {
                                  title: item.title,
                                })}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveNote(item)}
                              >
                                {t("common.save")}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingNote(null)}
                                aria-label={t("lists.cancelNoteEdit")}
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
                              aria-label={t("lists.moveUp", {
                                title: item.title,
                              })}
                            >
                              <FaArrowUp aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={index === items.length - 1}
                              onClick={() => handleMove(index, 1)}
                              aria-label={t("lists.moveDown", {
                                title: item.title,
                              })}
                            >
                              <FaArrowDown aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNote(item.mediaKey);
                                setNoteDraft(item.note || "");
                              }}
                              aria-label={t("lists.editNoteFor", {
                                title: item.title,
                              })}
                            >
                              <FaPen aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item)}
                              aria-label={t("lists.removeTitle", {
                                title: item.title,
                              })}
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
