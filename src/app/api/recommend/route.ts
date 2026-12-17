import { NextRequest, NextResponse } from "next/server";
import {
  buildEksiUrl,
  buildTrailerUrl,
  tmdbBackdrop,
  tmdbFetch,
  tmdbPoster
} from "@/lib/tmdb";
import { getOmdbRatings } from "@/lib/omdb";
import { matchPlatformSlugs } from "@/lib/platforms";
import type { MovieCardData } from "@/lib/types";

interface TmdbListRes {
  results?: Array<{
    id: number;
    title: string;
    original_title: string;
    release_date?: string;
    overview?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
    genre_ids?: number[];
    vote_average?: number;
    vote_count?: number;
  }>;
}

interface TmdbMovieFull {
  id: number;
  title: string;
  original_title: string;
  release_date?: string;
  runtime?: number | null;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  imdb_id?: string | null;
  genres?: Array<{ id: number; name: string }>;
  credits?: { crew?: Array<{ job?: string; name?: string }> };
  "watch/providers"?: {
    results?: { TR?: { flatrate?: Array<{ provider_name: string }> } };
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const refIds: number[] = Array.isArray(body.refIds) ? body.refIds.slice(0, 3).map(Number).filter(Number.isFinite) : [];
    const selectedPlatforms: string[] = Array.isArray(body.platforms) ? body.platforms : [];
    const selectedGenres: number[] = Array.isArray(body.genres) ? body.genres.map(Number).filter(Number.isFinite) : [];
    const excludeIds = new Set<number>([
      ...refIds,
      ...(Array.isArray(body.excludeIds) ? body.excludeIds.map(Number).filter(Number.isFinite) : [])
    ]);
    const minImdb = Number.isFinite(Number(body.minImdb)) ? Number(body.minImdb) : 0;
    const minRt = Number.isFinite(Number(body.minRt)) ? Number(body.minRt) : 0;
    const maxRuntime = Number.isFinite(Number(body.maxRuntime)) ? Number(body.maxRuntime) : 999;
    const sortBy: string = body.sortBy || "match";

    const candidateHits = new Map<number, { refHits: number; fromRefs: string[]; tmdbVote: number }>();
    const refTitles = new Map<number, string>();

    if (refIds.length > 0) {
      await Promise.all(
        refIds.map(async (rid) => {
          const [meta, recs, sim] = await Promise.all([
            tmdbFetch<{ title: string }>(`/movie/${rid}`).catch(() => ({ title: "seçimin" })),
            tmdbFetch<TmdbListRes>(`/movie/${rid}/recommendations?page=1`).catch(() => ({ results: [] })),
            tmdbFetch<TmdbListRes>(`/movie/${rid}/similar?page=1`).catch(() => ({ results: [] }))
          ]);
          refTitles.set(rid, meta.title);

          for (const m of [...(recs.results || []), ...(sim.results || [])]) {
            if (!m.id || excludeIds.has(m.id)) continue;
            const prev = candidateHits.get(m.id) || { refHits: 0, fromRefs: [], tmdbVote: m.vote_average || 0 };
            prev.refHits += 1;
            if (!prev.fromRefs.includes(meta.title)) prev.fromRefs.push(meta.title);
            prev.tmdbVote = Math.max(prev.tmdbVote, m.vote_average || 0);
            candidateHits.set(m.id, prev);
          }
        })
      );
    }

    // Yeterli aday yoksa veya referans seçilmediyse TR popüler/keşfet havuzundan tamamla
    if (candidateHits.size < 20) {
      const genreParam = selectedGenres.length > 0 ? `&with_genres=${selectedGenres.join("|")}` : "";
      const discover = await tmdbFetch<TmdbListRes>(
        `/discover/movie?sort_by=vote_count.desc&vote_average.gte=6.5&include_adult=false&page=1${genreParam}`
      ).catch(() => ({ results: [] }));
      for (const m of discover.results || []) {
        if (!m.id || excludeIds.has(m.id) || candidateHits.has(m.id)) continue;
        candidateHits.set(m.id, { refHits: 0, fromRefs: [], tmdbVote: m.vote_average || 0 });
      }
    }

    // İlk 24 adayı zenginleştir (OMDb günlük limitini korumak için kontrollü tavan)
    const sortedIds = Array.from(candidateHits.entries())
      .sort((a, b) => b[1].refHits - a[1].refHits || b[1].tmdbVote - a[1].tmdbVote)
      .slice(0, 24)
      .map(([id]) => id);

    const enriched = await Promise.all(
      sortedIds.map(async (id): Promise<MovieCardData | null> => {
        try {
          const movie = await tmdbFetch<TmdbMovieFull>(`/movie/${id}?append_to_response=credits,watch/providers`);
          const providerNames = (movie["watch/providers"]?.results?.TR?.flatrate || []).map((p) => p.provider_name);
          const providers = matchPlatformSlugs(providerNames);
          const genreIds = (movie.genres || []).map((g) => g.id);

          // Platform filtresi (sadece seçilen platformlarda TR'de yayınlanıyorsa)
          if (selectedPlatforms.length > 0 && !providers.some((p) => selectedPlatforms.includes(p))) {
            return null;
          }
          if (selectedGenres.length > 0 && !selectedGenres.some((gid) => genreIds.includes(gid))) {
            return null;
          }
          if (movie.runtime && movie.runtime > maxRuntime) {
            return null;
          }

          const omdb = await getOmdbRatings(movie.imdb_id);
          const effectiveImdb = omdb.imdbRating ?? Number((movie.vote_average || 0).toFixed(1));
          if (minImdb > 0 && effectiveImdb < minImdb) return null;
          if (minRt > 0 && omdb.rtScore !== null && omdb.rtScore < minRt) return null;

          const hit = candidateHits.get(id)!;
          const year = movie.release_date ? Number.parseInt(movie.release_date.slice(0, 4), 10) || null : null;
          const director = movie.credits?.crew?.find((c) => c.job === "Director")?.name || null;

          const baseScore = hit.refHits > 0
            ? 70 + hit.refHits * 7 + Math.round(effectiveImdb * 2)
            : 65 + Math.round(effectiveImdb * 3);
          const matchScore = Math.min(98, Math.max(62, baseScore));

          const reason = hit.fromRefs.length > 0
            ? `${hit.fromRefs.slice(0, 2).join(" ve ")} seçimine benzer atmosfer ve izleyici eşleşmesi.`
            : `Seçtiğin Türkiye platformlarında yüksek puanlı öne çıkan yapımlardan.`;

          return {
            id: movie.id,
            title: movie.title,
            originalTitle: movie.original_title,
            year,
            runtime: movie.runtime || null,
            director,
            overview: movie.overview || "Bu yapım için henüz Türkçe özet eklenmemiş.",
            posterUrl: tmdbPoster(movie.poster_path, "w500"),
            backdropUrl: tmdbBackdrop(movie.backdrop_path, "w780"),
            genres: (movie.genres || []).map((g) => g.name),
            genreIds,
            providers,
            imdbRating: omdb.imdbRating,
            rtScore: omdb.rtScore,
            tmdbRating: Number((movie.vote_average || 0).toFixed(1)),
            trailerUrl: buildTrailerUrl(undefined, movie.original_title || movie.title, year),
            eksiUrl: buildEksiUrl(movie.title || movie.original_title),
            matchScore,
            reason
          };
        } catch {
          return null;
        }
      })
    );

    const movies = enriched.filter((m): m is MovieCardData => m !== null);

    movies.sort((a, b) => {
      if (sortBy === "imdb") return (b.imdbRating ?? b.tmdbRating) - (a.imdbRating ?? a.tmdbRating);
      if (sortBy === "rt") return (b.rtScore ?? 0) - (a.rtScore ?? 0);
      if (sortBy === "runtime") return (a.runtime ?? 999) - (b.runtime ?? 999);
      if (sortBy === "year") return (b.year ?? 0) - (a.year ?? 0);
      return b.matchScore - a.matchScore || (b.imdbRating ?? b.tmdbRating) - (a.imdbRating ?? a.tmdbRating);
    });

    return NextResponse.json({ movies, checkedCount: sortedIds.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Öneri hatası", movies: [] },
      { status: 500 }
    );
  }
}
