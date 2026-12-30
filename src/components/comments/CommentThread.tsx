import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { FaReply, FaTrashAlt } from "react-icons/fa";

import type { Comment } from "../../types/domain";
import { useAuth } from "../../context/AuthContext";
import {
  addReviewComment,
  addTitleComment,
  deleteReviewComment,
  deleteTitleComment,
  subscribeReviewComments,
  subscribeTitleComments,
} from "../../services/reviews";
import { getErrorMessage } from "../../utils/errors";
import { useI18n } from "../../i18n";
import "./style.scss";

type CommentBodyProps = {
  containsSpoilers: boolean;
  text: string;
};

function CommentBody({ containsSpoilers, text }: CommentBodyProps) {
  const { t } = useI18n();
  const [revealed, setRevealed] = useState(false);

  if (containsSpoilers && !revealed) {
    return (
      <button
        type="button"
        className="spoilerToggle"
        onClick={() => setRevealed(true)}
      >
        {t("comments.containsSpoilers")}
      </button>
    );
  }

  return <p className="commentBody">{text}</p>;
}

type AvatarProps = {
  comment: Comment;
};

function Avatar({ comment }: AvatarProps) {
  const { t } = useI18n();
  const name = comment.author?.displayName || t("common.anonymous");
  if (comment.author?.photoURL) {
    return (
      <img className="commentAvatar" src={comment.author.photoURL} alt="" />
    );
  }
  return (
    <span className="commentAvatar fallback" aria-hidden="true">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export type CommentThreadKind = "review" | "title";

type CommentThreadProps = {
  kind: CommentThreadKind;
  id: string;
  emptyText?: string;
};

export default function CommentThread({
  kind,
  id,
  emptyText,
}: CommentThreadProps) {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState("");
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return undefined;
    const subscribe =
      kind === "review" ? subscribeReviewComments : subscribeTitleComments;
    return subscribe(
      id,
      (data) => setComments(data),
      () => setError(t("comments.loadError"))
    );
  }, [kind, id, t]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) {
      navigate("/login", {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }
    if (!body.trim()) return;

    setBusy(true);
    setError("");
    try {
      const options = {
        containsSpoilers,
        parentId: replyTo?.id || null,
      };
      if (kind === "review") {
        await addReviewComment(id, user.uid, user, body, options);
      } else {
        await addTitleComment(id, user.uid, user, body, options);
      }
      setBody("");
      setContainsSpoilers(false);
      setReplyTo(null);
    } catch (err) {
      setError(getErrorMessage(err, t("comments.postError")));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (comment: Comment) => {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      if (kind === "review") {
        await deleteReviewComment(id, comment.id, user.uid);
      } else {
        await deleteTitleComment(id, comment.id, user.uid);
      }
    } catch (err) {
      setError(getErrorMessage(err, t("comments.deleteError")));
    } finally {
      setBusy(false);
    }
  };

  const topLevel = comments.filter((comment) => !comment.parentId);
  const repliesFor = (commentId: string) =>
    comments.filter((comment) => comment.parentId === commentId);

  const renderComment = (comment: Comment, isReply = false) => {
    const mine = user?.uid === comment.uid;
    const createdAt =
      comment.createdAt && "toDate" in comment.createdAt
        ? dayjs(comment.createdAt.toDate()).format("MMM D, YYYY")
        : t("common.justNow");
    return (
      <div
        key={comment.id}
        className={`commentItem ${isReply ? "isReply" : ""}`}
      >
        <Avatar comment={comment} />
        <div className="commentMain">
          <div className="commentMeta">
            <span className="author">
              {comment.author?.displayName || t("common.anonymous")}
            </span>
            <span className="date">{createdAt}</span>
          </div>
          <CommentBody
            containsSpoilers={comment.containsSpoilers}
            text={comment.body}
          />
          <div className="commentActions">
            {!isReply && (
              <button
                type="button"
                className="actionBtn"
                onClick={() => setReplyTo(comment)}
              >
                <FaReply aria-hidden="true" /> {t("comments.reply")}
              </button>
            )}
            {mine && (
              <button
                type="button"
                className="actionBtn danger"
                onClick={() => remove(comment)}
                disabled={busy}
              >
                <FaTrashAlt aria-hidden="true" /> {t("comments.delete")}
              </button>
            )}
          </div>

          {!isReply &&
            repliesFor(comment.id).map((reply) => renderComment(reply, true))}
        </div>
      </div>
    );
  };

  return (
    <div className="commentThread">
      <form className="commentForm" onSubmit={submit}>
        {replyTo && (
          <div className="replyingTo">
            {t("comments.replyingTo")}{" "}
            {replyTo.author?.displayName || t("comments.commentFallback")}
            <button type="button" onClick={() => setReplyTo(null)}>
              {t("comments.cancel")}
            </button>
          </div>
        )}
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={5000}
          rows={3}
          placeholder={
            user
              ? t("comments.addPlaceholder")
              : t("comments.signInPlaceholder")
          }
          onFocus={() => {
            if (!user) {
              navigate("/login", {
                state: { from: `${location.pathname}${location.search}` },
              });
            }
          }}
        />
        <div className="commentFormFooter">
          <label className="spoilerCheck">
            <input
              type="checkbox"
              checked={containsSpoilers}
              onChange={(event) => setContainsSpoilers(event.target.checked)}
            />
            {t("comments.spoilers")}
          </label>
          <button type="submit" className="postBtn" disabled={busy || !body.trim()}>
            {busy ? t("comments.posting") : t("comments.post")}
          </button>
        </div>
      </form>

      {error && (
        <p className="commentError" role="alert">
          {error}
        </p>
      )}

      {topLevel.length ? (
        <div className="commentList">
          {topLevel.map((comment) => renderComment(comment))}
        </div>
      ) : (
        <p className="commentEmpty">
          {emptyText || t("comments.noComments")}
        </p>
      )}
    </div>
  );
}
