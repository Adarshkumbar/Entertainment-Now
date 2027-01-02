import { useState } from "react";

import "./videosection.scss";

import ContentWrapper from "../../../components/contentWrapper/contentWrapper";
import VideoPopup from "../../../components/videoPopup/VideoPopup";
import Img from "../../../components/lazyLoadImage/Img";
import { PlayIcon } from "../Playbtn";
import type { TmdbVideo } from "../../../types/tmdb";
import { useI18n } from "../../../i18n";

type VideoSectionProps = {
  videos?: readonly TmdbVideo[];
  loading?: boolean;
};

const VideosSection = ({ videos = [], loading }: VideoSectionProps) => {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);

  const loadingSkeleton = () => {
    return (
      <div className="skItem">
        <div className="thumb skeleton"></div>
        <div className="row skeleton"></div>
        <div className="row2 skeleton"></div>
      </div>
    );
  };

  if (!loading && !videos.length) return null;

  return (
    <div className="videosSection">
      <ContentWrapper>
        <div className="sectionHeading">{t("details.officialVideos")}</div>
        {!loading ? (
          <div className="videos">
            {videos.map((video) => (
              <div
                key={video.id}
                className="videoItem"
                onClick={() => {
                  setVideoId(video.key);
                  setShow(true);
                }}
              >
                <div className="videoThumbnail">
                  <Img
                    src={`https://img.youtube.com/vi/${video.key}/mqdefault.jpg`}
                  />
                  <PlayIcon />
                </div>
                <div className="videoTitle">{video.name}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="videoSkeleton">
            {loadingSkeleton()}
            {loadingSkeleton()}
            {loadingSkeleton()}
            {loadingSkeleton()}
          </div>
        )}
      </ContentWrapper>
      <VideoPopup
        show={show}
        setShow={setShow}
        videoId={videoId}
        setVideoId={setVideoId}
      />
      {/* <Carousel
        title="Recommendations"
        data={data?.results}
        loading={loading}
        endpoint={mediaType}
      /> */}
    </div>
  );
};

export default VideosSection;
