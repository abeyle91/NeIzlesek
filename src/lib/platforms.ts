export interface StreamingPlatform {
  id: string;
  name: string;
  short: string;
  color: string;
  tmdbKeywords: string[];
}

export const PLATFORMS: StreamingPlatform[] = [
  { id: "netflix", name: "Netflix", short: "N", color: "#e50914", tmdbKeywords: ["netflix"] },
  { id: "prime", name: "Prime Video", short: "P", color: "#00a8e1", tmdbKeywords: ["amazon prime", "prime video"] },
  { id: "disney", name: "Disney+", short: "D+", color: "#113ccf", tmdbKeywords: ["disney plus", "disney+"] },
  { id: "max", name: "Max", short: "M", color: "#7b2cff", tmdbKeywords: ["max", "blutv", "hbo max"] },
  { id: "mubi", name: "MUBI", short: "MU", color: "#1f2937", tmdbKeywords: ["mubi"] },
  { id: "gain", name: "Gain", short: "G", color: "#ec4899", tmdbKeywords: ["gain"] },
  { id: "exxen", name: "Exxen", short: "EX", color: "#eab308", tmdbKeywords: ["exxen"] },
  { id: "tabii", name: "Tabii", short: "T", color: "#10b981", tmdbKeywords: ["tabii"] },
  { id: "appletv", name: "Apple TV+", short: "TV", color: "#334155", tmdbKeywords: ["apple tv+", "apple tv plus"] },
  { id: "tod", name: "TOD", short: "TOD", color: "#06b6d4", tmdbKeywords: ["tod", "bein connect"] },
  { id: "tvplus", name: "TV+", short: "TV+", color: "#f97316", tmdbKeywords: ["tv+"] }
];

export const GENRES = [
  { id: 878, name: "Bilim Kurgu" },
  { id: 53, name: "Gerilim" },
  { id: 18, name: "Dram" },
  { id: 80, name: "Suç" },
  { id: 9648, name: "Gizem" },
  { id: 35, name: "Komedi" },
  { id: 28, name: "Aksiyon" },
  { id: 16, name: "Animasyon" }
];

export const RUNTIME_OPTIONS = [
  { label: "Hepsi", val: 999 },
  { label: "≤ 105 dk", val: 105 },
  { label: "≤ 125 dk", val: 125 },
  { label: "≤ 150 dk", val: 150 }
];

export function matchPlatformSlugs(providerNames: string[]): string[] {
  const matched = new Set<string>();
  for (const rawName of providerNames) {
    const lower = rawName.toLowerCase();
    for (const p of PLATFORMS) {
      if (p.tmdbKeywords.some((kw) => lower.includes(kw))) {
        matched.add(p.id);
      }
    }
  }
  return Array.from(matched);
}

export function getPlatformById(id: string): StreamingPlatform | undefined {
  return PLATFORMS.find((p) => p.id === id);
}

export const LANGUAGE_OPTIONS = [
  { code: "tr", name: "Türkçe" },
  { code: "en", name: "İngilizce" },
  { code: "fr", name: "Fransızca" },
  { code: "de", name: "Almanca" },
  { code: "it", name: "İtalyanca" },
  { code: "es", name: "İspanyolca" },
  { code: "fa", name: "Farsça" }
];

export const DECADE_OPTIONS = [
  { id: "2020s", label: "2020'ler", min: 2020, max: 2029 },
  { id: "2010s", label: "2010'lar", min: 2010, max: 2019 },
  { id: "2000s", label: "2000'ler", min: 2000, max: 2009 },
  { id: "1990s", label: "1990'lar", min: 1990, max: 1999 },
  { id: "1980s", label: "1980'ler", min: 1980, max: 1989 },
  { id: "older", label: "1979 öncesi", min: 1900, max: 1979 }
];
