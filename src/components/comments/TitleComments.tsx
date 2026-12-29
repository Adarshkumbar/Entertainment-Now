import { FaComments } from "react-icons/fa";

import CommentThread from "./CommentThread";
import "../reviews/style.scss";

type TitleCommentsProps = {
  mediaKey?: string | null;
};

export default function TitleComments({ mediaKey }: TitleCommentsProps) {
  if (!mediaKey) return null;

  return (
    <section className="communitySection titleComments">
      <div className="sectionHead">
        <h2>
          <FaComments aria-hidden="true" /> Discussion
        </h2>
      </div>
      <CommentThread
        kind="title"
        id={mediaKey}
        emptyText="Start the conversation about this title."
      />
    </section>
  );
}
