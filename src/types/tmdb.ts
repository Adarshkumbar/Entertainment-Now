export interface TmdbMedia {
  id: number;
  media_type?: string | null;
  title?: string | null;
  name?: string | null;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number | null;
  release_date?: string | null;
  first_air_date?: string | null;
  genre_ids?: number[] | null;
}

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbProductionCompany {
  id: number;
  name: string;
}

export interface TmdbCreatedBy {
  id: number;
  name: string;
}

export interface TmdbEpisode {
  id?: number | null;
  name?: string | null;
  overview?: string | null;
  episode_number?: number | null;
  season_number?: number | null;
  air_date?: string | null;
  still_path?: string | null;
  runtime?: number | null;
  vote_average?: number | null;
}

export interface TmdbSeasonSummary {
  id?: number | null;
  name?: string | null;
  season_number: number;
  episode_count?: number | null;
  air_date?: string | null;
  poster_path?: string | null;
}

export interface TmdbSeasonDetails {
  id?: number | null;
  name?: string | null;
  season_number: number;
  air_date?: string | null;
  poster_path?: string | null;
  episodes?: TmdbEpisode[] | null;
}

export interface TmdbMediaDetails extends TmdbMedia {
  overview?: string | null;
  tagline?: string | null;
  status?: string | null;
  runtime?: number | null;
  episode_run_time?: number[] | null;
  genres?: TmdbGenre[] | null;
  production_companies?: TmdbProductionCompany[] | null;
  created_by?: TmdbCreatedBy[] | null;
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
  seasons?: TmdbSeasonSummary[] | null;
  last_episode_to_air?: TmdbEpisode | null;
  next_episode_to_air?: TmdbEpisode | null;
  in_production?: boolean | null;
  last_air_date?: string | null;
  original_language?: string | null;
}

export interface TmdbVideo {
  id: string;
  key: string;
  name?: string | null;
  site?: string | null;
  type?: string | null;
  official?: boolean | null;
  iso_639_1?: string | null;
  iso_3166_1?: string | null;
  published_at?: string | null;
}

export interface TmdbVideoResults {
  results?: TmdbVideo[] | null;
}

export interface TmdbCastMember {
  id: number;
  name?: string | null;
  character?: string | null;
  profile_path?: string | null;
}

export interface TmdbCrewMember {
  id: number;
  name?: string | null;
  job?: string | null;
}

export interface TmdbCredits {
  cast?: TmdbCastMember[] | null;
  crew?: TmdbCrewMember[] | null;
}
