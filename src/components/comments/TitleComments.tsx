import { FaComments } from "react-icons/fa";

import CommentThread from "./CommentThread";
import { useI18n } from "../../i18n";
import "../reviews/style.scss";

type TitleCommentsProps = {
  mediaKey?: string | null;
};

export default function TitleComments({ mediaKey }: TitleCommentsProps) {
  const { t } = useI18n();
  if (!mediaKey) return null;

  return (
    <section className="communitySection titleComments">
      <div className="sectionHead">
        <h2>
          <FaComments aria-hidden="true" /> {t("comments.discussion")}
        </h2>
      </div>
      <CommentThread
        kind="title"
        id={mediaKey}
        emptyText={t("comments.startConversation")}
      />
    </section>
  );
}
