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
  original_language?: string;
  release_date?: string;
  runtime?: number | null;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  imdb_id?: string | null;
  belongs_to_collection?: { id: number; name: string } | null;
  genres?: Array<{ id: number; name: string }>;
  credits?: { crew?: Array<{ id?: number; job?: string; name?: string }> };
  "watch/providers"?: {
    results?: { TR?: { flatrate?: Array<{ provider_name: string }> } };
  };
}

interface TmdbPersonCredits {
  crew?: Array<{
    id: number;
    title?: string;
    job?: string;
    vote_average?: number;
    vote_count?: number;
  }>;
}

interface TmdbCollection {
  name?: string;
  parts?: Array<{
    id: number;
    title?: string;
    vote_average?: number;
  }>;
}

interface CandidateMeta {
  refHits: number;
  fromRefs: string[];
  sameDirectorOf?: string;
  sameCollectionOf?: string;
  tmdbVote: number;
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

    const candidateHits = new Map<number, CandidateMeta>();
    const refGenres = new Set<number>();
    const refLangs = new Set<string>();

    const upsert = (
      id: number,
      vote: number,
      refTitle: string,
      opts?: { director?: boolean; collection?: boolean; weight?: number }
    ) => {
      if (!id || excludeIds.has(id)) return;
      const prev = candidateHits.get(id) || { refHits: 0, fromRefs: [], tmdbVote: vote || 0 };
      prev.refHits += opts?.weight ?? 1;
      if (refTitle && !prev.fromRefs.includes(refTitle)) prev.fromRefs.push(refTitle);
      if (opts?.director) prev.sameDirectorOf = refTitle;
      if (opts?.collection) prev.sameCollectionOf = refTitle;
      prev.tmdbVote = Math.max(prev.tmdbVote, vote || 0);
      candidateHits.set(id, prev);
    };

    if (refIds.length > 0) {
      await Promise.all(
        refIds.map(async (rid) => {
          const [meta, recs1, recs2, sim1, sim2] = await Promise.all([
            tmdbFetch<TmdbMovieFull>(`/movie/${rid}?append_to_response=credits`).catch(() => null),
            tmdbFetch<TmdbListRes>(`/movie/${rid}/recommendations?page=1`).catch(() => ({ results: [] })),
            tmdbFetch<TmdbListRes>(`/movie/${rid}/recommendations?page=2`).catch(() => ({ results: [] })),
            tmdbFetch<TmdbListRes>(`/movie/${rid}/similar?page=1`).catch(() => ({ results: [] })),
            tmdbFetch<TmdbListRes>(`/movie/${rid}/similar?page=2`).catch(() => ({ results: [] }))
          ]);

          const refTitle = meta?.title || "seçimin";
          (meta?.genres || []).forEach((g) => refGenres.add(g.id));
          if (meta?.original_language) refLangs.add(meta.original_language);

          for (const m of [...(recs1.results || []), ...(recs2.results || [])]) {
            upsert(m.id, m.vote_average || 0, refTitle, { weight: 1.5 });
          }
          for (const m of [...(sim1.results || []), ...(sim2.results || [])]) {
            upsert(m.id, m.vote_average || 0, refTitle, { weight: 1 });
          }

          // Aynı yönetmenin diğer filmlerini ekle (ör. Kış Uykusu -> diğer NBC filmleri)
          const director = meta?.credits?.crew?.find((c) => c.job === "Director" && c.id);
          if (director?.id) {
            const pCredits = await tmdbFetch<TmdbPersonCredits>(`/person/${director.id}/movie_credits`).catch(() => ({ crew: [] }));
            for (const c of (pCredits.crew || []).filter((x) => x.job === "Director")) {
              upsert(c.id, c.vote_average || 0, refTitle, { director: true, weight: 4 });
            }
          }

          // Aynı film serisi / koleksiyon (ör. Avengers / devam filmleri)
          if (meta?.belongs_to_collection?.id) {
            const col = await tmdbFetch<TmdbCollection>(`/collection/${meta.belongs_to_collection.id}`).catch(() => ({ parts: [] }));
            for (const part of col.parts || []) {
              upsert(part.id, part.vote_average || 0, refTitle, { collection: true, weight: 3.5 });
            }
          }
        })
      );
    }

    // Referansın dili Türkçe (veya seçili türler) ise ekstra keşif havuzu ekle
    const discoverGenres = selectedGenres.length > 0 ? selectedGenres : Array.from(refGenres).slice(0, 2);
    const genreParam = discoverGenres.length > 0 ? `&with_genres=${discoverGenres.join("|")}` : "";

