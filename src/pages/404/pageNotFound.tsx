import "./style.scss";

import ContentWrapper from "../../components/contentWrapper/contentWrapper";
import { useI18n } from "../../i18n";

const PageNotFound = () => {
  const { t } = useI18n();
  return (
    <div className="pageNotFound">
      <ContentWrapper>
        <span className="bigText">404</span>
        <span className="smallText">😞 {t("notFound.title")} 😞</span>
      </ContentWrapper>
    </div>
  );
};

export default PageNotFound;
