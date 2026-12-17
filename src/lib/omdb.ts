export interface OmdbRatings {
  imdbRating: number | null;
  rtScore: number | null;
}

const memCache = new Map<string, { data: OmdbRatings; expiresAt: number }>();
const TTL_MS = 1000 * 60 * 60 * 24 * 3; // 3 gün

export async function getOmdbRatings(imdbId: string | null | undefined): Promise<OmdbRatings> {
  if (!imdbId) return { imdbRating: null, rtScore: null };
  const apiKey = process.env.OMDB_API_KEY;
  if (!apiKey) return { imdbRating: null, rtScore: null };

  const cached = memCache.get(imdbId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const url = `https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { next: { revalidate: 259200 } });
    if (!res.ok) return { imdbRating: null, rtScore: null };
    const json = await res.json();
    if (json?.Response === "False") return { imdbRating: null, rtScore: null };

    const parsedImdb = Number.parseFloat(json?.imdbRating);
    const imdbRating = Number.isFinite(parsedImdb) ? parsedImdb : null;

    let rtScore: number | null = null;
    if (Array.isArray(json?.Ratings)) {
      const rt = json.Ratings.find((r: { Source?: string; Value?: string }) => r.Source === "Rotten Tomatoes");
      if (rt?.Value) {
        const parsedRt = Number.parseInt(String(rt.Value).replace("%", ""), 10);
        rtScore = Number.isFinite(parsedRt) ? parsedRt : null;
      }
    }

    const data: OmdbRatings = { imdbRating, rtScore };
    memCache.set(imdbId, { data, expiresAt: Date.now() + TTL_MS });
    return data;
  } catch {
    return { imdbRating: null, rtScore: null };
  }
}
