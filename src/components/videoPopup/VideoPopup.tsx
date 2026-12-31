import { useEffect } from "react";
import type { Dispatch, SetStateAction } from "react";
import ReactPlayer from "react-player/youtube";

import "./style.scss";
import { useI18n } from "../../i18n";

type VideoPopupProps = {
  show: boolean;
  setShow: Dispatch<SetStateAction<boolean>>;
  videoId: string | null;
  setVideoId: Dispatch<SetStateAction<string | null>>;
};

const VideoPopup = ({
  show,
  setShow,
  videoId,
  setVideoId,
}: VideoPopupProps) => {
  const { t } = useI18n();
  const hidePopup = () => {
    setShow(false);
    setVideoId(null);
  };

  useEffect(() => {
    if (!show) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShow(false);
        setVideoId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [show, setShow, setVideoId]);

  return (
    <div
      className={`videoPopup ${show ? "visible" : ""}`}
      aria-hidden={!show}
      role={show ? "dialog" : undefined}
      aria-label={show ? t("videoPopup.officialVideo") : undefined}
    >
      <div className="opacityLayer" onClick={hidePopup} />
      <div className="videoPlayer">
        <button
          type="button"
          className="closeBtn"
          aria-label={t("videoPopup.closeVideo")}
          onClick={hidePopup}
        >
          ×
        </button>
        {show && videoId && (
          <ReactPlayer
            url={`https://www.youtube.com/watch?v=${videoId}`}
            controls
            width="100%"
            height="100%"
            playing={show}
          />
        )}
      </div>
    </div>
  );
};

export default VideoPopup;
