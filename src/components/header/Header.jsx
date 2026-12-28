import { useState, useEffect, useRef } from "react";
import { FaUserCircle } from "react-icons/fa";
import { HiOutlineSearch } from "react-icons/hi"; //search icon
import { SlMenu } from "react-icons/sl"; //hamberger icon
import { VscChromeClose } from "react-icons/vsc"; //close icon
import { useNavigate, useLocation } from "react-router-dom"; //use navigate to go to  pages

import "./style.scss";

import logo from "../../assets/logo.svg";
import ContentWrapper from "../contentWrapper/contentWrapper";
import { useAuth } from "../../context/AuthContext";

const Header = () => {
  const { user } = useAuth();
  const [show, setShow] = useState("top"); // creating scrolling effect with this
  const lastScrollY = useRef(0);
  const [mobileMenu, setMobileMenu] = useState(false); // hamberger munu
  const [query, setQuery] = useState(""); //for search
  const [showSearch, setShowSearch] = useState(""); //search bar opening/closing with this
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


  const isActive = (type) => {
    const path = location.pathname;
    if (type === "movie") {
      return path.startsWith("/explore/movie") || path.startsWith("/movie/");
    }
    if (type === "tv") {
      return path.startsWith("/explore/tv") || path.startsWith("/tv/");
    }
    if (type === "lists") {
      return path.startsWith("/lists") || path.startsWith("/list/");
    }
    if (type === "mylist") {
      return path.startsWith("/mylist") || path.startsWith("/u/");
    }
    if (type === "stats") {
      return path.startsWith("/stats");
    }
    return path.startsWith(`/${type}`);
  };

  const searchQueryHandler = (event) => {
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

  const navigationHandler = (type) => {
    if (type === "movie") {
      navigate("/explore/movie");
    } else if (type === "tv") {
      navigate("/explore/tv");
    }
    else if (type === "contact") {
      navigate("/contact");
    }
    else if ( type == "mylist")
    {
       navigate("/mylist")
    }
    else if (type === "reviews") {
      navigate("/reviews");
    }
    else if (type === "lists") {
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
              Movies
            </li>
            <li
              className={`menuItem ${isActive("tv") ? "isActive" : ""}`}
              onClick={() => navigationHandler("tv")}
            >
              Shows
            </li>
            <li
              className={`menuItem ${isActive("reviews") ? "isActive" : ""}`}
              onClick={() => navigationHandler("reviews")}
            >
              Reviews
            </li>
            <li
              className={`menuItem ${isActive("lists") ? "isActive" : ""}`}
              onClick={() => navigationHandler("lists")}
            >
              Lists
            </li>
            <li
              className={`menuItem statsNavItem ${
                isActive("stats") ? "isActive" : ""
              }`}
              onClick={() => navigationHandler("stats")}
            >
              Stats
            </li>
            <li
              className={`menuItem ${isActive("mylist") ? "isActive" : ""}`}
              onClick={() => navigationHandler("mylist")}
            >
              MyList
            </li>
            <li
              className={`menuItem ${isActive("contact") ? "isActive" : ""}`}
              onClick={() => navigationHandler("contact")}
            >
              Contact
            </li>
            <li className="menuItem">
              <HiOutlineSearch onClick={openSearch} />
            </li>
          </ul>

          <button
            type="button"
            className={`accountEntry ${isActive("mylist") ? "isActive" : ""}`}
            onClick={() => {
              setMobileMenu(false);
              navigate(user ? "/mylist" : "/login");
            }}
            aria-label={user ? "Open your account" : "Sign in"}
          >
            <FaUserCircle aria-hidden="true" />
            <span>{user ? user.displayName || "Account" : "Sign in"}</span>
          </button>

          <div className="mobileMenuItems">
            <HiOutlineSearch onClick={openSearch} />
            {mobileMenu ? (
              <VscChromeClose onClick={() => setMobileMenu(false)} />
            ) : (
              <SlMenu onClick={openMobileMenu} />
            )}
          </div>
        </ContentWrapper>
        {showSearch && (
          <div className="searchBar">
            <ContentWrapper>
              <div className="searchInput">
                <input
                  type="text"
                  placeholder="Search for a movie or show ......"
                  onKeyUp={searchQueryHandler}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <VscChromeClose
                  onClick={() => {
                    setQuery("");
                    setShowSearch(false);
                  }}
                />
              </div>
            </ContentWrapper>
          </div>
        )}
      </header>
    </>
  );
};

export default Header;
