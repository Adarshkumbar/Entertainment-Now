import { useParams } from "react-router-dom";
import useFetch from "../../hooks/useFetch";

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

function Details() {
  // Below useStates are used for Api calls to get videos, cast
  const { mediaType, id } = useParams();
  const { data: media, loading: mediaLoading } = useFetch(`/${mediaType}/${id}`);
  const { data, loading } = useFetch(`/${mediaType}/${id}/videos`); // api call for videos
  const { data: credits, loading: creditsLoading } = useFetch(
    `/${mediaType}/${id}/credits`
  ); // api call for credits i.e caste and director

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
        />
        <Cast data={credits?.cast} loading={creditsLoading} />
        <VideosSection data={data} loading={loading} />
        <ContentWrapper>
          <WhereToWatch mediaType={mediaType} tmdbId={id} />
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
