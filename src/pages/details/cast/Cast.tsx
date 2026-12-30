import { useSelector } from "react-redux";

import "./style.scss";

import ContentWrapper from "../../../components/contentWrapper/contentWrapper";
import Img from "../../../components/lazyLoadImage/Img";
import avatar from "../../../assets/avatar.png";
import type { RootState } from "../../../store/store";
import type { TmdbCastMember } from "../../../types/tmdb";
import { useI18n } from "../../../i18n";

type CastProps = {
  data?: TmdbCastMember[] | null;
  loading?: boolean;
};

const Cast = ({ data, loading }: CastProps) => {
  const { url } = useSelector((state: RootState) => state.home);
  const { t } = useI18n();

  const skeleton = () => {
    return (
      <div className="skItem">
        <div className="circle skeleton"></div>
        <div className="row skeleton"></div>
        <div className="row2 skeleton"></div>
      </div>
    );
  };
  return (
    <div className="castSection">
      <ContentWrapper>
        <div className="sectionHeading">{t("details.cast")}</div>
        {!loading ? (
          <div className="listItems">
            {data?.map((item) => {
              const imgUrl = item.profile_path
                ? `${String(url.profile)}${item.profile_path}`
                : avatar;
              return (
                <div key={item.id} className="listItem">
                  <div className="profileImg">
                    <Img src={imgUrl} />
                  </div>
                  <div className="name">{item.name}</div>
                  <div className="character">{item.character}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="castSkeleton">
            {skeleton()}
            {skeleton()}
            {skeleton()}
            {skeleton()}
            {skeleton()}
            {skeleton()}
          </div>
        )}
      </ContentWrapper>
    </div>
  );
};

export default Cast;
