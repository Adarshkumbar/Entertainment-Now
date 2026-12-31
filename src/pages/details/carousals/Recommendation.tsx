import Carousel from "../../../components/carousel/Carousel";
import useFetch from "../../../hooks/useFetch";
import type { MediaType } from "../../../types/domain";
import type { TmdbMedia } from "../../../types/tmdb";
import { useI18n } from "../../../i18n";

type RecommendationProps = {
  mediaType: MediaType;
  id?: string;
};

const Recommendation = ({ mediaType, id }: RecommendationProps) => {
  const { t } = useI18n();
  const { data, loading } = useFetch<{ results?: TmdbMedia[] | null }>(
    `/${mediaType}/${id}/recommendations`
  );
  return (
    (data?.results?.length ?? 0) > 1 ?
   ( <Carousel
      title={t("details.recommendations")}
      data={data?.results}
      loading={loading}
      endpoint={mediaType}
    />) : <></>
  );
};

export default Recommendation;
