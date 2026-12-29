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
import "./style.scss";

type CommentBodyProps = {
  containsSpoilers: boolean;
  text: string;
};

function CommentBody({ containsSpoilers, text }: CommentBodyProps) {
  const [revealed, setRevealed] = useState(false);

  if (containsSpoilers && !revealed) {
    return (
      <button
        type="button"
        className="spoilerToggle"
        onClick={() => setRevealed(true)}
      >
        Contains spoilers — tap to reveal
      </button>
    );
  }

  return <p className="commentBody">{text}</p>;
}

type AvatarProps = {
  comment: Comment;
};

function Avatar({ comment }: AvatarProps) {
  const name = comment.author?.displayName || "Anonymous";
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
      () => setError("Could not load the discussion.")
    );
  }, [kind, id]);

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
      setError(getErrorMessage(err, "Could not post your comment."));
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
      setError(getErrorMessage(err, "Could not delete your comment."));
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
        : "just now";
    return (
      <div
        key={comment.id}
        className={`commentItem ${isReply ? "isReply" : ""}`}
      >
        <Avatar comment={comment} />
        <div className="commentMain">
          <div className="commentMeta">
            <span className="author">
              {comment.author?.displayName || "Anonymous"}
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
                <FaReply aria-hidden="true" /> Reply
              </button>
            )}
            {mine && (
              <button
                type="button"
                className="actionBtn danger"
                onClick={() => remove(comment)}
                disabled={busy}
              >
                <FaTrashAlt aria-hidden="true" /> Delete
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
            Replying to {replyTo.author?.displayName || "comment"}
            <button type="button" onClick={() => setReplyTo(null)}>
              cancel
            </button>
          </div>
        )}
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={5000}
          rows={3}
          placeholder={
            user ? "Add a comment…" : "Sign in to join the discussion…"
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
            Spoilers
          </label>
          <button type="submit" className="postBtn" disabled={busy || !body.trim()}>
            {busy ? "Posting…" : "Post"}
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
        <p className="commentEmpty">{emptyText || "No comments yet. Be the first!"}</p>
      )}
    </div>
  );
}
