import Carousel from "../../../components/carousel/Carousel";
import useFetch from "../../../hooks/useFetch";
import type { MediaType } from "../../../types/domain";
import type { TmdbMedia } from "../../../types/tmdb";
import { useI18n } from "../../../i18n";

type SimilarProps = {
  mediaType: MediaType;
  id?: string;
};

const Similar = ({ mediaType, id }: SimilarProps) => {
  const { t } = useI18n();
  const { data, loading } = useFetch<{ results?: TmdbMedia[] | null }>(
    `/${mediaType}/${id}/similar`
  );

  const title =
    mediaType === "tv" ? t("details.similarShows") : t("details.similarMovies");

  return (data?.results?.length ?? 0) > 1 ? (
    <Carousel
      title={title}
      data={data?.results}
      loading={loading}
      endpoint={mediaType}
    />
  ) : (
    <></>
  );
};

export default Similar;
