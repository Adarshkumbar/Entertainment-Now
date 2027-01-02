import { FaGithub, FaLinkedin,FaDiscord } from "react-icons/fa";

import { Link } from "react-router-dom";


import "./style.scss";
import ContentWrapper from "../contentWrapper/contentWrapper";
import XIcon from "../socialIcons/XIcon";
import { useI18n } from "../../i18n";

const Footer = () => {
  const { t } = useI18n();

  return (
    <footer className="footer">
      <ContentWrapper>
        <ul className="menuItems">
          <li className="menuItem">{t("footer.terms")} </li>
          <li className="menuItem">{t("footer.privacy")}</li>
          <li className="menuItem">{t("footer.about")}</li>
          {/* <li className="menuItem">Blog</li> */}
          <li className="menuItem">{t("footer.faq")}</li>
        </ul>
        <div className="infoText">
          {t("footer.notice")}
          <br></br>
          {t("footer.madeWith")}
        </div>
        <div className="socialIcons">
          <a
            href="https://github.com/Adarshkumbar"
            target="_blank" rel="noopener noreferrer"
            style={{ color: "#FFF" }}
          >
            <span className="icon">
              <FaGithub />
            </span>
          </a>
          <Link
            to={"https://www.linkedin.com/in/adarshkumbar/"}
            target="_blank" rel="noopener noreferrer"
            style={{ color: "#FFF" }}
          >
            <span className="icon">
              <FaLinkedin />
            </span>
          </Link>
          <a
            href="https://x.com/AdarshKumbr"
            target="_blank" rel="noopener noreferrer"
            style={{ color: "#FFF" }}
            aria-label="X"
          >
            <span className="icon">
              <XIcon />
            </span>
          </a>
          <a
            href="https://discord.gg/wAw3Wg2JwF"
            target="_blank" rel="noopener noreferrer"
            style={{ color: "#FFF" }}
          >
            <span className="icon">
              <FaDiscord />
            </span>
          </a>
        </div>
      </ContentWrapper>
    </footer>
  );
};

export default Footer;
