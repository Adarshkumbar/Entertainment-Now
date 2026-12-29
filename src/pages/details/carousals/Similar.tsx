import Carousel from "../../../components/carousel/Carousel";
import useFetch from "../../../hooks/useFetch";
import type { MediaType } from "../../../types/domain";
import type { TmdbMedia } from "../../../types/tmdb";

type SimilarProps = {
  mediaType: MediaType;
  id?: string;
};

const Similar = ({ mediaType, id }: SimilarProps) => {
  const { data, loading } = useFetch<{ results?: TmdbMedia[] | null }>(
    `/${mediaType}/${id}/similar`
  );

  const title = mediaType === "tv" ? "Similar Shows" : "Similar Movies";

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
