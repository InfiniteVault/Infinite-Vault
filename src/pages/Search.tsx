
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  searchGames,
  coverUrl,
  getSearchFilterOptions,
} from "../lib/igdb";
import type {
  IgdbGame,
  IgdbFilterOption,
} from "../lib/igdb";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/useSession";

export default function Search() {
  const [params] = useSearchParams();
  const urlQuery = params.get("q") ?? "";

  const [query, setQuery] = useState(urlQuery);
  const [results, setResults] = useState<IgdbGame[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [added, setAdded] = useState<Record<number, string>>({});

  const [platforms, setPlatforms] = useState<IgdbFilterOption[]>([]);
  const [genres, setGenres] = useState<IgdbFilterOption[]>([]);
  const [filtersLoading, setFiltersLoading] = useState(true);
  const [filterError, setFilterError] = useState<string | null>(null);

  const [filterPanelOpen, setFilterPanelOpen] = useState(false);

  const [draftPlatforms, setDraftPlatforms] = useState<number[]>([]);
  const [draftGenres, setDraftGenres] = useState<number[]>([]);

  const [activePlatforms, setActivePlatforms] = useState<number[]>([]);
  const [activeGenres, setActiveGenres] = useState<number[]>([]);

  const { session } = useSession();
  const searchRequest = useRef(0);

  const hasActiveFilters =
    activePlatforms.length > 0 || activeGenres.length > 0;

  async function runSearch(
    q: string,
    selectedPlatforms = activePlatforms,
    selectedGenres = activeGenres
  ) {
    const currentRequest = ++searchRequest.current;
    const trimmedQuery = q.trim();

    const hasFilters =
      selectedPlatforms.length > 0 || selectedGenres.length > 0;

    if (!trimmedQuery && !hasFilters) {
      setResults([]);
      setError(null);
      setLoading(false);
      setSearched(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const games = await searchGames(
        trimmedQuery,
        0,
        60,
        false,
        {
          platformIds: selectedPlatforms,
          genreIds: selectedGenres,
        }
      );

      if (currentRequest !== searchRequest.current) return;

      setResults(games);
    } catch (err) {
      if (currentRequest !== searchRequest.current) return;

      setError(
        err instanceof Error
          ? err.message
          : String(err)
      );

      setResults([]);
    } finally {
      if (currentRequest === searchRequest.current) {
        setLoading(false);
        setSearched(true);
      }
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadFilters() {
      setFiltersLoading(true);
      setFilterError(null);

      try {
        const options = await getSearchFilterOptions();

        if (cancelled) return;

        setPlatforms(options.platforms);
        setGenres(options.genres);
      } catch (err) {
        if (cancelled) return;

        setFilterError(
          err instanceof Error
            ? err.message
            : "Impossible de charger les filtres."
        );
      } finally {
        if (!cancelled) {
          setFiltersLoading(false);
        }
      }
    }

    loadFilters();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    const hasFilters =
      activePlatforms.length > 0 || activeGenres.length > 0;

    if (!query.trim() && !hasFilters) {
      searchRequest.current++;
      setResults([]);
      setError(null);
      setLoading(false);
      setSearched(false);
      return;
    }

    const timeout = window.setTimeout(() => {
      runSearch(query, activePlatforms, activeGenres);
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [query, activePlatforms, activeGenres]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (query.trim() || hasActiveFilters) {
      await runSearch(query, activePlatforms, activeGenres);
    }
  }

  function togglePlatform(id: number) {
    setDraftPlatforms((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  function toggleGenre(id: number) {
    setDraftGenres((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  function openFilters() {
    setDraftPlatforms(activePlatforms);
    setDraftGenres(activeGenres);
    setFilterPanelOpen(true);
  }

  function confirmFilters() {
    setActivePlatforms(draftPlatforms);
    setActiveGenres(draftGenres);
    setFilterPanelOpen(false);
  }

  function clearFilters() {
    setDraftPlatforms([]);
    setDraftGenres([]);
    setActivePlatforms([]);
    setActiveGenres([]);
    setFilterPanelOpen(false);
  }

  function removePlatform(id: number) {
    setActivePlatforms((current) =>
      current.filter((item) => item !== id)
    );

    setDraftPlatforms((current) =>
      current.filter((item) => item !== id)
    );
  }

  function removeGenre(id: number) {
    setActiveGenres((current) =>
      current.filter((item) => item !== id)
    );

    setDraftGenres((current) =>
      current.filter((item) => item !== id)
    );
  }

  async function addGame(g: IgdbGame) {
    setAdded((a) => ({ ...a, [g.id]: "…" }));

    const { data: existing, error: checkError } = await supabase
      .from("games")
      .select("id")
      .eq("title", g.name)
      .limit(1);

    if (checkError) {
      setAdded((a) => ({
        ...a,
        [g.id]: "Erreur : " + checkError.message,
      }));
      return;
    }

    if (existing && existing.length > 0) {
      setAdded((a) => ({
        ...a,
        [g.id]: "Déjà dans ta bibliothèque",
      }));
      return;
    }

    const release = g.first_release_date
      ? new Date(g.first_release_date * 1000)
          .toISOString()
          .slice(0, 10)
      : null;

    const { error } = await supabase.from("games").insert({
      title: g.name,
      cover_url: coverUrl(g.cover?.image_id),
      release_date: release,
      genre:
        g.genres && g.genres.length > 0
          ? g.genres[0].name
          : null,
      platforms: (g.platforms ?? []).map((p) => p.name),
      synopsis: g.summary ?? null,
    });

    setAdded((a) => ({
      ...a,
      [g.id]: error
        ? "Erreur : " + error.message
        : "Ajouté ✓",
    }));
  }

  const activeFilterCount =
    activePlatforms.length + activeGenres.length;

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#090810] px-3 pb-20 pt-6 text-white sm:px-6 sm:pt-10">
      <div className="mx-auto w-full max-w-[1500px]">

        {/* HEADER */}
        <header className="mb-8">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.28em] text-violet-400 sm:text-xs">
            INFINITE VAULT
          </p>

          <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
            Game Search
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-6 text-gray-400 sm:text-base">
            Discover your next adventure. Search thousands of games
            and explore them by platform or genre.
          </p>
        </header>

        {/* SEARCH AREA */}
        <section className="mb-8 rounded-2xl border border-violet-400/15 bg-gradient-to-br from-[#171122] to-[#100d19] p-4 shadow-xl shadow-black/20 sm:p-6">

          <form onSubmit={onSubmit}>
            {/* INPUT */}
            <label
              htmlFor="game-search"
              className="mb-3 block text-xs font-bold uppercase tracking-[0.16em] text-violet-300"
            >
              Search for a game
            </label>

            <div className="flex min-h-[58px] w-full min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-[#090810] px-4 transition focus-within:border-violet-400/60 focus-within:ring-2 focus-within:ring-violet-500/10">
              <svg
                className="h-5 w-5 shrink-0 text-violet-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>

              <input
                id="game-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search a game..."
                autoComplete="off"
                spellCheck={false}
                className="block h-14 w-full min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-white outline-none placeholder:text-gray-500 focus:border-0 focus:outline-none focus:ring-0"
                style={{
                  boxSizing: "border-box",
                  WebkitAppearance: "none",
                }}
              />

              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-white/10 hover:text-white"
                >
                  ✕
                </button>
              )}
            </div>

            {/* ACTION BUTTONS */}
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={openFilters}
                aria-expanded={filterPanelOpen}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-bold transition ${
                  filterPanelOpen || hasActiveFilters
                    ? "border-violet-400/40 bg-violet-500/15 text-violet-200"
                    : "border-white/10 bg-white/[0.03] text-gray-300 hover:border-violet-400/30 hover:bg-violet-500/10 hover:text-white"
                }`}
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 7h16M7 12h10m-7 5h4" />
                  <circle cx="8" cy="7" r="1.5" />
                  <circle cx="15" cy="12" r="1.5" />
                  <circle cx="12" cy="17" r="1.5" />
                </svg>

                Filters
                {activeFilterCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-violet-400 px-1 text-[10px] font-black text-[#100d19]">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <button
                type="submit"
                disabled={loading || (!query.trim() && !hasActiveFilters)}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-violet-400/30 bg-violet-600/25 px-3 py-3 text-sm font-bold text-violet-100 transition hover:bg-violet-600/40 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-violet-200/30 border-t-violet-200" />
                    Searching...
                  </>
                ) : (
                  <>
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-4-4" />
                    </svg>
                    Search
                  </>
                )}
              </button>
            </div>
          </form>

          {/* ACTIVE FILTERS */}
          {hasActiveFilters && (
            <div className="mt-5 border-t border-white/[0.07] pt-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Active filters
                </p>

                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-semibold text-gray-500 transition hover:text-white"
                >
                  Clear all
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {activePlatforms.map((id) => {
                  const platform = platforms.find((item) => item.id === id);
                  if (!platform) return null;

                  return (
                    <button
                      key={`platform-${id}`}
                      type="button"
                      onClick={() => removePlatform(id)}
                      className="inline-flex min-h-9 items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20"
                    >
                      {platform.name}
                      <span>×</span>
                    </button>
                  );
                })}

                {activeGenres.map((id) => {
                  const genre = genres.find((item) => item.id === id);
                  if (!genre) return null;

                  return (
                    <button
                      key={`genre-${id}`}
                      type="button"
                      onClick={() => removeGenre(id)}
                      className="inline-flex min-h-9 items-center gap-2 rounded-full border border-fuchsia-400/20 bg-fuchsia-500/10 px-3 py-2 text-xs font-semibold text-fuchsia-200 transition hover:bg-fuchsia-500/20"
                    >
                      {genre.name}
                      <span>×</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* FILTER PANEL */}
        {filterPanelOpen && (
          <section className="mb-8 rounded-2xl border border-violet-400/20 bg-[#100d19] p-4 shadow-xl shadow-black/30 sm:p-6">
            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-400">
                  CUSTOM SEARCH
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">
                  Search filters
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setFilterPanelOpen(false)}
                aria-label="Close filters"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 text-gray-400 transition hover:bg-white/5 hover:text-white"
              >
                ✕
              </button>
            </div>

            {filtersLoading ? (
              <div className="py-8 text-center text-sm text-gray-400">
                Loading platforms and genres...
              </div>
            ) : filterError ? (
              <div className="rounded-xl border border-red-400/20 bg-red-500/5 p-4 text-sm text-red-300">
                Unable to load filters: {filterError}
              </div>
            ) : (
              <div className="grid gap-7 md:grid-cols-2">
                {/* PLATFORMS */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-violet-300">
                      Platforms
                    </h3>
                    <span className="text-xs text-gray-500">
                      {draftPlatforms.length} selected
                    </span>
                  </div>

                  <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-white/[0.07] bg-black/20 p-3">
                    {platforms.length > 0 ? (
                      platforms.map((platform) => (
                        <label
                          key={platform.id}
                          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm text-gray-300 transition hover:bg-white/[0.05] hover:text-white"
                        >
                          <input
                            type="checkbox"
                            checked={draftPlatforms.includes(platform.id)}
                            onChange={() => togglePlatform(platform.id)}
                            className="h-4 w-4 shrink-0 accent-violet-500"
                          />
                          <span className="min-w-0 flex-1">
                            {platform.name}
                          </span>
                        </label>
                      ))
                    ) : (
                      <p className="py-4 text-center text-xs text-gray-500">
                        No platforms available.
                      </p>
                    )}
                  </div>
                </div>

                {/* GENRES */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-violet-300">
                      Genres
                    </h3>
                    <span className="text-xs text-gray-500">
                      {draftGenres.length} selected
                    </span>
                  </div>

                  <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-white/[0.07] bg-black/20 p-3">
                    {genres.length > 0 ? (
                      genres.map((genre) => (
                        <label
                          key={genre.id}
                          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm text-gray-300 transition hover:bg-white/[0.05] hover:text-white"
                        >
                          <input
                            type="checkbox"
                            checked={draftGenres.includes(genre.id)}
                            onChange={() => toggleGenre(genre.id)}
                            className="h-4 w-4 shrink-0 accent-violet-500"
                          />
                          <span className="min-w-0 flex-1">
                            {genre.name}
                          </span>
                        </label>
                      ))
                    ) : (
                      <p className="py-4 text-center text-xs text-gray-500">
                        No genres available.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  setDraftPlatforms([]);
                  setDraftGenres([]);
                }}
                className="min-h-11 rounded-xl px-4 text-sm font-semibold text-gray-400 transition hover:bg-white/5 hover:text-white"
              >
                Reset selection
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFilterPanelOpen(false)}
                  className="min-h-11 rounded-xl border border-white/10 px-4 text-sm font-semibold text-gray-300 transition hover:bg-white/5"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={confirmFilters}
                  disabled={filtersLoading || !!filterError}
                  className="min-h-11 rounded-xl border border-violet-400/30 bg-violet-600/20 px-5 text-sm font-bold text-violet-200 transition hover:bg-violet-600/35 disabled:opacity-50"
                >
                  Apply filters
                </button>
              </div>
            </div>
          </section>
        )}

        {/* RESULTS HEADER */}
        {(searched || loading || results.length > 0) && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-400">
                YOUR DISCOVERIES
              </p>
              <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
                Search results
              </h2>
            </div>

            {!loading && results.length > 0 && (
              <span className="rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-200">
                {results.length} games found
              </span>
            )}
          </div>
        )}

        {/* LOADING */}
        {loading && (
          <div className="rounded-2xl border border-white/[0.07] bg-[#100d19] px-5 py-16 text-center">
            <div className="mx-auto mb-5 h-10 w-10 animate-spin rounded-full border-2 border-violet-400/20 border-t-violet-400" />
            <p className="text-sm font-semibold text-gray-300">
              Searching games...
            </p>
            <p className="mt-2 text-xs text-gray-500">
              Finding the right games for you.
            </p>
          </div>
        )}

        {/* ERROR */}
        {error && !loading && (
          <div className="rounded-2xl border border-red-400/20 bg-red-500/5 p-6 text-center">
            <p className="font-bold text-red-300">
              Search failed.
            </p>
            <p className="mt-2 break-words text-sm text-gray-400">
              {error}
            </p>
          </div>
        )}

        {/* EMPTY RESULTS */}
        {!loading && !error && searched && results.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-[#100d19] px-5 py-16 text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-500/10 text-2xl text-violet-300">
              ⌕
            </div>
            <h3 className="text-lg font-bold text-white">
              No games found
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              Try another title or change your filters.
            </p>
          </div>
        )}

        {/* INITIAL STATE */}
        {!searched && !loading && !query.trim() && !hasActiveFilters && (
          <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#171122] to-[#100d19] px-5 py-16 text-center">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-500/10 text-3xl text-violet-300">
              ✧
            </div>
            <h3 className="text-lg font-bold text-white">
              Find your next game
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
              Search for a title or explore games using the platform
              and genre filters.
            </p>
          </div>
        )}

        {/* GAME RESULTS */}
        {!loading && results.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {results.map((g) => {
              const img = coverUrl(g.cover?.image_id);

              const year = g.first_release_date
                ? new Date(g.first_release_date * 1000).getFullYear()
                : null;

              return (
                <article
                  key={g.id}
                  className="group min-w-0 overflow-hidden rounded-xl border border-white/[0.07] bg-[#120e1c] transition duration-300 hover:-translate-y-1 hover:border-violet-400/30 hover:shadow-xl hover:shadow-violet-950/20"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#211333]">
                    {img ? (
                      <img
                        src={img}
                        alt={g.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-3 text-center text-xs text-gray-500">
                        No cover available
                      </div>
                    )}

                    {g.total_rating != null && (
                      <div className="absolute right-2 top-2 rounded-lg border border-white/10 bg-black/75 px-2 py-1 text-xs font-bold text-amber-200 backdrop-blur-md">
                        ★ {(g.total_rating / 10).toFixed(1)}
                      </div>
                    )}
                  </div>

                  <div className="p-3 sm:p-4">
                    <h3 className="line-clamp-2 min-h-10 text-sm font-bold leading-5 text-white transition group-hover:text-violet-300 sm:text-base">
                      {g.name}
                    </h3>

                    <p className="mt-2 text-xs text-gray-500">
                      {year ?? "Release date unknown"}
                    </p>

                    <p className="mt-2 line-clamp-2 min-h-8 text-[11px] leading-4 text-gray-500">
                      {g.genres && g.genres.length > 0
                        ? g.genres.map((x) => x.name).join(" • ")
                        : "Unknown genre"}
                    </p>

                    <div className="mt-3 border-t border-white/[0.06] pt-3">
                      {session ? (
                        added[g.id] ? (
                          <p
                            className={`min-h-10 break-words text-xs font-semibold ${
                              added[g.id] === "Ajouté ✓"
                                ? "text-emerald-400"
                                : added[g.id] === "…"
                                  ? "text-violet-300"
                                  : "text-amber-300"
                            }`}
                          >
                            {added[g.id]}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addGame(g)}
                            className="flex min-h-10 w-full items-center justify-center gap-1 rounded-lg border border-violet-400/20 bg-violet-500/10 px-2 py-2 text-center text-[11px] font-bold text-violet-200 transition hover:bg-violet-500/20 sm:text-xs"
                          >
                            <span>+</span>
                            Add to library
                          </button>
                        )
                      ) : (
                        <p className="min-h-10 flex items-center text-[11px] leading-4 text-gray-500">
                          Sign in to add this game.
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
