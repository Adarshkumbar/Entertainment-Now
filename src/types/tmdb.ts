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
