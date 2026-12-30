import { useRef } from "react";
import {
  BsCaretLeft,
  BsCaretRight,
} from "react-icons/bs";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import dayjs from "dayjs";
import type { RootState } from "../../store/store";
import type { TmdbMedia } from "../../types/tmdb";
import Img from "../lazyLoadImage/Img";
import PosterFallback from "../../assets/no-poster.png";
import CircleRating from "../cicleRating/CircleRating";
import Genres from "../genres/Genres";
import AddToListButton from "../addToList/AddToListButton";
import { useI18n } from "../../i18n";

import "./style.scss";
import ContentWrapper from "../contentWrapper/contentWrapper";

type CarouselProps = {
  data?: TmdbMedia[] | null;
  loading?: boolean;
  endpoint?: string | null;
  title?: string | null;
};

const Carousel = (props: CarouselProps) => {
  const { data, loading, endpoint, title } = props;
  const { t } = useI18n();
  const carouselContainer = useRef<HTMLDivElement>(null);
  const { url } = useSelector((state: RootState) => state.home);
  const navigate = useNavigate();

  const navigation = (dir: "left" | "right") => {
    const container = carouselContainer.current;
    if (!container) return;

    const scrollAmount =
      dir === "left"
        ? container.scrollLeft - (container.offsetWidth + 18)
        : container.scrollLeft + (container.offsetWidth + 18);

    container.scrollTo({
      left: scrollAmount,
      behavior: "smooth",
    });
  };

  const skItem = () => {
    // this function is works / visible while loading/fetching data
    return (
      <div className="skeletonItem">
        <div className="posterBlock skeleton"></div>
        <div className="textBlock">
          <div className="title skeleton"></div>
          <div className="date skeleton"></div>
        </div>
      </div>
    );
  };

  return (
    <div className="carousel">
      <ContentWrapper>
        {title && <div className="carouselTitle">{title}</div>}
        <BsCaretLeft
          className=" carouselLefttNav arrow"
          onClick={() => navigation("left")}
          aria-label={t("carousel.previous")}
        />
        <BsCaretRight
          className="carouselRighttNav arrow"
          onClick={() => navigation("right")}
          aria-label={t("carousel.next")}
        />
        {!loading ? (
          <div className="carouselItems" ref={carouselContainer}>
            {data?.map((item) => {
              const posterUrl = item.poster_path && url?.poster
                ? url.poster + item.poster_path
                : PosterFallback;
              const resolvedMediaType = item.media_type || endpoint;
              return (
                <div
                  key={item.id}
                  className="carouselItem"
                  onClick={() =>
                    navigate(`/${resolvedMediaType}/${item.id}`)
                  }
                >
                  <div className="posterBlock">
                    <Img src={posterUrl} />
                    {resolvedMediaType && (
                      <AddToListButton
                        className="onCard"
                        showLabel={false}
                        media={{
                          id: item.id,
                          mediaType: resolvedMediaType,
                          title: item.title || item.name,
                          poster_path: item.poster_path,
                          vote_average: item.vote_average,
                          release_date: item.release_date || item.first_air_date,
                        }}
                      />
                    )}
                    <CircleRating
                      rating={
                        item.vote_average != null
                          ? Number(item.vote_average).toFixed(1)
                          : "0"
                      }
                    />
                    {/* .vote_average got this from api and  toFixed(1) this return only one decimal point value*/}
                    <Genres data={(item.genre_ids || []).slice(0, 3)} />
                  </div>
                  <div className="textBlock">
                    <span className="title">{item.title || item.name}</span>
                    <span className="date">
                      {dayjs(item.release_date || item.first_air_date).format(
                        "MMM D, YYYY"
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="loadingSkeleton">
            {skItem()}
            {skItem()}
            {skItem()}
            {skItem()}
            {skItem()}
          </div>
        )}
      </ContentWrapper>
    </div>
  );
};

export default Carousel;
