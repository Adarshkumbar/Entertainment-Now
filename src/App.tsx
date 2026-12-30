import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useDispatch } from "react-redux";

import { fetchDataFromApi } from "./utils/api";
import { getApiConfiguration, getGenres } from "./store/homeSlice";
import type { Genre } from "./store/homeSlice";
import type { AppDispatch } from "./store/store";

import Home from "./pages/home/Home";
import Details from "./pages/details/Details";
import SearchResult from "./pages/searchResult/SearchResult";
import Explore from "./pages/explore/Explore";
import PageNotFound from "./pages/404/pageNotFound";
import Contact from "./pages/contact/Contact";
import Login from "./pages/myList/Login";
import SignUp from "./pages/myList/SignUp";
import SharedList from "./pages/myList/SharedList";
import Library from "./pages/library/Library";
import ListDetail from "./pages/lists/ListDetail";
import PublicProfile from "./pages/profile/PublicProfile";
import Reviews from "./pages/reviews/Reviews";
import Stats from "./pages/stats/Stats";
import LoadingReact from "./components/spinner/LoadingReact";
import ProtectedRoute from "./components/protectedRoute/ProtectedRoute";
import { WatchRegionProvider } from "./context/WatchRegionContext";
import { useI18n } from "./i18n";

type TmdbConfigurationResponse = {
  images?: {
    secure_base_url?: string;
  };
};

type GenreListResponse = {
  genres?: Genre[] | null;
};

function App() {
  const dispatch = useDispatch<AppDispatch>();
  const { locale } = useI18n();

  useEffect(() => {
    let active = true;

    const fetchApiConfig = async () => {
      try {
        const res = await fetchDataFromApi<TmdbConfigurationResponse>(
          "/configuration"
        );
        const imageBase = res?.images?.secure_base_url;
        if (!active || !imageBase) return;
        dispatch(
          getApiConfiguration({
            backdrop: imageBase + "original",
            poster: imageBase + "original",
            profile: imageBase + "original",
          })
        );
      } catch (error) {
        console.error("Failed to load TMDB configuration:", error);
      }
    };

    fetchApiConfig();

    return () => {
      active = false;
    };
  }, [dispatch]);

  useEffect(() => {
    let active = true;

    const genresCall = async () => {
      try {
        const [tv, movie] = await Promise.all([
          fetchDataFromApi<GenreListResponse>("/genre/tv/list"),
          fetchDataFromApi<GenreListResponse>("/genre/movie/list"),
        ]);
        const allGenres: Record<string, Genre> = {};
        [...(tv?.genres || []), ...(movie?.genres || [])].forEach((genre) => {
          allGenres[genre.id] = genre;
        });
        if (active) dispatch(getGenres(allGenres));
      } catch (error) {
        console.error("Failed to load genres:", error);
      }
    };

    genresCall();

    return () => {
      active = false;
    };
  }, [dispatch, locale]);

  return (
    <WatchRegionProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/movie/:id" element={<Details />} />
        <Route path="/tv/:id" element={<Details />} />
        <Route path="/search/:query" element={<SearchResult />} />
        <Route path="/explore/:mediaType" element={<Explore />} />
        <Route path="/reviews" element={<Reviews />} />
        <Route path="/lists" element={<Library />} />
        <Route path="/lists/:listId" element={<ListDetail />} />
        <Route path="/u/:uid" element={<PublicProfile />} />
        <Route path="/contact" element={<Contact />} />
        <Route
          path="/mylist"
          element={
            <ProtectedRoute>
              <Navigate to="/lists?tab=library" replace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/stats"
          element={
            <ProtectedRoute>
              <Stats />
            </ProtectedRoute>
          }
        />
        <Route path="/list/:shareId" element={<SharedList />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/loader" element={<LoadingReact />} />
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </BrowserRouter>
    </WatchRegionProvider>
  );
}

export default App;
