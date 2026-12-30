import { useState } from "react";
import ContentWrapper from "../../../components/contentWrapper/contentWrapper";
import SwitchTabs from "../../../components/switchTabs/SwitchTabs";
import useFetch from "../../../hooks/useFetch";
import Carousel from "../../../components/carousel/Carousel";
import type { MediaType } from "../../../types/domain";
import type { TmdbMedia } from "../../../types/tmdb";
import { useI18n } from "../../../i18n";
//css for all carousal is in Home style.scss
const Animation = () => {
  const { t } = useI18n();
  const [endpoint, setEndpoint] = useState<MediaType>("movie"); //send this to api call

  const { data, loading } = useFetch<{ results?: TmdbMedia[] | null }>(
    `/discover/${endpoint}?with_genres=16`
  );

  const onTabChange = (_tab: string, index: number) => {
    setEndpoint(index === 0 ? "movie" : "tv");
  };

  return (
    <div className="carouselSection">
      <ContentWrapper>
        <span className="carouselTitle">{t("home.animation")}</span>
        <SwitchTabs
          data={[t("home.movies"), t("home.shows")]}
          onTabChange={onTabChange}
        />
        {/* above we can render more things to like year month etc && 1st onTabChange is prop and 2nd one is method we created*/}
      </ContentWrapper>
    {/* {    console.log(data?.results) } */}
          <Carousel
            data={data?.results}
            loading={loading}
            endpoint={endpoint}
          />
       
    </div>
  );
};

export default Animation;
