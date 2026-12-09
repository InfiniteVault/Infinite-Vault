
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  searchGames,
  coverUrl,
  getRecommendations,
  getSearchFilterOptions,
  type IgdbGame,
  type IgdbFilterOption,
} from "../lib/igdb";
import { supabase } from "../lib/supabase";

const PAGE_SIZE = 60;
const PARTICLES = Array.from({ length: 65 }, (_, index) => index);

type TabId = "library" | "game-of-week" | "recommendations";

const TAB_OPTIONS: {
  id: TabId;
  title: string;
  subtitle: string;
  number: string;
}[] = [
  {
    id: "library",
    title: "Game Library",
    subtitle: "EXPLORE THE COLLECTION",
    number: "01",
  },
  {
    id: "game-of-week",
    title: "Game of the Week",
    subtitle: "WEEKLY SPOTLIGHT",
    number: "02",
  },
  {
    id: "recommendations",
    title: "Games For You",
    subtitle: "PERSONALIZED DISCOVERY",
    number: "03",
  },
];

function getWeeklyGames(games: IgdbGame[]) {
  if (games.length === 0) return [];

  const date = new Date();
  const day = date.getUTCDay();

  date.setUTCDate(date.getUTCDate() - ((day + 6) % 7));
  date.setUTCHours(0, 0, 0, 0);

  const weekNumber = Math.floor(date.getTime() / 604800000);
  const startIndex = weekNumber % games.length;

  return Array.from(
    { length: Math.min(3, games.length) },
    (_, index) => games[(startIndex + index) % games.length]
  );
}

function sortFilterOptions(options: IgdbFilterOption[]) {
  return [...options].sort((a, b) => {
    const difference = (b.count ?? 0) - (a.count ?? 0);

    if (difference !== 0) return difference;

    return a.name.localeCompare(b.name);
  });
}

