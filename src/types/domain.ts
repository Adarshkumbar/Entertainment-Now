import type { FieldValue, Timestamp } from "firebase/firestore";

export type MediaType = "movie" | "tv";

export type TimeValue = Timestamp | FieldValue | null;

export interface DateLike {
  toDate(): Date;
}

export type TimeInput =
  | Timestamp
  | Date
  | DateLike
  | string
  | number
  | null
  | undefined;

export interface MediaInput {
  id?: number | string | null;
  tmdbId?: number | string | null;
  mediaType?: string | null;
  media_type?: string | null;
  title?: string | null;
  name?: string | null;
  poster_path?: string | null;
  posterPath?: string | null;
  vote_average?: number | string | null;
  voteAverage?: number | null;
  release_date?: string | null;
  first_air_date?: string | null;
  releaseDate?: string | null;
  [key: string]: unknown;
}

export interface MediaSnapshot {
  tmdbId: number | null;
  mediaType: MediaType | null;
  title: string;
  posterPath: string;
  voteAverage: number | null;
  releaseDate: string;
}

export interface RequiredMediaSnapshot extends MediaSnapshot {
  tmdbId: number;
  mediaType: MediaType;
}

export interface AuthUserLike {
  uid?: string | null;
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
}

export interface AuthorSnapshot {
  displayName: string;
  photoURL: string;
}

export type ProfileSection = "library" | "diary" | "reviews" | "lists";

export type ProfileVisibility = Record<ProfileSection, boolean>;

export interface ProfileStats {
  watchlist: number;
  watched: number;
  favorites: number;
  ratings: number;
  reviews: number;
  lists: number;
}

export interface ProfileMigrations {
  listToLibrary?: boolean;
  [key: string]: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  bio: string;
  isPublic: boolean;
  visibility: ProfileVisibility;
  stats: ProfileStats;
  migrations?: ProfileMigrations;
  createdAt?: TimeValue;
  updatedAt?: TimeValue;
}

export interface UserProfileWithId extends UserProfile {
  id: string;
}

export interface ProfileUpdateInput {
  displayName?: string;
  photoURL?: string;
  bio?: string;
  isPublic?: boolean;
  visibility?: Partial<ProfileVisibility>;
}

export type WatchStatus = "watchlist" | "watching" | "watched" | "dropped";

export interface LibraryDocument extends RequiredMediaSnapshot {
  status: WatchStatus | null;
  favorite: boolean;
  liked: boolean;
  rating: number | null;
  ratedAt: TimeValue;
  watchedAt: TimeValue;
  lastWatchedAt: TimeValue;
  rewatchCount: number;
  note: string;
  tags: string[];
  addedAt: TimeValue;
  updatedAt: TimeValue;
}

export interface LibraryEntry extends LibraryDocument {
  id: string;
}

export type LibraryWrite = Partial<
  Omit<LibraryDocument, "mediaType" | "tmdbId">
> &
  Partial<MediaSnapshot>;

export interface TvProgressDocument extends RequiredMediaSnapshot {
  mediaKey: string;
  watchedEpisodes: Record<string, true>;
  watchedCount: number;
  updatedAt: TimeValue;
}

export interface TvProgress extends TvProgressDocument {
  id: string;
}

export interface DiaryEntryDocument extends RequiredMediaSnapshot {
  mediaKey: string;
  watchedOn: Timestamp;
  rewatch: boolean;
  rating: number | null;
  review: string;
  containsSpoilers: boolean;
  tags: string[];
  hasReview: boolean;
  reviewId: string | null;
  createdAt: TimeValue;
  updatedAt: TimeValue;
}

export interface DiaryEntry extends DiaryEntryDocument {
  id: string;
}

export interface ReviewDocument extends RequiredMediaSnapshot {
  entryId: string;
  uid: string;
  author: AuthorSnapshot;
  mediaKey: string;
  rating: number | null;
  body: string;
  containsSpoilers: boolean;
  upvoteCount?: number;
  downvoteCount?: number;
  score?: number;
  createdAt: TimeValue;
  updatedAt: TimeValue;
}

export interface Review extends ReviewDocument {
  id: string;
}

export type VoteValue = 1 | -1;

export interface ReviewVoteDocument {
  uid: string;
  value: VoteValue;
  createdAt: TimeValue;
  updatedAt: TimeValue;
}

export interface ReviewVote extends ReviewVoteDocument {
  id: string;
}

export interface CommentDocument {
  uid: string;
  author: AuthorSnapshot;
  body: string;
  containsSpoilers: boolean;
  parentId: string | null;
  createdAt: TimeValue;
  updatedAt: TimeValue;
}

export interface Comment extends CommentDocument {
  id: string;
}

export interface CuratedListDocument {
  uid: string;
  owner: AuthorSnapshot;
  title: string;
  description: string;
  isPublic: boolean;
  isRanked: boolean;
  itemCount: number;
  coverPosterPath: string;
  createdAt: TimeValue;
  updatedAt: TimeValue;
}

export interface CuratedList extends CuratedListDocument {
  id: string;
}

export interface ListItemDocument extends RequiredMediaSnapshot {
  mediaKey: string;
  order: number;
  note: string;
  addedAt: TimeValue;
  updatedAt: TimeValue;
}

export interface ListItem extends ListItemDocument {
  id: string;
}

export interface ShareItem extends RequiredMediaSnapshot {
  rank: number;
}

export interface ShareDocument {
  ownerUid: string;
  items: ShareItem[];
  createdAt: TimeValue;
  updatedAt: TimeValue;
}

export interface ShareSnapshot extends ShareDocument {
  id: string;
}

export type WithId<T> = T & { id: string };
