import Carousel from "../../../components/carousel/Carousel";
import useFetch from "../../../hooks/useFetch";
import type { MediaType } from "../../../types/domain";
import type { TmdbMedia } from "../../../types/tmdb";

type RecommendationProps = {
  mediaType: MediaType;
  id?: string;
};

const Recommendation = ({ mediaType, id }: RecommendationProps) => {
  const { data, loading } = useFetch<{ results?: TmdbMedia[] | null }>(
    `/${mediaType}/${id}/recommendations`
  );
  return (
    (data?.results?.length ?? 0) > 1 ?
   ( <Carousel
      title="Recommendations"
      data={data?.results}
      loading={loading}
      endpoint={mediaType}
    />) : <></>
  );
};

export default Recommendation;
