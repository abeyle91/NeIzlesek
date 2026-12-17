import { NextRequest, NextResponse } from "next/server";
import { tmdbFetch, tmdbPoster } from "@/lib/tmdb";
import type { SearchMovieItem } from "@/lib/types";

interface TmdbSearchResponse {
  results?: Array<{
    id: number;
    title: string;
    original_title: string;
    release_date?: string;
    poster_path?: string | null;
    vote_average?: number;
  }>;
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [] as SearchMovieItem[] });
  }

  try {
    const data = await tmdbFetch<TmdbSearchResponse>(
      `/search/movie?query=${encodeURIComponent(q)}&include_adult=false&page=1`,
      3600
    );
    const results: SearchMovieItem[] = (data.results || []).slice(0, 8).map((m) => ({
      id: m.id,
      title: m.title,
      originalTitle: m.original_title,
      year: m.release_date ? Number.parseInt(m.release_date.slice(0, 4), 10) || null : null,
      posterUrl: tmdbPoster(m.poster_path, "w185"),
      tmdbRating: Number((m.vote_average || 0).toFixed(1))
    }));
    return NextResponse.json({ results });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Arama hatası", results: [] },
      { status: 500 }
    );
  }
}