    const extraTasks: Array<Promise<TmdbListRes>> = [
      tmdbFetch<TmdbListRes>(`/discover/movie?sort_by=vote_count.desc&vote_average.gte=6.2&include_adult=false&page=1${genreParam}`).catch(() => ({ results: [] }))
    ];
    if (candidateHits.size < 45) {
      extraTasks.push(
        tmdbFetch<TmdbListRes>(`/discover/movie?sort_by=vote_count.desc&vote_average.gte=6.2&include_adult=false&page=2${genreParam}`).catch(() => ({ results: [] }))
      );
    }
    if (refLangs.has("tr")) {
      extraTasks.push(
        tmdbFetch<TmdbListRes>(`/discover/movie?with_original_language=tr&sort_by=vote_count.desc&vote_average.gte=6.5&include_adult=false&page=1`).catch(() => ({ results: [] }))
      );
    }

    const extraLists = await Promise.all(extraTasks);
    for (const list of extraLists) {
      for (const m of list.results || []) {
        if (!m.id || excludeIds.has(m.id) || candidateHits.has(m.id)) continue;
        candidateHits.set(m.id, { refHits: 0, fromRefs: [], tmdbVote: m.vote_average || 0 });
      }
    }

    // Önce TMDB tarafında 60 adayı hızlıca tara (OMDb limitini harcamadan TR platform filtresi!)
    const sortedIds = Array.from(candidateHits.entries())
      .sort((a, b) => b[1].refHits - a[1].refHits || b[1].tmdbVote - a[1].tmdbVote)
      .slice(0, 60)
      .map(([id]) => id);

    const tmdbPassed: Array<{ movie: TmdbMovieFull; providers: string[]; hit: CandidateMeta }> = [];

    await Promise.all(
      sortedIds.map(async (id) => {
        try {
          const movie = await tmdbFetch<TmdbMovieFull>(`/movie/${id}?append_to_response=credits,watch/providers`);
          const providerNames = (movie["watch/providers"]?.results?.TR?.flatrate || []).map((p) => p.provider_name);
          const providers = matchPlatformSlugs(providerNames);
          const genreIds = (movie.genres || []).map((g) => g.id);

          if (selectedPlatforms.length > 0 && !providers.some((p) => selectedPlatforms.includes(p))) return;
          if (selectedGenres.length > 0 && !selectedGenres.some((gid) => genreIds.includes(gid))) return;
          if (movie.runtime && movie.runtime > maxRuntime) return;

          tmdbPassed.push({ movie, providers, hit: candidateHits.get(id)! });
        } catch {}
      })
    );

    // Hayatta kalanlardan en iyi 24 adaya OMDb IMDb/RT puanı çek (hem çok daha fazla sonuç, hem düşük OMDb kullanımı)
    tmdbPassed.sort((a, b) => b.hit.refHits - a.hit.refHits || (b.movie.vote_average || 0) - (a.movie.vote_average || 0));
    const topMatches = tmdbPassed.slice(0, 24);

    const enriched = await Promise.all(
      topMatches.map(async ({ movie, providers, hit }): Promise<MovieCardData | null> => {
        const omdb = await getOmdbRatings(movie.imdb_id);
        const effectiveImdb = omdb.imdbRating ?? Number((movie.vote_average || 0).toFixed(1));
        if (minImdb > 0 && effectiveImdb < minImdb) return null;
        if (minRt > 0 && omdb.rtScore !== null && omdb.rtScore < minRt) return null;

        const year = movie.release_date ? Number.parseInt(movie.release_date.slice(0, 4), 10) || null : null;
        const director = movie.credits?.crew?.find((c) => c.job === "Director")?.name || null;

        const baseScore = hit.sameCollectionOf
          ? 94
          : hit.sameDirectorOf
          ? 92
          : hit.refHits > 0
          ? 70 + Math.round(hit.refHits * 4) + Math.round(effectiveImdb * 2)
          : 65 + Math.round(effectiveImdb * 3);
        const matchScore = Math.min(98, Math.max(62, baseScore));

        let reason: string;
        if (hit.sameCollectionOf) {
          reason = `${hit.sameCollectionOf} ile aynı film serisi / evreninde yer alıyor.`;
        } else if (hit.sameDirectorOf && director) {
          reason = `${hit.sameDirectorOf} ile aynı yönetmen (${director}) imzasını taşıyor.`;
        } else if (hit.fromRefs.length > 0) {
          reason = `${hit.fromRefs.slice(0, 2).join(" ve ")} seçimine benzer atmosfer ve izleyici eşleşmesi.`;
        } else {
          reason = `Seçtiğin Türkiye platformlarında yüksek puanlı öne çıkan yapımlardan.`;
        }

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
          genreIds: (movie.genres || []).map((g) => g.id),
          providers,
          imdbRating: omdb.imdbRating,
          rtScore: omdb.rtScore,
          tmdbRating: Number((movie.vote_average || 0).toFixed(1)),
          trailerUrl: buildTrailerUrl(undefined, movie.original_title || movie.title, year),
          eksiUrl: buildEksiUrl(movie.title || movie.original_title),
          matchScore,
          reason
        };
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

    return NextResponse.json({ movies, scannedCount: sortedIds.length, platformMatchCount: tmdbPassed.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Öneri hatası", movies: [] },
      { status: 500 }
    );
  }
}
