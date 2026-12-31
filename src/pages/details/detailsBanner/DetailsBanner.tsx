import { useState } from "react";
import { useSelector } from "react-redux";
import dayjs from "dayjs";

import "./style.scss";

import Genres from "../../../components/genres/Genres";

import Img from "../../../components/lazyLoadImage/Img";
import PosterFallback from "../../../assets/no-poster.png";
import CircleRating from "../../../components/cicleRating/CircleRating";
import { PlayIcon } from "../Playbtn";
import VideoPopup from "../../../components/videoPopup/VideoPopup";
import ContentWrapper from "../../../components/contentWrapper/contentWrapper";
import AddToListButton from "../../../components/addToList/AddToListButton";
import TitleActions from "../../../components/titleActions/TitleActions";
import type { RootState } from "../../../store/store";
import type { MediaType } from "../../../types/domain";
import type {
  TmdbCrewMember,
  TmdbMediaDetails,
  TmdbVideo,
} from "../../../types/tmdb";
import { useI18n } from "../../../i18n";

type DetailsBannerProps = {
  video?: TmdbVideo | null;
  crew?: TmdbCrewMember[] | null;
  data?: TmdbMediaDetails | null;
  loading: boolean;
  mediaType: MediaType;
};

const DetailsBanner = ({
  video,
  crew,
  data,
  loading,
  mediaType,
}: DetailsBannerProps) => {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);

  const { url } = useSelector((state: RootState) => state.home); //it retrieves the value of url from the Redux store and assigns it to a local variable for use in the component.

  const __genres = data?.genres?.map((gen) => gen.id);
  const releaseDate = data?.release_date || data?.first_air_date;
  const year = releaseDate ? dayjs(releaseDate).format("YYYY") : "";
  const runtime = data?.runtime || data?.episode_run_time?.[0];

  // creating Array of directors and writers
  const director = crew?.filter((c) => c.job === "Directing" || c.job === "Director"
  );
  const writer = crew?.filter(
    (c) =>
      String(c.job || "").toLowerCase().includes("screenplay") ||
      c.job === "Story" ||
      c.job === "Writer" ||
      c.job === "Writing"
  );

  const productionCompanies = data?.production_companies;
  // console.log(productionCompanies);
  // const productionCompany = data.

  const toHoursAndMinutes = (totalMinutes: number) => {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${t("details.hours", { hours })}${
      minutes > 0 ? ` ${t("details.minutes", { minutes })}` : ""
    }`;
  };

  return (
    <div className="detailsBanner">
      {!loading ? (
        <>
          {!!data && (
            <>
              {data.backdrop_path && url?.backdrop && (
                <div className="backdrop-img">
                  <Img src={url.backdrop + data.backdrop_path} />
                </div>
              )}
              <div className="oacity-layer"></div>
              <ContentWrapper>
                <div className="content">
                  <div className="left">
                    {data.poster_path && url?.poster ? (
                      <Img
                        className="posterImg"
                        src={url.poster + data.poster_path}
                      />
                    ) : (
                      <Img className="posterImg" src={PosterFallback} />
                    )}
                  </div>
                  <div className="right">
                    <div className="title">
                      {`${data.name || data.title}${year ? ` (${year})` : ""}`}
                    </div>
                    <div className="subtitle">{data.tagline}</div>

                    <Genres data={__genres} />

                    <div className="row">
                      <CircleRating
                        rating={
                          data.vote_average != null
                            ? data.vote_average.toFixed(2)
                            : "0"
                        }
                      />
                      {video?.key && (
                        <div className="playbtn" onClick={()=>{
                          setShow(true);
                          setVideoId(video.key)
                        }}>
                          <PlayIcon />
                          <span className="text">{t("details.watchTrailer")}</span>
                        </div>
                      )}
                      <AddToListButton
                        media={{
                          id: data.id,
                          mediaType,
                          title: data.title || data.name,
                          poster_path: data.poster_path,
                          vote_average: data.vote_average,
                          release_date: data.release_date,
                          first_air_date: data.first_air_date,
                        }}
                      />
                    </div>

                    <TitleActions
                      media={{
                        id: data.id,
                        mediaType,
                        title: data.title || data.name,
                        poster_path: data.poster_path,
                        vote_average: data.vote_average,
                        release_date: data.release_date,
                        first_air_date: data.first_air_date,
                      }}
                    />

                    <div className="overview">
                      <div className="heading">{t("details.overview")}</div>
                      <div className="description">{data.overview}</div>
                    </div>

                    <div className="info">
                      {data.status && (
                        <div className="infoItem">
                          <span className="text bold">{t("details.status")} </span>
                          <span className="text">{data.status}</span>
                        </div>
                      )}

                      {releaseDate && (
                        <div className="infoItem">
                          <span className="text bold">
                            {mediaType === "tv"
                              ? t("details.firstAired")
                              : t("details.releaseDate")}{" "}
                          </span>
                          <span className="text">
                            {dayjs(releaseDate).format("MMM D, YYYY")}
                          </span>
                        </div>
                      )}

                      {runtime && (
                        <div className="infoItem">
                          <span className="text bold">
                            {mediaType === "tv"
                              ? t("details.episodeRuntime")
                              : t("details.runtime")}{" "}
                          </span>
                          <span className="text">
                            {toHoursAndMinutes(runtime)}
                          </span>
                        </div>
                      )}

                      {/* To get director and caste we call api for credits */}
                    </div>

                    {(director?.length ?? 0) > 0 && (
                      <div className="info">
                        <span className="text bold">{t("details.director")} </span>
                        <span className="text">
                          {director?.map((d, i) => (
                            <span key={i}>
                              {d.name}
                              {director?.length - 1 !== i && ", "}
                            </span>
                          ))}
                        </span>
                      </div>
                    )}

                    {(writer?.length ?? 0) > 0 && (
                      <div className="info">
                        <span className="text bold">{t("details.writer")} </span>
                        <span className="text">
                          {writer?.map((d, i) => (
                            <span key={i}>
                              {d.name}
                              {writer?.length - 1 !== i && ", "}
                            </span>
                          ))}
                        </span>
                      </div>
                    )}

                    {(data?.created_by?.length ?? 0) > 0 && (
                      <div className="info">
                        <span className="text bold">{t("details.creator")} </span>
                        <span className="text">
                          {data?.created_by?.map((d, i) => (
                            <span key={i}>
                              {d.name}
                              {(data?.created_by?.length ?? 0) - 1 !== i && ", "}
                            </span>
                          ))}
                        </span>
                      </div>
                    )}

                    {(productionCompanies?.length ?? 0) > 0 && (
                      <div className="info">
                        <span className="text bold">{t("details.productionCompany")} </span>
                        <span className="text">
                          {productionCompanies?.map((d, i) => (
                            <span key={i}>
                              {d.name}
                              {productionCompanies?.length - 1 !== i && ", "}
                            </span>
                          ))}
                        </span>
                      </div>
                    )} 

                  </div>
                </div>
                <VideoPopup
                show={show}
                setShow={setShow}
                videoId={videoId}
                setVideoId={setVideoId} />

              </ContentWrapper>
            </>
          )}
        </>
      ) : (
        // below is loading skeleton
        <div className="detailsBannerSkeleton">
          <ContentWrapper>
            <div className="left skeleton"></div>
            <div className="right">
              <div className="row skeleton"></div>
              <div className="row skeleton"></div>
              <div className="row skeleton"></div>
              <div className="row skeleton"></div>
              <div className="row skeleton"></div>
              <div className="row skeleton"></div>
              <div className="row skeleton"></div>
            </div>
          </ContentWrapper>
        </div>
      )}
    </div>
  );
};

export default DetailsBanner;
