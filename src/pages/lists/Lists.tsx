import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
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
import type { RootState } from "../../store/store";
import type { CuratedList } from "../../types/domain";
import { getErrorMessage } from "../../utils/errors";
import { useI18n } from "../../i18n";

type ListsPanelProps = {
  view?: "mine" | "discover";
};

export function ListsPanel({ view = "mine" }: ListsPanelProps) {
  const { t, tp } = useI18n();
  const { user } = useAuth();
  const { url } = useSelector((state: RootState) => state.home);
  const navigate = useNavigate();
  const isMine = view === "mine";

  const [myLists, setMyLists] = useState<CuratedList[]>([]);
  const [publicLists, setPublicLists] = useState<CuratedList[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);
  const [loadingPublic, setLoadingPublic] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CuratedList | null>(null);

  useEffect(() => {
    if (!user || !isMine) {
      setMyLists([]);
      setLoadingMine(false);
      return undefined;
    }
    setError("");
    setLoadingMine(true);
    return subscribeUserLists(
      user.uid,
      (data) => {
        setMyLists(data);
        setLoadingMine(false);
      },
      () => {
        setError(t("lists.loadError"));
        setLoadingMine(false);
      }
    );
  }, [user, isMine, t]);

  useEffect(() => {
    if (isMine) {
      setPublicLists([]);
      setLoadingPublic(false);
      return undefined;
    }
    setError("");
    setLoadingPublic(true);
    return subscribePublicLists(
      (data) => {
        setPublicLists(data);
        setLoadingPublic(false);
      },
      () => {
        setError(t("lists.publicLoadError"));
        setLoadingPublic(false);
      }
    );
  }, [isMine, t]);

  const activeTab = isMine ? "mine" : "discover";
  const lists = isMine ? myLists : publicLists;
  const loading = isMine ? loadingMine : loadingPublic;

  const handleDelete = async (
    event: MouseEvent<HTMLButtonElement>,
    list: CuratedList
  ) => {
    event.stopPropagation();
    if (!user) return;
    if (!window.confirm(t("lists.deleteConfirm", { title: list.title }))) {
      return;
    }
    setError("");
    try {
      await deleteList(list.id, user.uid);
    } catch (err) {
      setError(getErrorMessage(err, t("lists.deleteError")));
    }
  };

  const handleEdit = (
    event: MouseEvent<HTMLButtonElement>,
    list: CuratedList
  ) => {
    event.stopPropagation();
    setEditing(list);
    setShowForm(true);
  };

  return (
    <div className="listsPanel">
      <div className="listsToolbar">
        <p className="listCount">
          {isMine
            ? tp("plural.list", myLists.length)
            : tp("plural.publicList", publicLists.length)}
        </p>
        {user && isMine && (
          <button
            type="button"
            className="shareBtn"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            <FaPlus aria-hidden="true" /> {t("lists.createList")}
          </button>
        )}
      </div>

      {error && (
        <p className="myListError" role="alert">
          {error}
        </p>
      )}

      {loading && <Spinner />}

      {!loading && !user && !publicLists.length && (
        <div className="emptyState">
          <p>{t("lists.noPublicSignIn")}</p>
          <button
            type="button"
            onClick={() =>
              navigate("/login", { state: { from: "/lists?tab=discover" } })
            }
          >
            {t("common.signIn")}
          </button>
        </div>
      )}

      {!loading && user && activeTab === "discover" && !publicLists.length && (
        <div className="emptyState">
          <p>{t("lists.noPublicFirst")}</p>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            {t("lists.createAList")}
          </button>
        </div>
      )}

      {!loading && activeTab === "mine" && !myLists.length && (
        <div className="emptyState">
          <p>{t("lists.noListsCreated")}</p>
          <button type="button" onClick={() => setShowForm(true)}>
            {t("lists.createFirst")}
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
                    {tp("plural.title", list.itemCount || 0)}
                  </span>
                  {isOwner && (
                    <div className="listCardActions">
                      <button
                        type="button"
                        onClick={(event) => handleEdit(event, list)}
                        aria-label={t("lists.editAria", { title: list.title })}
                      >
                        <FaPen aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={(event) => handleDelete(event, list)}
                        aria-label={t("lists.deleteAria", {
                          title: list.title,
                        })}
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
                      {list.isPublic
                        ? t("common.public")
                        : t("common.private")}
                    </span>
                    {list.isRanked && (
                      <span>{t("common.ranked")}</span>
                    )}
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
                        {t("common.by")}{" "}
                        {list.owner?.displayName || t("common.member")}
                      </button>
                    ) : (
                      <span>
                        {t("common.by")}{" "}
                        {list.owner?.displayName || t("common.member")}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
    </div>
  );
}
