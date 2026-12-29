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

export interface TmdbMediaDetails extends TmdbMedia {
  overview?: string | null;
  tagline?: string | null;
  status?: string | null;
  runtime?: number | null;
  episode_run_time?: number[] | null;
  genres?: TmdbGenre[] | null;
  production_companies?: TmdbProductionCompany[] | null;
  created_by?: TmdbCreatedBy[] | null;
}

export interface TmdbVideo {
  id: string;
  key: string;
  name?: string | null;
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
