"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  EyeOff,
  Film,
  Flame,
  Loader2,
  MessageSquareQuote,
  Moon,
  Play,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Star,
  Sun,
  X,
  Youtube
} from "lucide-react";
import { DECADE_OPTIONS, GENRES, getPlatformById, LANGUAGE_OPTIONS, PLATFORMS, RUNTIME_OPTIONS } from "@/lib/platforms";
import type { MovieCardData, MovieDetailData, SearchMovieItem, UserReview } from "@/lib/types";
import { StarRating } from "@/components/StarRating";

const STORAGE_KEY = "neizlesek_state_v1";

interface SavedState {
  selectedPlatforms: string[];
  selectedRefs: SearchMovieItem[];
  selectedGenres: number[];
  selectedLanguages: string[];
  selectedDecades: string[];
  minImdb: number;
  minRt: number;
  maxRuntime: number;
  sortBy: string;
  watchedMovies: MovieCardData[];
  dismissedMovies: MovieCardData[];
  reviews: Record<number, UserReview>;
  theme: "dark" | "light";
}

const DEFAULT_STATE: SavedState = {
  selectedPlatforms: ["netflix", "prime", "max", "mubi"],
  selectedRefs: [],
  selectedGenres: [],
  selectedLanguages: [],
  selectedDecades: [],
  minImdb: 6.5,
  minRt: 60,
  maxRuntime: 999,
  sortBy: "match",
  watchedMovies: [],
  dismissedMovies: [],
  reviews: {},
  theme: "dark"
};

