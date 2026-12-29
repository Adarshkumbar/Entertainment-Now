import { useState } from "react";
import SwitchTabs from "../../../components/switchTabs/SwitchTabs";
import useFetch from "../../../hooks/useFetch";
import Carousel from "../../../components/carousel/Carousel";
import ContentWrapper from "../../../components/contentWrapper/contentWrapper";
import type { MediaType } from "../../../types/domain";
import type { TmdbMedia } from "../../../types/tmdb";

//css for all carousal is in Home style.scss

const Upcoming = () => {
  const [endpoint, setEndpoint] = useState<MediaType>("movie"); //send this to api call

  const { data, loading } = useFetch<{ results?: TmdbMedia[] | null }>(
    `/${endpoint}/upcoming`
  );

  //for every tab change we call API
  const onTabChange = (tab: string) => {
    setEndpoint(tab === "Movies" ? "movie" : "tv");
  };
  return (
    <div className="carouselSection">
      <ContentWrapper>
        <span className="carouselTitle">Upcoming</span>
        <SwitchTabs data={["Movies", "Shows"]} onTabChange={onTabChange} /> 
        {/* above we can render more things to like year month etc && 1st onTabChange is prop and 2nd one is method we created*/}
      </ContentWrapper>
      <Carousel data={data?.results} loading={loading} endpoint={endpoint} />
    </div>
  );
};
export default Upcoming;
