export interface MovieCardData {
  id: number;
  title: string;
  originalTitle: string;
  year: number | null;
  runtime: number | null;
  director: string | null;
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  genres: string[];
  genreIds: number[];
  providers: string[];
  imdbRating: number | null;
  rtScore: number | null;
  tmdbRating: number;
  trailerUrl: string | null;
  eksiUrl: string;
  matchScore: number;
  reason: string;
}

export interface SearchMovieItem {
  id: number;
  title: string;
  originalTitle: string;
  year: number | null;
  posterUrl: string | null;
  tmdbRating: number;
}

export interface MovieDetailData extends MovieCardData {
  cast: string[];
  tagline: string | null;
}

export interface UserReview {
  score: number;
  note: string;
  updatedAt: number;
}
