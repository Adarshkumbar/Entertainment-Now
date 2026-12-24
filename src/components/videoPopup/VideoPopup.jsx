import { useEffect } from "react";
import ReactPlayer from "react-player/youtube";

import "./style.scss";

const VideoPopup = ({ show, setShow, videoId, setVideoId }) => {
  const hidePopup = () => {
    setShow(false);
    setVideoId(null);
  };

  useEffect(() => {
    if (!show) return undefined;
    const onKeyDown = (event) => {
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
      aria-label={show ? "Official video" : undefined}
    >
      <div className="opacityLayer" onClick={hidePopup} />
      <div className="videoPlayer">
        <button
          type="button"
          className="closeBtn"
          aria-label="Close video"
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
