import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom"; //use to navigate to url/Route
import "./style.scss";
import Typewriter from "typewriter-effect";
import { useSelector } from "react-redux";
import useFetch from "../../../hooks/useFetch";

import Img from "../../../components/lazyLoadImage/Img";
import ContentWrapper from "../../../components/contentWrapper/contentWrapper";
import levi from "../../../gifs/csm power.gif";
import type { RootState } from "../../../store/store";
import type { TmdbMedia } from "../../../types/tmdb";
import { useI18n } from "../../../i18n";
const HeroBanner = () => {
  const { t, locale } = useI18n();
  const [background, setBackground] = useState(""); // sets background img of HOME PAGE
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { url } = useSelector((state: RootState) => state.home);

  const { data, loading } = useFetch<{ results?: TmdbMedia[] | null }>(
    "/tv/top_rated"
  ); //api call
  //api.themoviedb.org/3/discover/movie?with_genres=16    || /movie/top_rated

  // const { data, loading } = useFetch("/discover/movie?with_genres=16"); //api call
  useEffect(() => {
    const backdropPath =
      data?.results?.[Math.floor(Math.random() * 20)]?.backdrop_path;
    const bg = String(url?.backdrop) + String(backdropPath); //got this from api and assign to bg to set background image of home page
    // console.log("bg is ",bg);

    // conditional rendering
    const text = String(bg);
    const arr = text.split("/");
    // console.log('arr ', arr);
    if (arr[0] == "undefined") {
      setBackground(levi);
    } else {
      setBackground(bg);
    }
  }, [data, url?.backdrop]);

  //this method takes input and sends via component
  const searchQueryHandler = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && query.length > 0) {
      navigate(`/search/${query}`); //means go to search page . cuz path-> /search/:query (params)
      // console.log(query);
    }
  };

  // const searchBtn = (e) =>{
  //     console.log("e");
  // }

  return (
    <div className="heroBanner">
      {!loading && (
        <div className="backdrop-img">
          <Img src={background} />
        </div>
      )}

      <div className="opacity-layer"></div>
      <ContentWrapper>
        <div className="heroBannerContent">
          <span className="title">
            <Typewriter
              key={locale}
              options={{
                strings: ["❤️", ` ${t("home.heroWelcome")}`],
                autoStart: true,
                loop: true,
              }}
            />
          </span>
          <span className="subTitle">{t("home.heroSubtitle")}</span>
          <div className="searchInput">
            <input
              type="text"
              placeholder={t("nav.searchPlaceholder")}
              onChange={(e) => setQuery(e.target.value)}
              onKeyUp={searchQueryHandler}
            />
            <button type="submit" onClick={() => navigate(`/search/${query}`)}>
              {t("home.searchButton")}
            </button>
          </div>
        </div>
      </ContentWrapper>
    </div>
  );
};
export default HeroBanner;