export default function Home() {
  const location = useLocation();

  const [activeIndex, setActiveIndex] = useState(() => {
    const savedTab = (
      location.state as { activeTab?: number } | null
    )?.activeTab;

    return typeof savedTab === "number" &&
      savedTab >= 0 &&
      savedTab < TAB_OPTIONS.length
      ? savedTab
      : 0;
  });

  const [games, setGames] = useState<IgdbGame[]>([]);
  const [recommendations, setRecommendations] = useState<IgdbGame[]>([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(true);

  const [gameOfWeekGames, setGameOfWeekGames] = useState<IgdbGame[]>([]);
  const [gameOfWeekLoading, setGameOfWeekLoading] = useState(true);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  // SEARCH FILTERS
  const [filterOptions, setFilterOptions] = useState<{
    platforms: IgdbFilterOption[];
    genres: IgdbFilterOption[];
  }>({
    platforms: [],
    genres: [],
  });

  const [filtersLoading, setFiltersLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [draftPlatformIds, setDraftPlatformIds] = useState<number[]>([]);
  const [draftGenreIds, setDraftGenreIds] = useState<number[]>([]);

  const [activePlatformIds, setActivePlatformIds] = useState<number[]>([]);
  const [activeGenreIds, setActiveGenreIds] = useState<number[]>([]);

  const panelTrackRef = useRef<HTMLDivElement>(null);
  const [activePanelHeight, setActivePanelHeight] = useState(0);

  // LOAD REAL IGDB FILTER OPTIONS
  useEffect(() => {
    let active = true;

    async function loadFilterOptions() {
      setFiltersLoading(true);

      try {
        const options = await getSearchFilterOptions();

        if (active) {
          setFilterOptions({
            platforms: sortFilterOptions(options.platforms ?? []),
            genres: sortFilterOptions(options.genres ?? []),
          });
        }
      } catch (error) {
        console.error("Search filter options error:", error);
      } finally {
        if (active) setFiltersLoading(false);
      }
    }

    loadFilterOptions();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const track = panelTrackRef.current;
    if (!track) return;

    const activePanel = track.children[activeIndex] as HTMLElement | undefined;
    if (!activePanel) return;

    const updateHeight = () => {
      setActivePanelHeight(activePanel.scrollHeight);
    };

    updateHeight();

    const observer = new ResizeObserver(updateHeight);
    observer.observe(activePanel);

    return () => observer.disconnect();
  }, [
    activeIndex,
    loading,
    games.length,
    gameOfWeekLoading,
    gameOfWeekGames.length,
    recommendationsLoading,
    recommendations.length,
    query,
    filtersOpen,
  ]);

  // GAME OF THE WEEK
  useEffect(() => {
    let active = true;

    async function loadGameOfWeek() {
      setGameOfWeekLoading(true);

      try {
        const featuredGames = await searchGames("", 0, PAGE_SIZE, true);

        if (active) {
          setGameOfWeekGames(getWeeklyGames(featuredGames));
        }
      } catch (error) {
        console.error("Game of the Week error:", error);
        if (active) setGameOfWeekGames([]);
      } finally {
        if (active) setGameOfWeekLoading(false);
      }
    }

    loadGameOfWeek();

    return () => {
      active = false;
    };
  }, []);

  // RECOMMENDATIONS
  useEffect(() => {
    let active = true;

    async function loadRecommendations() {
      setRecommendationsLoading(true);

      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        const user = authData.user;

        if (!user) {
          if (active) setRecommendations([]);
          return;
        }

        const { data: libraryRows, error: libraryError } = await supabase
          .from("user_games")
          .select("game_id")
          .eq("user_id", user.id);

        if (libraryError) throw libraryError;

        const gameIds = [
          ...new Set(
            (libraryRows ?? [])
              .map((item) => item.game_id)
              .filter(Boolean)
          ),
        ];

        if (gameIds.length === 0) {
          if (active) setRecommendations([]);
          return;
        }

        const { data: libraryGames, error: gamesError } = await supabase
          .from("games")
          .select("title")
          .in("id", gameIds);

        if (gamesError) throw gamesError;

        const titles = [
          ...new Set(
            (libraryGames ?? [])
              .map((game) => game.title)
              .filter((title): title is string => Boolean(title))
          ),
        ];

        if (titles.length === 0) {
          if (active) setRecommendations([]);
          return;
        }

        const results = await getRecommendations(titles);

        if (active) setRecommendations(results);
      } catch (error) {
        console.error("Recommendations error:", error);
        if (active) setRecommendations([]);
      } finally {
        if (active) setRecommendationsLoading(false);
      }
    }

    loadRecommendations();

    return () => {
      active = false;
    };
  }, []);

  // GAME LIBRARY + ACTIVE FILTERS
  useEffect(() => {
    let active = true;

    async function loadGames() {
      setLoading(true);
      setOffset(0);
      setHasMore(true);

      try {
        const isFeatured =
          query.trim().length === 0 &&
          activePlatformIds.length === 0 &&
          activeGenreIds.length === 0;

        const results = await searchGames(
          query,
          0,
          PAGE_SIZE,
          isFeatured,
          {
            platformIds: activePlatformIds,
            genreIds: activeGenreIds,
          }
        );

        if (active) {
          setGames(results);
          setOffset(results.length);
          setHasMore(results.length === PAGE_SIZE);
        }
      } catch (error) {
        console.error("IGDB search error:", error);
        if (active) setGames([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadGames();

    return () => {
      active = false;
    };
  }, [query, activePlatformIds, activeGenreIds]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;

    setLoadingMore(true);

    try {
      const isFeatured =
        query.trim().length === 0 &&
        activePlatformIds.length === 0 &&
        activeGenreIds.length === 0;

      const results = await searchGames(
        query,
        offset,
        PAGE_SIZE,
        isFeatured,
        {
          platformIds: activePlatformIds,
          genreIds: activeGenreIds,
        }
      );

      setGames((previous) => {
        const existingIds = new Set(previous.map((game) => game.id));

        return [
          ...previous,
          ...results.filter((game) => !existingIds.has(game.id)),
        ];
      });

      setOffset((previous) => previous + results.length);
      setHasMore(results.length === PAGE_SIZE);
    } catch (error) {
      console.error("Loading more games error:", error);
    } finally {
      setLoadingMore(false);
    }
  }

  function goToTab(index: number) {
    if (index < 0 || index >= TAB_OPTIONS.length) return;
    setActiveIndex(index);
  }

  function togglePlatform(id: number) {
    setDraftPlatformIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  }

  function toggleGenre(id: number) {
    setDraftGenreIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  }

  function openFilters() {
    if (!filtersOpen) {
      setDraftPlatformIds(activePlatformIds);
      setDraftGenreIds(activeGenreIds);
    }

    setFiltersOpen((previous) => !previous);
  }

  function confirmFilters() {
    setActivePlatformIds(draftPlatformIds);
    setActiveGenreIds(draftGenreIds);
    setFiltersOpen(false);
  }

  function clearFilters() {
    setDraftPlatformIds([]);
    setDraftGenreIds([]);
    setActivePlatformIds([]);
    setActiveGenreIds([]);
    setFiltersOpen(false);
  }

  function removePlatform(id: number) {
    setActivePlatformIds((previous) =>
      previous.filter((item) => item !== id)
    );
    setDraftPlatformIds((previous) =>
      previous.filter((item) => item !== id)
    );
  }

  function removeGenre(id: number) {
    setActiveGenreIds((previous) =>
      previous.filter((item) => item !== id)
    );
    setDraftGenreIds((previous) =>
      previous.filter((item) => item !== id)
    );
  }

  function renderGameCard(game: IgdbGame, index: number) {
    const image = coverUrl(game.cover?.image_id);

    return (
      <Link
        key={game.id}
        to={`/game/${game.id}`}
        state={{ fromTab: activeIndex }}
        style={{
          animationDelay: `${Math.min(index, 12) * 35}ms`,
          animationDuration: `${5 + (index % 4)}s`,
        }}
        className="home-game-card group min-w-0 overflow-hidden rounded-xl border border-white/[0.07] bg-[#120e1c]"
      >
        <div className="home-game-cover relative aspect-[3/4] overflow-hidden bg-[#211333]">
          {image ? (
            <img
              src={image}
              alt={game.name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-3 text-center text-xs text-gray-500">
              Cover unavailable
            </div>
          )}

          {game.total_rating != null && (
            <div className="absolute right-2 top-2 rounded-lg border border-white/10 bg-black/75 px-2 py-1 text-xs font-bold text-violet-300 backdrop-blur-md">
              ★ {(game.total_rating / 10).toFixed(1)}
            </div>
          )}
        </div>

        <div className="p-3">
          <h3 className="truncate text-sm font-bold text-gray-100 transition group-hover:text-violet-300">
            {game.name}
          </h3>

          <p className="mt-2 truncate text-xs text-gray-500">
            {game.genres?.map((genre) => genre.name).join(" • ") ||
              "Unknown genre"}
          </p>

          <p className="mt-1 truncate text-[11px] text-gray-600">
            {game.platforms?.map((platform) => platform.name).join(" • ") ||
              "Unknown platform"}
          </p>

          <div className="mt-3 border-t border-white/[0.06] pt-3 text-xs font-semibold text-violet-400 transition group-hover:text-violet-300">
            View game →
          </div>
        </div>
      </Link>
    );
  }

  const panelClass =
    "relative overflow-hidden rounded-2xl border border-violet-400/20 bg-gradient-to-br from-[#171122] via-[#100d19] to-[#0d0b14] p-5 shadow-2xl shadow-black/20 sm:p-8 lg:p-10";

  const activeFilterCount =
    activePlatformIds.length + activeGenreIds.length;

  return (
    <main className="nv-home relative min-h-screen overflow-hidden bg-[#090810] px-3 pb-20 pt-5 text-white sm:px-6 sm:pt-8">
      <div className="nv-home-ambient nv-home-ambient-one" />
      <div className="nv-home-ambient nv-home-ambient-two" />
      <div className="nv-home-ambient nv-home-ambient-three" />
      <div className="nv-home-ambient nv-home-ambient-four" />

      <div className="nv-particles" aria-hidden="true">
        {PARTICLES.map((particle) => (
          <span
            key={particle}
            className={`nv-particle ${
              particle % 7 === 0 ? "nv-particle-large" : ""
            }`}
            style={{
              left: `${(particle * 37 + 11) % 100}%`,
              top: `${(particle * 53 + 7) % 100}%`,
              width: `${3 + (particle % 4)}px`,
              height: `${3 + (particle % 4)}px`,
              animationDelay: `-${(particle % 15) * 1.1}s`,
              animationDuration: `${8 + (particle % 9)}s`,
            }}
          />
        ))}
      </div>

      <div className="nv-light-streaks" aria-hidden="true">
        <span className="nv-light-streak streak-one" />
        <span className="nv-light-streak streak-two" />
        <span className="nv-light-streak streak-three" />
        <span className="nv-light-streak streak-four" />
      </div>

      <div className="nv-home-content relative z-10 mx-auto w-full max-w-[1600px]">
        <section>
          <div className="mb-5 flex items-end justify-between gap-4 px-1">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-violet-400">
                YOUR INFINITE VAULT
              </p>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Explore Your Vault
              </h1>
            </div>

            <span className="hidden text-xs font-semibold tracking-[0.2em] text-gray-600 sm:block">
              {TAB_OPTIONS[activeIndex].number} / 03
            </span>
          </div>

          <div className="flex items-start gap-2 sm:gap-5">
            {/* PREVIOUS */}
            <button
              type="button"
              onClick={() => goToTab(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Previous section"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#15111f] text-gray-300 transition hover:border-violet-400/50 hover:bg-violet-500/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-20 sm:h-14 sm:w-14"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>

            {/* HORIZONTAL PANELS */}
            <div
              className="min-w-0 flex-1 overflow-hidden rounded-2xl transition-[height] duration-300 ease-in-out"
              style={{
                height: activePanelHeight
                  ? `${activePanelHeight}px`
                  : "auto",
              }}
            >
              <div
                ref={panelTrackRef}
                className="flex items-start transition-transform duration-700 ease-in-out"
                style={{
                  transform: `translateX(-${activeIndex * 100}%)`,
                }}
              >
                {/* GAME LIBRARY */}
                <section className={`w-full shrink-0 ${panelClass}`}>
                  <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-violet-600/[0.10] blur-3xl" />

                  <div className="relative z-10">
                    <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
                      <div>
                        <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-violet-400">
                          EXPLORE THE COLLECTION
                        </p>
                        <h2 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                          Game Library
                        </h2>
                        <p className="mt-3 max-w-xl text-sm leading-6 text-gray-400">
                          Browse, search and discover thousands of games.
                        </p>
                      </div>

                      <span className="rounded-full border border-violet-500/25 bg-violet-500/10 px-4 py-2 text-sm font-semibold text-violet-300">
                        {games.length} games
                      </span>
                    </div>

                    {/* SEARCH BAR WITH FILTER BUTTON INSIDE */}
                    <div className="mb-5">
                      <div className="flex min-h-[58px] items-stretch overflow-hidden rounded-xl border border-white/10 bg-black/20 transition focus-within:border-violet-400/50">
                        <div className="flex min-w-0 flex-1 items-center gap-3 px-4 sm:px-5">
                          <svg
                            className="h-5 w-5 shrink-0 text-violet-400"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <circle cx="11" cy="11" r="7" />
                            <path d="m20 20-4-4" />
                          </svg>

                          <input
                            type="text"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search a game, a title, an adventure..."
                            className="h-full w-full min-w-0 border-0 bg-transparent py-4 text-sm text-white shadow-none outline-none focus:border-0 focus:shadow-none focus:outline-none sm:text-base"
                          />

                          {query && (
                            <button
                              type="button"
                              onClick={() => setQuery("")}
                              aria-label="Clear search"
                              className="shrink-0 px-1 text-sm text-gray-400 transition hover:text-white"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        <div className="my-3 w-px shrink-0 bg-white/10" />

                        <button
                          type="button"
                          onClick={openFilters}
                          aria-expanded={filtersOpen}
                          className={`flex shrink-0 items-center justify-center gap-2 px-4 text-sm font-bold transition sm:px-6 ${
                            filtersOpen || activeFilterCount > 0
                              ? "bg-violet-500/15 text-violet-200"
                              : "text-gray-300 hover:bg-violet-500/10 hover:text-white"
                          }`}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            className="h-5 w-5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M4 7h16M7 12h10m-7 5h4" />
                            <circle cx="8" cy="7" r="1.5" />
                            <circle cx="15" cy="12" r="1.5" />
                            <circle cx="12" cy="17" r="1.5" />
                          </svg>

                          <span className="hidden sm:inline">Filters</span>

                          {activeFilterCount > 0 && (
                            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-violet-400 px-1 text-[10px] font-black text-[#100d19]">
                              {activeFilterCount}
                            </span>
                          )}
                        </button>
                      </div>

                      {/* FILTER PANEL */}
                      {filtersOpen && (
                        <div className="mt-4 rounded-2xl border border-violet-400/20 bg-[#100d19] p-5 shadow-xl shadow-black/30 sm:p-6">
                          <div className="mb-5 flex items-center justify-between gap-3">
                            <div>
                              <h3 className="text-lg font-bold text-white">
                                Search filters
                              </h3>
                              <p className="mt-1 text-xs text-gray-500">
                                Choose platforms and genres for your search.
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => setFiltersOpen(false)}
                              aria-label="Close filters"
                              className="rounded-lg px-3 py-2 text-gray-400 transition hover:bg-white/5 hover:text-white"
                            >
                              ✕
                            </button>
                          </div>

                          {filtersLoading ? (
                            <div className="py-8 text-center text-sm text-gray-400">
                              Loading available filters...
                            </div>
                          ) : (
                            <div className="grid gap-6 md:grid-cols-2">
                              {/* PLATFORMS */}
                              <div>
                                <div className="mb-3 flex items-center justify-between">
                                  <h4 className="text-sm font-bold uppercase tracking-wider text-violet-300">
                                    Platforms
                                  </h4>
                                  <span className="text-xs text-gray-500">
                                    {draftPlatformIds.length} selected
                                  </span>
                                </div>

                                <div className="max-h-60 space-y-2 overflow-y-auto rounded-xl border border-white/[0.07] bg-black/20 p-3">
                                  {filterOptions.platforms.length > 0 ? (
                                    filterOptions.platforms.map((platform) => (
                                      <label
                                        key={platform.id}
                                        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm text-gray-300 transition hover:bg-white/[0.05] hover:text-white"
                                      >
                                        <span className="flex min-w-0 items-center gap-3">
                                          <input
                                            type="checkbox"
                                            checked={draftPlatformIds.includes(
                                              platform.id
                                            )}
                                            onChange={() =>
                                              togglePlatform(platform.id)
                                            }
                                            className="h-4 w-4 shrink-0 rounded border-gray-600 bg-[#171122] accent-violet-500"
                                          />
                                          <span>{platform.name}</span>
                                        </span>

                                        <span className="shrink-0 text-xs tabular-nums text-gray-500">
                                          {platform.count ?? 0}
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
                                  <h4 className="text-sm font-bold uppercase tracking-wider text-violet-300">
                                    Genres
                                  </h4>
                                  <span className="text-xs text-gray-500">
                                    {draftGenreIds.length} selected
                                  </span>
                                </div>

                                <div className="max-h-60 space-y-2 overflow-y-auto rounded-xl border border-white/[0.07] bg-black/20 p-3">
                                  {filterOptions.genres.length > 0 ? (
                                    filterOptions.genres.map((genre) => (
                                      <label
                                        key={genre.id}
                                        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm text-gray-300 transition hover:bg-white/[0.05] hover:text-white"
                                      >
                                        <span className="flex min-w-0 items-center gap-3">
                                          <input
                                            type="checkbox"
                                            checked={draftGenreIds.includes(
                                              genre.id
                                            )}
                                            onChange={() =>
                                              toggleGenre(genre.id)
                                            }
                                            className="h-4 w-4 shrink-0 rounded border-gray-600 bg-[#171122] accent-violet-500"
                                          />
                                          <span>{genre.name}</span>
                                        </span>

                                        <span className="shrink-0 text-xs tabular-nums text-gray-500">
                                          {genre.count ?? 0}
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

                          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
                            <button
                              type="button"
                              onClick={() => {
                                setDraftPlatformIds([]);
                                setDraftGenreIds([]);
                              }}
                              className="text-sm font-semibold text-gray-400 transition hover:text-white"
                            >
                              Clear selections
                            </button>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setFiltersOpen(false)}
                                className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-gray-300 transition hover:bg-white/5"
                              >
                                Cancel
                              </button>

                              <button
                                type="button"
                                onClick={confirmFilters}
                                disabled={filtersLoading}
                                className="rounded-xl border border-violet-400/30 bg-violet-600/20 px-5 py-2.5 text-sm font-bold text-violet-200 transition hover:bg-violet-600/35 disabled:opacity-50"
                              >
                                Confirm
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* ACTIVE FILTER CHIPS */}
                      {activeFilterCount > 0 && (
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          {activePlatformIds.map((id) => {
                            const platform = filterOptions.platforms.find(
                              (item) => item.id === id
                            );

                            if (!platform) return null;

                            return (
                              <span
                                key={`platform-${id}`}
                                className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-200"
                              >
                                {platform.name}
                                <button
                                  type="button"
                                  onClick={() => removePlatform(id)}
                                  aria-label={`Remove ${platform.name} filter`}
                                  className="text-violet-300 hover:text-white"
                                >
                                  ✕
                                </button>
                              </span>
                            );
                          })}

                          {activeGenreIds.map((id) => {
                            const genre = filterOptions.genres.find(
                              (item) => item.id === id
                            );

                            if (!genre) return null;

                            return (
                              <span
                                key={`genre-${id}`}
                                className="inline-flex items-center gap-2 rounded-full border border-fuchsia-400/20 bg-fuchsia-500/10 px-3 py-1.5 text-xs font-semibold text-fuchsia-200"
                              >
                                {genre.name}
                                <button
                                  type="button"
                                  onClick={() => removeGenre(id)}
                                  aria-label={`Remove ${genre.name} filter`}
                                  className="text-fuchsia-300 hover:text-white"
                                >
                                  ✕
                                </button>
                              </span>
                            );
                          })}

                          <button
                            type="button"
                            onClick={clearFilters}
                            className="px-2 py-1.5 text-xs font-semibold text-gray-500 transition hover:text-white"
                          >
                            Clear all
                          </button>
                        </div>
                      )}
                    </div>

                    {loading ? (
                      <div className="py-20 text-center text-gray-400">
                        <div className="home-loader mx-auto mb-5" />
                        Loading games...
                      </div>
                    ) : games.length === 0 ? (
                      <div className="rounded-2xl border border-white/10 bg-black/20 py-20 text-center text-gray-400">
                        No games found.
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                          {games.map((game, index) =>
                            renderGameCard(game, index)
                          )}
                        </div>

                        {hasMore && (
                          <div className="mt-12 flex justify-center">
                            <button
                              onClick={loadMore}
                              disabled={loadingMore}
                              className="rounded-xl border border-violet-500/30 bg-violet-600/15 px-8 py-3.5 text-sm font-bold text-violet-200 transition hover:bg-violet-600/25 disabled:opacity-50"
                            >
                              {loadingMore
                                ? "Loading..."
                                : "Load More Games"}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </section>

                {/* GAME OF THE WEEK */}
                <section className={`w-full shrink-0 ${panelClass}`}>
                  <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-amber-400/[0.07] blur-3xl" />

                  <div className="relative z-10">
                    <div className="mb-8 border-b border-white/[0.08] pb-6">
                      <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-amber-300">
                        WEEKLY SPOTLIGHT
                      </p>
                      <h2 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                        Game of the Week
                      </h2>
                      <p className="mt-3 max-w-xl text-sm leading-6 text-gray-400">
                        Three games selected for this week's spotlight.
                      </p>
                    </div>

                    {gameOfWeekLoading ? (
                      <div className="flex min-h-[400px] items-center justify-center">
                        <div className="text-center text-sm text-gray-400">
                          <div className="home-loader mx-auto mb-4" />
                          Choosing this week's games...
                        </div>
                      </div>
                    ) : gameOfWeekGames.length > 0 ? (
                      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                        {gameOfWeekGames.map((game, index) => {
                          const image = coverUrl(game.cover?.image_id);

                          return (
                            <Link
                              key={game.id}
                              to={`/game/${game.id}`}
                              state={{ fromTab: activeIndex }}
                              className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#100d19] transition duration-300 hover:-translate-y-1 hover:border-amber-300/30"
                            >
                              <div className="relative aspect-[3/4] overflow-hidden bg-[#211333]">
                                {image ? (
                                  <img
                                    src={image}
                                    alt={game.name}
                                    loading="lazy"
                                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-sm text-gray-500">
                                    Cover unavailable
                                  </div>
                                )}

                                <div className="absolute left-3 top-3 rounded-lg border border-amber-300/25 bg-black/75 px-3 py-1.5 text-xs font-bold text-amber-200 backdrop-blur-md">
                                  WEEKLY PICK 0{index + 1}
                                </div>

                                {game.total_rating != null && (
                                  <div className="absolute right-3 top-3 rounded-lg border border-white/10 bg-black/75 px-2.5 py-1.5 text-xs font-bold text-amber-200 backdrop-blur-md">
                                    ★ {(game.total_rating / 10).toFixed(1)}
                                  </div>
                                )}
                              </div>

                              <div className="p-5">
                                <h3 className="text-lg font-bold text-white transition group-hover:text-amber-200">
                                  {game.name}
                                </h3>

                                <p className="mt-2 text-xs text-gray-500">
                                  {game.first_release_date
                                    ? new Date(
                                        game.first_release_date * 1000
                                      ).getUTCFullYear()
                                    : "Release date unavailable"}
                                </p>

                                <p className="mt-3 line-clamp-3 text-sm leading-6 text-gray-400">
                                  {game.summary ||
                                    game.genres
                                      ?.map((genre) => genre.name)
                                      .join(" • ") ||
                                    "Discover this week's featured game."}
                                </p>

                                <div className="mt-5 border-t border-white/[0.06] pt-4 text-xs font-bold text-violet-400 transition group-hover:text-violet-300">
                                  Discover Game →
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-white/10 bg-black/20 px-6 py-16 text-center text-sm text-gray-400">
                        This week's games are currently unavailable.
                      </div>
                    )}
                  </div>
                </section>

                {/* GAMES FOR YOU */}
                <section className={`w-full shrink-0 ${panelClass}`}>
                  <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-violet-500/[0.10] blur-3xl" />

                  <div className="relative z-10">
                    <div className="mb-8 border-b border-white/[0.08] pb-6">
                      <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-violet-400">
                        PERSONALIZED DISCOVERY
                      </p>
                      <h2 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                        Games For You
                      </h2>
                      <p className="mt-3 max-w-xl text-sm leading-6 text-gray-400">
                        Five recommendations inspired by the games you enjoy.
                      </p>
                    </div>

                    {recommendationsLoading ? (
                      <div className="py-20 text-center text-sm text-gray-400">
                        <div className="home-loader mx-auto mb-4" />
                        Finding games you might like...
                      </div>
                    ) : recommendations.length > 0 ? (
                      <div className="space-y-4">
                        {recommendations.slice(0, 5).map((game, index) => {
                          const image = coverUrl(game.cover?.image_id);
                          const genres =
                            game.genres?.slice(0, 3).map((genre) => genre.name) ??
                            [];

                          const reason =
                            genres.length > 0
                              ? `This recommendation matches the ${genres.join(
                                  ", "
                                )} genre${genres.length > 1 ? "s" : ""} identified in your gaming interests.`
                              : "This game was selected using the genres and preferences identified from your library.";

                          return (
                            <Link
                              key={game.id}
                              to={`/game/${game.id}`}
                              state={{ fromTab: activeIndex }}
                              className="group flex gap-4 overflow-hidden rounded-xl border border-white/[0.08] bg-[#100d19] p-3 transition duration-300 hover:border-violet-400/30 hover:bg-[#171122] sm:gap-6 sm:p-4"
                            >
                              <div className="relative aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-lg bg-[#211333] sm:w-32">
                                {image ? (
                                  <img
                                    src={image}
                                    alt={game.name}
                                    loading="lazy"
                                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center p-2 text-center text-xs text-gray-500">
                                    Cover unavailable
                                  </div>
                                )}
                              </div>

                              <div className="flex min-w-0 flex-1 flex-col justify-center py-1">
                                <div className="mb-2 flex flex-wrap items-center gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-400">
                                    RECOMMENDATION 0{index + 1}
                                  </span>

                                  {game.total_rating != null && (
                                    <span className="text-xs font-bold text-amber-200">
                                      ★ {(game.total_rating / 10).toFixed(1)}
                                    </span>
                                  )}
                                </div>

                                <h3 className="text-base font-bold text-white transition group-hover:text-violet-300 sm:text-xl">
                                  {game.name}
                                </h3>

                                <p className="mt-2 text-xs text-gray-500">
                                  {genres.length > 0
                                    ? genres.join(" • ")
                                    : "Discover a new adventure"}
                                </p>

                                <div className="mt-3 rounded-lg border border-violet-400/10 bg-violet-500/[0.06] p-3 sm:mt-4">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-violet-400">
                                    Why we picked this game
                                  </p>
                                  <p className="mt-1 text-xs leading-5 text-gray-400 sm:text-sm">
                                    {reason}
                                  </p>
                                </div>

                                <span className="mt-3 text-xs font-semibold text-violet-400 transition group-hover:text-violet-300">
                                  Discover Game →
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/20 px-6 py-10 text-center">
                        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-500/10 text-3xl text-violet-300">
                          ✧
                        </div>

                        <p className="text-lg font-semibold text-gray-200">
                          Your recommendations are waiting.
                        </p>
                        <p className="mt-2 max-w-md text-sm leading-6 text-gray-500">
                          Add some games to your library to discover titles
                          picked for your taste.
                        </p>
                        <Link
                          to="/bibliotheque"
                          className="mt-6 inline-flex rounded-xl border border-violet-500/30 bg-violet-600/15 px-5 py-3 text-sm font-bold text-violet-200 transition hover:bg-violet-600/25"
                        >
                          Explore Your Library →
                        </Link>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </div>

            {/* NEXT */}
            <button
              type="button"
              onClick={() => goToTab(activeIndex + 1)}
              disabled={activeIndex === TAB_OPTIONS.length - 1}
              aria-label="Next section"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#15111f] text-gray-300 transition hover:border-violet-400/50 hover:bg-violet-500/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-20 sm:h-14 sm:w-14"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
