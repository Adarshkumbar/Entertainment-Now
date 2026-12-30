import { useState, useEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import { FaUserCircle } from "react-icons/fa";
import { HiOutlineSearch } from "react-icons/hi"; //search icon
import { SlMenu } from "react-icons/sl"; //hamberger icon
import { VscChromeClose } from "react-icons/vsc"; //close icon
import { useNavigate, useLocation } from "react-router-dom"; //use navigate to go to  pages

import "./style.scss";

import logo from "../../assets/logo.svg";
import ContentWrapper from "../contentWrapper/contentWrapper";
import { useAuth } from "../../context/AuthContext";
import { LOCALES, useI18n } from "../../i18n";
import type { Locale } from "../../i18n";

type HeaderScrollState = "top" | "show" | "hide";
type NavType = "movie" | "tv" | "reviews" | "library" | "stats" | "contact";

const Header = () => {
  const { user } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const [show, setShow] = useState<HeaderScrollState>("top"); // creating scrolling effect with this
  const lastScrollY = useRef(0);
  const [mobileMenu, setMobileMenu] = useState(false); // hamberger munu
  const [query, setQuery] = useState(""); //for search
  const [showSearch, setShowSearch] = useState(false); //search bar opening/closing with this
  const navigate = useNavigate(); //use navigate to navigate to those pages
  const location = useLocation();//Basically it shows current location of page i.e home,movies,login etc

useEffect(()=>{
  window.scrollTo(0,0);
},[location])


  useEffect(()=>{// using this to make changes while scrolling ...effects and stuff
    const controlNavbar = () =>{
     if(window.scrollY > 200){
         if(window.scrollY > lastScrollY.current && !mobileMenu){
           setShow("hide")
         }
         else{
           setShow("show")
         }  
       }else{
       setShow("top")
      }
      lastScrollY.current = window.scrollY;
     }

     window.addEventListener("scroll",controlNavbar)
     return ()=>{
        window.removeEventListener("scroll", controlNavbar);
     }
   },[mobileMenu])


  const isActive = (type: NavType) => {
    const path = location.pathname;
    if (type === "movie") {
      return path.startsWith("/explore/movie") || path.startsWith("/movie/");
    }
    if (type === "tv") {
      return path.startsWith("/explore/tv") || path.startsWith("/tv/");
    }
    if (type === "library") {
      return (
        path.startsWith("/lists") ||
        path.startsWith("/list/") ||
        path.startsWith("/mylist") ||
        path.startsWith("/u/")
      );
    }
    if (type === "stats") {
      return path.startsWith("/stats");
    }
    return path.startsWith(`/${type}`);
  };

  const searchQueryHandler = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && query.trim().length > 0) {
      navigate(`/search/${encodeURIComponent(query.trim())}`);
      setQuery("");
      setShowSearch(false);
    }
  };

  const openSearch = () => {
    setMobileMenu(false);
    setShowSearch(true);
  };

  const openMobileMenu = () => {
    setMobileMenu(true);
    setShowSearch(false);
  };

  const navigationHandler = (type: NavType) => {
    if (type === "movie") {
      navigate("/explore/movie");
    } else if (type === "tv") {
      navigate("/explore/tv");
    }
    else if (type === "contact") {
      navigate("/contact");
    }
    else if (type === "reviews") {
      navigate("/reviews");
    }
    else if (type === "library") {
      navigate("/lists");
    }
    else if (type === "stats") {
      navigate("/stats");
    }
    setMobileMenu(false);
  };

  return (
    <>
      {/* adding header styling conditionally */}
      <header className={`header ${mobileMenu ? "mobileView " : " "} ${show}`}>
        <ContentWrapper>
          <div className="brand" onClick={() => navigate("/")}>
            <div className="logo">
              <img src={logo} alt="Entertainment Now" />
            </div>
            <div id="Enow">ENTERTAINMENT NOW</div>
          </div>
          <ul className="menuItems">
            {/* onclick navigate to desired route/page */}
            <li
              className={`menuItem ${isActive("movie") ? "isActive" : ""}`}
              onClick={() => navigationHandler("movie")}
            >
              {t("nav.movies")}
            </li>
            <li
              className={`menuItem ${isActive("tv") ? "isActive" : ""}`}
              onClick={() => navigationHandler("tv")}
            >
              {t("nav.shows")}
            </li>
            <li
              className={`menuItem ${isActive("reviews") ? "isActive" : ""}`}
              onClick={() => navigationHandler("reviews")}
            >
              {t("nav.reviews")}
            </li>
            <li
              className={`menuItem ${isActive("library") ? "isActive" : ""}`}
              onClick={() => navigationHandler("library")}
            >
              {t("nav.library")}
            </li>
            <li
              className={`menuItem statsNavItem ${
                isActive("stats") ? "isActive" : ""
              }`}
              onClick={() => navigationHandler("stats")}
            >
              {t("nav.stats")}
            </li>
            <li
              className={`menuItem ${isActive("contact") ? "isActive" : ""}`}
              onClick={() => navigationHandler("contact")}
            >
              {t("nav.contact")}
            </li>
            <li className="menuItem languageItem">
              <select
                className="languageSelect"
                value={locale}
                onChange={(event) => setLocale(event.target.value as Locale)}
                aria-label={t("nav.selectLanguage")}
                title={t("nav.language")}
              >
                {LOCALES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </li>
            <li className="menuItem">
              <button
                type="button"
                className="iconBtn"
                aria-label={t("nav.openSearch")}
                onClick={openSearch}
              >
                <HiOutlineSearch aria-hidden="true" />
              </button>
            </li>
          </ul>

          <button
            type="button"
            className={`accountEntry ${isActive("library") ? "isActive" : ""}`}
            onClick={() => {
              setMobileMenu(false);
              navigate(user ? "/lists?tab=library" : "/login");
            }}
            aria-label={user ? t("nav.openAccount") : t("common.signIn")}
          >
            <FaUserCircle aria-hidden="true" />
            <span>
              {user ? user.displayName || t("nav.account") : t("common.signIn")}
            </span>
          </button>

          <div className="mobileMenuItems">
            <button
              type="button"
              className="iconBtn"
              aria-label={t("nav.openSearch")}
              onClick={openSearch}
            >
              <HiOutlineSearch aria-hidden="true" />
            </button>
            {mobileMenu ? (
              <button
                type="button"
                className="iconBtn"
                aria-label={t("nav.closeMenu")}
                onClick={() => setMobileMenu(false)}
              >
                <VscChromeClose aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="iconBtn"
                aria-label={t("nav.openMenu")}
                onClick={openMobileMenu}
              >
                <SlMenu aria-hidden="true" />
              </button>
            )}
          </div>
        </ContentWrapper>
        {showSearch && (
          <div className="searchBar">
            <ContentWrapper>
              <div className="searchInput">
                <input
                  type="text"
                  placeholder={t("nav.searchPlaceholder")}
                  aria-label={t("nav.openSearch")}
                  onKeyUp={searchQueryHandler}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button
                  type="button"
                  className="iconBtn"
                  aria-label={t("nav.closeSearch")}
                  onClick={() => {
                    setQuery("");
                    setShowSearch(false);
                  }}
                >
                  <VscChromeClose aria-hidden="true" />
                </button>
              </div>
            </ContentWrapper>
          </div>
        )}
      </header>
    </>
  );
};

export default Header;
