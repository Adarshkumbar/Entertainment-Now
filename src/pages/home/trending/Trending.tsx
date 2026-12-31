import { useState } from "react";
import ContentWrapper from "../../../components/contentWrapper/contentWrapper";
import SwitchTabs from "../../../components/switchTabs/SwitchTabs";
import useFetch from "../../../hooks/useFetch";
import Carousel from "../../../components/carousel/Carousel";
import type { TmdbMedia } from "../../../types/tmdb";
import { useI18n } from "../../../i18n";

//css for all carousal is in Home style.scss

const Trending = () => {
  const { t } = useI18n();
  const [endpoint, setEndpoint] = useState<"day" | "week">("day"); //send this to api call

  const { data, loading } = useFetch<{ results?: TmdbMedia[] | null }>(
    `/trending/all/${endpoint}`
  );

  const onTabChange = (_tab: string, index: number) => {
    setEndpoint(index === 0 ? "day" : "week");
  };
  return (
    <div className="carouselSection">
      <ContentWrapper>
        <span className="carouselTitle">{t("home.trending")}</span>
        <SwitchTabs
          data={[t("home.day"), t("home.week")]}
          onTabChange={onTabChange}
        />
        {/* above we can render more things to like year month etc && 1st onTabChange is prop and 2nd one is method we created*/}
      </ContentWrapper>
        <Carousel data={data?.results} loading ={loading} />
    </div>
  );
};
export default Trending;
