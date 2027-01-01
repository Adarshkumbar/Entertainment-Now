import { useLocation, useParams } from "react-router-dom";
import useFetch from "../../hooks/useFetch";
import type { MediaType } from "../../types/domain";
import type {
  TmdbCredits,
  TmdbMediaDetails,
  TmdbVideoResults,
} from "../../types/tmdb";

import DetailsBanner from "./detailsBanner/DetailsBanner";
import Cast from "./cast/Cast";
import VideosSection from "./videoSection/VideoSection";
import Similar from "./carousals/Similar";
import Recommendation from "./carousals/Recommendation";
import Header from "../../components/header/Header";
import Footer from "../../components/footer/Footer";
import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import TitleReviews from "../../components/reviews/TitleReviews";
import TitleComments from "../../components/comments/TitleComments";
import WhereToWatch from "../../components/watchProviders/WhereToWatch";
import TvProgressPanel from "../../components/tvProgress/TvProgressPanel";
import { useI18n } from "../../i18n";

function Details() {
  const { t } = useI18n();
  const { id } = useParams();
  const { pathname } = useLocation();
  const rawMediaType = pathname.split("/")[1];
  const mediaType: MediaType | null =
    rawMediaType === "movie" || rawMediaType === "tv" ? rawMediaType : null;
  const validType = mediaType !== null;
  const { data: media, loading: mediaLoading, error: mediaError } =
    useFetch<TmdbMediaDetails>(validType ? `/${mediaType}/${id}` : null);
  const { data, loading } = useFetch<TmdbVideoResults>(
    validType ? `/${mediaType}/${id}/videos` : null
  );
  const { data: credits, loading: creditsLoading } = useFetch<TmdbCredits>(
    validType ? `/${mediaType}/${id}/credits` : null
  );

  if (!mediaType || mediaError || (!mediaLoading && !media)) {
    return (
      <>
        <Header />
        <div className="myListPage">
          <ContentWrapper>
            <div className="emptyState">
              <p>
                {mediaError
                  ? t("details.loadErrorTitle")
                  : t("details.notFoundTitle")}
              </p>
              <span>
                {mediaError
                  ? t("details.loadErrorBody")
                  : t("details.notFoundBody")}
              </span>
            </div>
          </ContentWrapper>
        </div>
        <Footer />
      </>
    );
  }

  const mediaKey = `${mediaType}_${id}`;
  const mediaSnapshot = {
    id,
    mediaType,
    title: media?.title || media?.name,
    poster_path: media?.poster_path,
    vote_average: media?.vote_average,
    release_date: media?.release_date,
    first_air_date: media?.first_air_date,
  };

  return (
    <>
      <Header />
      <div>
        <DetailsBanner
          video={data?.results?.[0]}
          crew={credits?.crew}
          data={media}
          loading={mediaLoading}
          mediaType={mediaType}
        />
        <Cast data={credits?.cast} loading={creditsLoading} />
        <VideosSection data={data} loading={loading} />
        <ContentWrapper>
          <WhereToWatch mediaType={mediaType} tmdbId={id} />
          {mediaType === "tv" && Number(id) > 0 && (
            <TvProgressPanel
              media={media}
              tmdbId={Number(id)}
              loading={mediaLoading}
            />
          )}
          <TitleReviews mediaKey={mediaKey} media={mediaSnapshot} />
          <TitleComments mediaKey={mediaKey} />
        </ContentWrapper>
        <Similar mediaType={mediaType} id={id} />
        <Recommendation mediaType={mediaType} id={id} />
      </div>
      <Footer />
    </>
  );
}
export default Details;
