import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import type { RootState } from "../../store/store";
import type { TmdbMedia } from "../../types/tmdb";

import "./moviecard.scss";
import Img from "../lazyLoadImage/Img";
import AddToListButton from "../addToList/AddToListButton";

import PosterFallback from "../../assets/no-poster.png";
import { useI18n } from "../../i18n";

type MovieCardProps = {
  data: TmdbMedia;
  mediaType?: string | null;
  fromSearch?: boolean;
};

const MovieCard = ({ data, mediaType }: MovieCardProps) => {
  const { url } = useSelector((state: RootState) => state.home);
  const { t } = useI18n();
  const navigate = useNavigate();

  const resolvedMediaType = data.media_type || mediaType;
  const posterUrl =
    data.poster_path && url?.poster
      ? url.poster + data.poster_path
      : PosterFallback;
  const dateValue = data.release_date || data.first_air_date;

  return (
    <div
      className="movieCard"
      onClick={() =>
        resolvedMediaType && navigate(`/${resolvedMediaType}/${data.id}`)
      }
    >
      <div className="posterBlock">
        <Img className="posterImg" src={posterUrl} />

        {resolvedMediaType && (
          <AddToListButton
            className="onCard"
            showLabel={false}
            media={{
              id: data.id,
              mediaType: resolvedMediaType,
              title: data.title || data.name,
              poster_path: data.poster_path,
              vote_average: data.vote_average,
              release_date: dateValue,
            }}
          />
        )}
      </div>

      <div className="textBlock">
        <span className="title">{data.title || data.name}</span>
        <span className="date">
          {dateValue
            ? dayjs(dateValue).format("MMM D, YYYY")
            : t("movieCard.tba")}
        </span>
      </div>
    </div>
  );
};

export default MovieCard;
