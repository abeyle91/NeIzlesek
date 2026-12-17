const TMDB_BASE = "https://api.themoviedb.org/3";
const IMG_BASE = "https://image.tmdb.org/t/p";

export function tmdbPoster(path: string | null | undefined, size = "w500"): string | null {
  return path ? `${IMG_BASE}/${size}${path}` : null;
}

export function tmdbBackdrop(path: string | null | undefined, size = "w780"): string | null {
  return path ? `${IMG_BASE}/${size}${path}` : null;
}

export async function tmdbFetch<T>(path: string, revalidate = 86400): Promise<T> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) {
    throw new Error("TMDB_READ_ACCESS_TOKEN ortam değişkeni tanımlı değil.");
  }
  const sep = path.includes("?") ? "&" : "?";
  const url = `${TMDB_BASE}${path}${sep}language=tr-TR`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    },
    next: { revalidate }
  });
  if (!res.ok) {
    throw new Error(`TMDB hatası (${res.status}): ${path}`);
  }
  return (await res.json()) as T;
}

export async function tmdbFetchRaw<T>(path: string, revalidate = 86400): Promise<T> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) {
    throw new Error("TMDB_READ_ACCESS_TOKEN ortam değişkeni tanımlı değil.");
  }
  const url = `${TMDB_BASE}${path}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    },
    next: { revalidate }
  });
  if (!res.ok) {
    throw new Error(`TMDB hatası (${res.status}): ${path}`);
  }
  return (await res.json()) as T;
}

export function buildEksiUrl(title: string): string {
  return `https://eksisozluk.com/?q=${encodeURIComponent(title.toLowerCase())}`;
}

export function buildTrailerUrl(
  videos: Array<{ site?: string; type?: string; key?: string }> | undefined,
  fallbackTitle: string,
  year: number | null
): string {
  const found =
    videos?.find((v) => v.site === "YouTube" && v.type === "Trailer" && v.key) ||
    videos?.find((v) => v.site === "YouTube" && v.key);
  if (found?.key) {
    return `https://www.youtube.com/watch?v=${found.key}`;
  }
  const q = `${fallbackTitle} ${year ?? ""} official trailer`.trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}