export default function HomePage() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<"discover" | "watched" | "dismissed">("discover");
  const [state, setState] = useState<SavedState>(DEFAULT_STATE);
  const [filtersOpen, setFiltersOpen] = useState(true);

  const [movies, setMovies] = useState<MovieCardData[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchMovieItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const [modalMovie, setModalMovie] = useState<MovieCardData | null>(null);
  const [modalDetail, setModalDetail] = useState<MovieDetailData | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [draftScore, setDraftScore] = useState(7.5);
  const [draftNote, setDraftNote] = useState("");

  const [toast, setToast] = useState<{ msg: string; undo?: () => void; actionLabel?: string; action?: () => void } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setState({ ...DEFAULT_STATE, ...parsed });
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
    document.documentElement.classList.toggle("dark", state.theme !== "light");
  }, [state, hydrated]);

  const showToast = useCallback((msg: string, undo?: () => void, actionLabel?: string, action?: () => void) => {
    setToast({ msg, undo, actionLabel, action });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3800);
  }, []);

  const fetchRecommendations = useCallback(async () => {
    if (!hydrated) return;
    setLoadingRecs(true);
    setRecError(null);
    try {
      const excludeIds = [
        ...state.watchedMovies.map((m) => m.id),
        ...state.dismissedMovies.map((m) => m.id)
      ];
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          refIds: state.selectedRefs.map((r) => r.id),
          platforms: state.selectedPlatforms,
          genres: state.selectedGenres,
          languages: state.selectedLanguages,
          decades: state.selectedDecades,
          minImdb: state.minImdb,
          minRt: state.minRt,
          maxRuntime: state.maxRuntime,
          sortBy: state.sortBy,
          excludeIds
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Öneriler alınamadı");
      setMovies(json.movies || []);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : "Bir hata oluştu");
      setMovies([]);
    } finally {
      setLoadingRecs(false);
    }
  }, [
    hydrated,
    state.selectedRefs,
    state.selectedPlatforms,
    state.selectedGenres,
    state.selectedLanguages,
    state.selectedDecades,
    state.minImdb,
    state.minRt,
    state.maxRuntime,
    state.sortBy,
    state.watchedMovies,
    state.dismissedMovies
  ]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchRecommendations();
    }, 280);
    return () => clearTimeout(t);
  }, [fetchRecommendations]);

  // Canlı TMDB arama (debounced)
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const json = await res.json();
        setSearchResults(json.results || []);
        setDropdownOpen(true);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const closeModal = useCallback(() => {
    closeModal();
    setModalDetail(null);
    setModalLoading(false);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [closeModal]);

  const openMovieModal = async (movie: MovieCardData) => {
    setModalMovie(movie);
    setModalDetail(null);
    setModalLoading(true);
    const existing = state.reviews[movie.id];
    setDraftScore(existing?.score ?? 7.5);
    setDraftNote(existing?.note ?? "");
    try {
      const res = await fetch(`/api/movie/${movie.id}`);
      const json = await res.json();
      if (res.ok && json.movie) {
        setModalDetail({ ...json.movie, matchScore: movie.matchScore, reason: movie.reason });
      }
    } catch {
    } finally {
      setModalLoading(false);
    }
  };

  const markWatched = (movie: MovieCardData) => {
    setState((s) => ({
      ...s,
      watchedMovies: s.watchedMovies.some((m) => m.id === movie.id) ? s.watchedMovies : [movie, ...s.watchedMovies],
      dismissedMovies: s.dismissedMovies.filter((m) => m.id !== movie.id)
    }));
    showToast(
      `"${movie.title}" izlediklerime eklendi`,
      () => setState((s) => ({ ...s, watchedMovies: s.watchedMovies.filter((m) => m.id !== movie.id) })),
      "Puanla",
      () => openMovieModal(movie)
    );
  };

  const markDismissed = (movie: MovieCardData) => {
    setState((s) => ({
      ...s,
      dismissedMovies: s.dismissedMovies.some((m) => m.id === movie.id) ? s.dismissedMovies : [movie, ...s.dismissedMovies]
    }));
    showToast(`"${movie.title}" gizlendi`, () =>
      setState((s) => ({ ...s, dismissedMovies: s.dismissedMovies.filter((m) => m.id !== movie.id) }))
    );
  };

  const saveReview = (movie: MovieCardData) => {
    setState((s) => ({
      ...s,
      reviews: {
        ...s.reviews,
        [movie.id]: { score: draftScore, note: draftNote.trim(), updatedAt: Date.now() }
      },
      watchedMovies: s.watchedMovies.some((m) => m.id === movie.id) ? s.watchedMovies : [movie, ...s.watchedMovies]
    }));
    closeModal();
    showToast(`"${movie.title}" için ${draftScore.toFixed(1)}/10 kaydedildi`);
  };

  const deleteReview = (movieId: number, title: string) => {
    setState((s) => {
      const next = { ...s.reviews };
      delete next[movieId];
      return { ...s, reviews: next };
    });
    closeModal();
    showToast(`"${title}" yorumun silindi`);
  };

  const togglePlatform = (id: string) => {
    setState((s) => ({
      ...s,
      selectedPlatforms: s.selectedPlatforms.includes(id)
        ? s.selectedPlatforms.filter((x) => x !== id)
        : [...s.selectedPlatforms, id]
    }));
  };

  const toggleGenre = (id: number) => {
    setState((s) => ({
      ...s,
      selectedGenres: s.selectedGenres.includes(id)
        ? s.selectedGenres.filter((x) => x !== id)
        : [...s.selectedGenres, id]
    }));
  };

  const toggleLanguage = (code: string) => {
    setState((s) => ({
      ...s,
      selectedLanguages: s.selectedLanguages.includes(code)
        ? s.selectedLanguages.filter((x) => x !== code)
        : [...s.selectedLanguages, code]
    }));
  };

  const toggleDecade = (id: string) => {
    setState((s) => ({
      ...s,
      selectedDecades: s.selectedDecades.includes(id)
        ? s.selectedDecades.filter((x) => x !== id)
        : [...s.selectedDecades, id]
    }));
  };

  const activeMovie = modalDetail || modalMovie;

  const renderCard = (m: MovieCardData, mode: "discover" | "watched" | "dismissed") => {
    const rev = state.reviews[m.id];
    const displayImdb = m.imdbRating ?? m.tmdbRating;
    const isImdb = m.imdbRating !== null;

    return (
      <article
        key={m.id}
        className="group flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle hover:border-amber-400/60 transition-all"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => openMovieModal(m)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openMovieModal(m);
            }
          }}
          className="relative h-44 bg-gradient-to-br from-slate-800 to-slate-950 p-4 flex flex-col justify-between overflow-hidden cursor-pointer"
        >
          {m.backdropUrl || m.posterUrl ? (
            <img
              src={m.backdropUrl || m.posterUrl || ""}
              alt={m.title}
              className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:scale-105 transition-transform duration-300"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/40" />

          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {m.providers.map((pid) => {
                const p = getPlatformById(pid);
                if (!p) return null;
                return (
                  <span key={pid} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-black/65 border border-white/20 text-white">
                    <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
                    {p.name}
                  </span>
                );
              })}
            </div>
            {mode === "discover" && (
              <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-black/65 border border-amber-400/50 text-amber-300">
                %{m.matchScore} uyum
              </span>
            )}
          </div>

          <div className="relative z-10">
            <h3 className="text-lg font-extrabold text-white leading-tight group-hover:underline decoration-amber-400 underline-offset-4">
              {m.title}
            </h3>
            <p className="text-xs text-slate-200 mt-0.5">
              {m.year ?? "—"} {m.runtime ? `• ${m.runtime} dk` : ""} {m.director ? `• ${m.director}` : ""}
            </p>
          </div>
        </div>

        <div className="p-4 flex flex-col flex-1 gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300">
                <span className="text-[10px] font-extrabold bg-amber-400 text-slate-950 px-1 rounded">
                  {isImdb ? "IMDb" : "TMDB"}
                </span>
                {displayImdb.toFixed(1)}
              </span>
              {m.rtScore !== null && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300">
                  <Flame className="w-3 h-3" />
                  RT %{m.rtScore}
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{m.genres.slice(0, 2).join(" · ")}</span>
          </div>

          {mode === "discover" ? (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex-1">
              <span className="text-amber-600 dark:text-amber-400 font-semibold">Neden seversin:</span> {m.reason}
            </p>
          ) : (
            <div className="flex-1 space-y-2">
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{m.overview}</p>
              {mode === "watched" && (
                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-bg border border-slate-200 dark:border-borderSubtle text-xs space-y-1">
                  {rev ? (
                    <>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <StarRating score10={rev.score} size={13} />
                          <span className="font-bold text-amber-600 dark:text-amber-400">{rev.score.toFixed(1)}/10</span>
                        </div>
                        <button type="button" onClick={() => openMovieModal(m)} className="text-[11px] text-slate-500 hover:text-amber-500">
                          Düzenle
                        </button>
                      </div>
                      {rev.note && <p className="text-slate-700 dark:text-slate-300 line-clamp-3">"{rev.note}"</p>}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openMovieModal(m)}
                      className="w-full flex items-center justify-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium py-0.5"
                    >
                      <Star className="w-3.5 h-3.5" />
                      Puanla ve incelemeni yaz
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="pt-1 border-t border-slate-200 dark:border-borderSubtle/80 space-y-2">
            <button
              type="button"
              onClick={() => openMovieModal(m)}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-100 dark:bg-bg hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-borderSubtle text-xs font-semibold transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              Fragman & Detay
            </button>

            {mode === "discover" ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => markWatched(m)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  İzledim
                </button>
                <button
                  type="button"
                  onClick={() => markDismissed(m)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-rose-500/20 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-rose-500 text-xs font-semibold transition-colors"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  İlgilenmiyorum
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setState((s) => ({
                    ...s,
                    watchedMovies: mode === "watched" ? s.watchedMovies.filter((x) => x.id !== m.id) : s.watchedMovies,
                    dismissedMovies: mode === "dismissed" ? s.dismissedMovies.filter((x) => x.id !== m.id) : s.dismissedMovies
                  }))
                }
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-100 dark:bg-bg border border-slate-200 dark:border-borderSubtle text-xs font-semibold transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Keşfet&apos;e Geri Al
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <>
      <header className="glass-nav sticky top-0 z-40 border-b border-slate-200 dark:border-borderSubtle">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
              <Clapperboard className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg tracking-tight">
              Ne<span className="text-amber-500">İzlesek</span>
            </span>
          </div>

          <nav className="flex items-center gap-1 bg-slate-100 dark:bg-surface p-1 rounded-xl border border-slate-200 dark:border-borderSubtle">
            <button
              type="button"
              onClick={() => setActiveTab("discover")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                activeTab === "discover" ? "bg-amber-500 text-slate-950 font-semibold" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Keşfet</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("watched")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                activeTab === "watched" ? "bg-amber-500 text-slate-950 font-semibold" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>İzledim</span>
              <span className="px-1.5 rounded-full text-[11px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                {state.watchedMovies.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("dismissed")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                activeTab === "dismissed" ? "bg-amber-500 text-slate-950 font-semibold" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">İlgilenmiyorum</span>
              <span className="sm:hidden">Elenen</span>
              <span className="px-1.5 rounded-full text-[11px] bg-rose-500/20 text-rose-700 dark:text-rose-300">
                {state.dismissedMovies.length}
              </span>
            </button>
          </nav>

          <button
            type="button"
            aria-label="Temayı değiştir"
            onClick={() => setState((s) => ({ ...s, theme: s.theme === "light" ? "dark" : "light" }))}
            className="w-9 h-9 rounded-xl bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-amber-500 transition-colors shrink-0"
          >
            {state.theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === "discover" && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside className="lg:col-span-4 space-y-4">
              <div className="bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-500 text-xs flex items-center justify-center font-bold">1</span>
                    Üye Olduğun Platformlar
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setState((s) => ({
                        ...s,
                        selectedPlatforms: s.selectedPlatforms.length === PLATFORMS.length ? [] : PLATFORMS.map((p) => p.id)
                      }))
                    }
                    className="text-xs text-slate-500 hover:text-amber-500"
                  >
                    {state.selectedPlatforms.length === PLATFORMS.length ? "Temizle" : "Tümünü Seç"}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PLATFORMS.map((p) => {
                    const active = state.selectedPlatforms.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlatform(p.id)}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all ${
                          active
                            ? "bg-slate-100 dark:bg-slate-800/90 border-amber-400 text-slate-900 dark:text-white"
                            : "bg-slate-50 dark:bg-bg border-slate-200 dark:border-borderSubtle text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        <span className="w-6 h-6 rounded-md text-[10px] font-extrabold text-white flex items-center justify-center shrink-0" style={{ background: p.color }}>
                          {p.short}
                        </span>
                        <span className="text-xs font-medium truncate flex-1">{p.name}</span>
                        {active && <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between mb-1.5">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-500 text-xs flex items-center justify-center font-bold">2</span>
                    Buna Benzer Öner
                  </h2>
                  <span className="text-xs text-slate-500">{state.selectedRefs.length} / 3</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">TMDB üzerinden herhangi bir filmi arayıp ekle.</p>

                <div ref={searchWrapRef} className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onFocus={() => searchResults.length > 0 && setDropdownOpen(true)}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Film ara (ör. Interstellar, Kış Uykusu)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-bg border border-slate-200 dark:border-borderSubtle text-sm focus:outline-none focus:border-amber-400"
                  />
                  {searching && <Loader2 className="w-4 h-4 text-amber-500 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />}
                  {dropdownOpen && searchResults.length > 0 && (
                    <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-[#161b28] border border-slate-200 dark:border-borderSubtle rounded-xl shadow-2xl overflow-hidden z-30 max-h-72 overflow-y-auto">
                      {searchResults.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (state.selectedRefs.length >= 3) {
                              showToast("En fazla 3 referans film seçebilirsin.");
                              return;
                            }
                            if (!state.selectedRefs.some((r) => r.id === item.id)) {
                              setState((s) => ({ ...s, selectedRefs: [...s.selectedRefs, item] }));
                            }
                            setQuery("");
                            setDropdownOpen(false);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-3 text-left hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-borderSubtle/60 last:border-b-0"
                        >
                          {item.posterUrl ? (
                            <img src={item.posterUrl} alt={item.title} className="w-8 h-12 object-cover rounded shrink-0" />
                          ) : (
                            <div className="w-8 h-12 rounded bg-slate-700 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium truncate">
                              {item.title} {item.year ? <span className="text-xs text-slate-400">({item.year})</span> : null}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">{item.originalTitle}</div>
                          </div>
                          <span className="text-[11px] font-semibold text-amber-500 shrink-0">★ {item.tmdbRating}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  {state.selectedRefs.length === 0 ? (
                    <span className="text-xs text-slate-500">Henüz film seçilmedi — popüler öneriler listeleniyor.</span>
                  ) : (
                    state.selectedRefs.map((ref) => (
                      <span
                        key={ref.id}
                        className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-xs text-amber-700 dark:text-amber-200 font-medium"
                      >
                        {ref.title}
                        <button
                          type="button"
                          onClick={() => setState((s) => ({ ...s, selectedRefs: s.selectedRefs.filter((r) => r.id !== ref.id) }))}
                          className="w-4 h-4 rounded-full hover:bg-amber-500/30 flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setFiltersOpen((v) => !v)}
                  className="w-full p-4 sm:p-5 flex items-center justify-between text-left"
                >
                  <span className="text-sm font-semibold flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-700 text-xs flex items-center justify-center font-bold">3</span>
                    Tür, Puan ve Süre Filtreleri
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${filtersOpen ? "rotate-180" : ""}`} />
                </button>
                {filtersOpen && (
                  <div className="px-4 sm:px-5 pb-5 space-y-5 border-t border-slate-200 dark:border-borderSubtle/70 pt-4">
                    <div>
                      <div className="text-xs font-medium mb-2">Türler</div>
                      <div className="flex flex-wrap gap-1.5">
                        {GENRES.map((g) => {
                          const active = state.selectedGenres.includes(g.id);
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => toggleGenre(g.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                                active
                                  ? "bg-amber-500/20 border-amber-400 text-amber-700 dark:text-amber-300"
                                  : "bg-slate-50 dark:bg-bg border-slate-200 dark:border-borderSubtle text-slate-600 dark:text-slate-400"
                              }`}
                            >
                              {g.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span>Minimum IMDb</span>
                        <span className="font-bold text-amber-500">{state.minImdb.toFixed(1)}+</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={8.5}
                        step={0.1}
                        value={state.minImdb}
                        onChange={(e) => setState((s) => ({ ...s, minImdb: Number(e.target.value) }))}
                        className="w-full cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span>Minimum Rotten Tomatoes</span>
                        <span className="font-bold text-rose-500">%{state.minRt}+</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={95}
                        step={5}
                        value={state.minRt}
                        onChange={(e) => setState((s) => ({ ...s, minRt: Number(e.target.value) }))}
                        className="w-full cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium">Dil</span>
                        <button
                          type="button"
                          onClick={() => setState((s) => ({ ...s, selectedLanguages: [] }))}
                          className={`text-[11px] font-medium ${state.selectedLanguages.length === 0 ? "text-amber-500" : "text-slate-500 hover:text-amber-500"}`}
                        >
                          Tüm diller
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {LANGUAGE_OPTIONS.map((lang) => {
                          const active = state.selectedLanguages.includes(lang.code);
                          return (
                            <button
                              key={lang.code}
                              type="button"
                              onClick={() => toggleLanguage(lang.code)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                                active
                                  ? "bg-amber-500/20 border-amber-400 text-amber-700 dark:text-amber-300"
                                  : "bg-slate-50 dark:bg-bg border-slate-200 dark:border-borderSubtle text-slate-600 dark:text-slate-400"
                              }`}
                            >
                              {lang.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium">Yıl (On Yıl)</span>
                        {state.selectedDecades.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setState((s) => ({ ...s, selectedDecades: [] }))}
                            className="text-[11px] text-slate-500 hover:text-amber-500"
                          >
                            Tüm yıllar
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {DECADE_OPTIONS.map((d) => {
                          const active = state.selectedDecades.includes(d.id);
                          return (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => toggleDecade(d.id)}
                              className={`py-1.5 px-1 rounded-lg text-[11px] font-medium border ${
                                active
                                  ? "bg-amber-500/20 border-amber-400 text-amber-700 dark:text-amber-300"
                                  : "bg-slate-50 dark:bg-bg border-slate-200 dark:border-borderSubtle text-slate-600 dark:text-slate-400"
                              }`}
                            >
                              {d.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-medium mb-2">Maksimum Süre</div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {RUNTIME_OPTIONS.map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => setState((s) => ({ ...s, maxRuntime: opt.val }))}
                            className={`py-1.5 rounded-lg text-[11px] font-medium border ${
                              state.maxRuntime === opt.val
                                ? "bg-amber-500/20 border-amber-400 text-amber-700 dark:text-amber-300"
                                : "bg-slate-50 dark:bg-bg border-slate-200 dark:border-borderSubtle text-slate-600 dark:text-slate-400"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle rounded-2xl p-4">
                <div>
                  <h1 className="text-xl font-bold tracking-tight">Sana Özel Öneriler</h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {loadingRecs ? "TMDB & OMDb üzerinden taranıyor..." : `${movies.length} öneri bulundu`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={state.sortBy}
                    onChange={(e) => setState((s) => ({ ...s, sortBy: e.target.value }))}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-bg border border-slate-200 dark:border-borderSubtle text-xs sm:text-sm"
                  >
                    <option value="match">En Uygun Eşleşme</option>
                    <option value="imdb">IMDb Puanı (Yüksek)</option>
                    <option value="rt">Rotten Tomatoes (Yüksek)</option>
                    <option value="runtime">Süre (Kısadan Uzuna)</option>
                    <option value="year">Yıl (En Yeni)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (movies.length > 0) {
                        openMovieModal(movies[Math.floor(Math.random() * movies.length)]);
                      }
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-semibold"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Sürpriz Yap</span>
                  </button>
                </div>
              </div>

              {recError && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-500">
                  {recError} — `.env.local` dosyasındaki TMDB ve OMDb anahtarlarını kontrol et.
                </div>
              )}

              {loadingRecs ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-80 rounded-2xl bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle animate-pulse" />
                  ))}
                </div>
              ) : movies.length === 0 ? (
                <div className="bg-white dark:bg-surface border border-dashed border-slate-300 dark:border-borderSubtle rounded-2xl p-10 text-center">
                  <Film className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                  <h3 className="font-semibold">Eşleşen film bulunamadı</h3>
                  <p className="text-sm text-slate-500 mt-1">Platform sayısını artırabilir veya IMDb / Rotten Tomatoes eşiğini düşürebilirsin.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{movies.map((m) => renderCard(m, "discover"))}</div>
              )}
            </div>
          </section>
        )}

        {activeTab === "watched" && (
          <section className="space-y-4">
            <div className="bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle rounded-2xl p-5">
              <h1 className="text-xl font-bold">İzlediğim Filmler</h1>
              <p className="text-sm text-slate-500 mt-0.5">Buradaki filmler önerilerde tekrar karşına çıkmaz; puan ve incelemelerin cihazında saklanır.</p>
            </div>
            {state.watchedMovies.length === 0 ? (
              <div className="bg-white dark:bg-surface border border-dashed border-slate-300 dark:border-borderSubtle rounded-2xl p-10 text-center text-sm text-slate-500">
                Henüz izledim olarak işaretlediğin film yok.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{state.watchedMovies.map((m) => renderCard(m, "watched"))}</div>
            )}
          </section>
        )}

        {activeTab === "dismissed" && (
          <section className="space-y-4">
            <div className="bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle rounded-2xl p-5">
              <h1 className="text-xl font-bold">İlgilenmediklerim</h1>
              <p className="text-sm text-slate-500 mt-0.5">Elediğin filmler gizlenir; istersen tek tıkla geri alabilirsin.</p>
            </div>
            {state.dismissedMovies.length === 0 ? (
              <div className="bg-white dark:bg-surface border border-dashed border-slate-300 dark:border-borderSubtle rounded-2xl p-10 text-center text-sm text-slate-500">
                Şu an gizlenmiş film yok.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{state.dismissedMovies.map((m) => renderCard(m, "dismissed"))}</div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-borderSubtle py-5 text-center text-xs text-slate-500 px-4">
        Film ve platform verileri TMDB API (JustWatch) ve OMDb API ile sağlanır. Bu ürün TMDB tarafından onaylanmamıştır.
      </footer>

      {activeMovie && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle rounded-2xl shadow-2xl">
            <button
              type="button"
              onClick={() => closeModal()}
              className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center border border-white/20"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="relative h-48 bg-slate-900 p-5 flex flex-col justify-end overflow-hidden">
              {(activeMovie.backdropUrl || activeMovie.posterUrl) && (
                <img
                  src={activeMovie.backdropUrl || activeMovie.posterUrl || ""}
                  alt={activeMovie.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-70"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
              <div className="relative z-10">
                <h2 className="text-2xl font-extrabold text-white">{activeMovie.title}</h2>
                <p className="text-sm text-slate-200 mt-0.5">
                  {activeMovie.year ?? "—"} {activeMovie.runtime ? `• ${activeMovie.runtime} dk` : ""} {activeMovie.director ? `• ${activeMovie.director}` : ""}
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {modalLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Detaylar yükleniyor...
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300">
                  IMDb {(activeMovie.imdbRating ?? activeMovie.tmdbRating).toFixed(1)} / 10
                </span>
                {activeMovie.rtScore !== null && (
                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300">
                    Rotten Tomatoes %{activeMovie.rtScore}
                  </span>
                )}
                {activeMovie.genres.map((g) => (
                  <span key={g} className="px-2.5 py-1 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {g}
                  </span>
                ))}
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{activeMovie.overview}</p>

              {modalDetail?.cast && modalDetail.cast.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <strong className="text-slate-700 dark:text-slate-200">Oyuncular:</strong> {modalDetail.cast.join(", ")}
                </p>
              )}

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-bg border border-slate-200 dark:border-borderSubtle space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Senin Puanın & Yorumun</span>
                  <span className="text-sm font-extrabold text-amber-500">{draftScore.toFixed(1)} / 10</span>
                </div>
                <div className="flex items-center justify-between">
                  <StarRating score10={draftScore} size={22} />
                  <span className="text-[11px] text-slate-500">0.5 adımlı yıldız</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.5}
                  value={draftScore}
                  onChange={(e) => setDraftScore(Number(e.target.value))}
                  className="w-full cursor-pointer"
                />
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <label htmlFor="review-box" className="font-medium">İncelemen / Yorumun</label>
                    <span className="text-[11px] text-slate-500">{draftNote.length} karakter</span>
                  </div>
                  <textarea
                    id="review-box"
                    rows={5}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Film sende nasıl bir iz bıraktı? Hikâye, oyunculuklar, atmosfer, tempo veya seni en çok etkileyen sahneler hakkında dilediğin kadar kapsamlı yazabilirsin..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-surface border border-slate-200 dark:border-borderSubtle text-xs sm:text-sm focus:outline-none focus:border-amber-400 resize-y leading-relaxed"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => saveReview(activeMovie)}
                    className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold"
                  >
                    Puanı & Yorumu Kaydet
                  </button>
                  {state.reviews[activeMovie.id] && (
                    <button
                      type="button"
                      onClick={() => deleteReview(activeMovie.id, activeMovie.title)}
                      className="py-2 px-3 rounded-xl border border-slate-300 dark:border-borderSubtle text-xs text-rose-500"
                    >
                      Sil
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <a
                  href={activeMovie.trailerUrl || `https://www.youtube.com/results?search_query=${encodeURIComponent(activeMovie.title + " trailer")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold"
                >
                  <Youtube className="w-4 h-4" />
                  YouTube Fragmanı
                </a>
                <a
                  href={activeMovie.eksiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#81c14b] hover:bg-[#71ad3e] text-slate-950 text-sm font-semibold"
                >
                  <MessageSquareQuote className="w-4 h-4" />
                  Ekşi Sözlük
                </a>
                <button
                  type="button"
                  onClick={() => {
                    markWatched(activeMovie);
                    closeModal();
                  }}
                  className="sm:col-span-2 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-sm font-semibold"
                >
                  <Check className="w-4 h-4" />
                  İzledim İşaretle
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white shadow-2xl">
          <span>{toast.msg}</span>
          {toast.action && toast.actionLabel && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.action!;
                setToast(null);
                fn();
              }}
              className="text-emerald-400 font-semibold text-xs uppercase"
            >
              {toast.actionLabel}
            </button>
          )}
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo!();
                setToast(null);
              }}
              className="text-amber-400 font-semibold text-xs uppercase"
            >
              Geri Al
            </button>
          )}
        </div>
      )}
    </>
  );
}
