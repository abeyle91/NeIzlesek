import { NextRequest, NextResponse } from "next/server";
import {
  buildEksiUrl,
  buildTrailerUrl,
  tmdbBackdrop,
  tmdbFetch,
  tmdbFetchRaw,
  tmdbPoster
} from "@/lib/tmdb";
import { getOmdbRatings } from "@/lib/omdb";
import { matchPlatformSlugs } from "@/lib/platforms";
import type { MovieDetailData } from "@/lib/types";

interface TmdbMovieFull {
  id: number;
  title: string;
  original_title: string;
  release_date?: string;
  runtime?: number | null;
  overview?: string;
  tagline?: string | null;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  imdb_id?: string | null;
  genres?: Array<{ id: number; name: string }>;
  credits?: {
    crew?: Array<{ job?: string; name?: string }>;
    cast?: Array<{ name?: string }>;
  };
  "watch/providers"?: {
    results?: {
      TR?: {
        flatrate?: Array<{ provider_name: string }>;
      };
    };
  };
}

interface TmdbVideos {
  results?: Array<{ site?: string; type?: string; key?: string }>;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: "Geçersiz film ID" }, { status: 400 });
  }

  try {
    const [movie, videosEn] = await Promise.all([
      tmdbFetch<TmdbMovieFull>(`/movie/${id}?append_to_response=credits,watch/providers`),
      tmdbFetchRaw<TmdbVideos>(`/movie/${id}/videos?language=en-US`).catch(() => ({ results: [] }))
    ]);

    const year = movie.release_date ? Number.parseInt(movie.release_date.slice(0, 4), 10) || null : null;
    const director = movie.credits?.crew?.find((c) => c.job === "Director")?.name || null;
    const cast = (movie.credits?.cast || []).slice(0, 6).map((c) => c.name || "").filter(Boolean);
    const providerNames = (movie["watch/providers"]?.results?.TR?.flatrate || []).map((p) => p.provider_name);
    const providers = matchPlatformSlugs(providerNames);
    const omdb = await getOmdbRatings(movie.imdb_id);

    const detail: MovieDetailData = {
      id: movie.id,
      title: movie.title,
      originalTitle: movie.original_title,
      year,
      runtime: movie.runtime || null,
      director,
      cast,
      tagline: movie.tagline || null,
      overview: movie.overview || "Bu yapım için henüz Türkçe özet eklenmemiş.",
      posterUrl: tmdbPoster(movie.poster_path, "w500"),
      backdropUrl: tmdbBackdrop(movie.backdrop_path, "w780"),
      genres: (movie.genres || []).map((g) => g.name),
      genreIds: (movie.genres || []).map((g) => g.id),
      providers,
      imdbRating: omdb.imdbRating,
      rtScore: omdb.rtScore,
      tmdbRating: Number((movie.vote_average || 0).toFixed(1)),
      trailerUrl: buildTrailerUrl(videosEn.results, movie.original_title || movie.title, year),
      eksiUrl: buildEksiUrl(movie.title || movie.original_title),
      matchScore: 0,
      reason: ""
    };

    return NextResponse.json({ movie: detail });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Film detayı alınamadı" },
      { status: 500 }
    );
  }
}
