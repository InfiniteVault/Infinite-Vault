
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Status = "À faire" | "En cours" | "Terminé" | "Abandonné";

type Game = {
  id: string;
  title: string;
  cover_url: string | null;
  private_rating: number | null;
  status: Status | null;
  private_note: string | null;
  achievement_progress: string | null;
};

const statuses: Status[] = [
  "À faire",
  "En cours",
  "Terminé",
  "Abandonné",
];

const statusLabels: Record<Status, string> = {
  "À faire": "Planned",
  "En cours": "Playing",
  "Terminé": "Completed",
  "Abandonné": "Dropped",
};

const achievementLabels: Record<string, string> = {
  NA: "NA",
  "0-25": "0–25%",
  "25-50": "25–50%",
  "50-75": "50–75%",
  "75-100": "75–100%",
  "100": "🏆 100%",
  "100%": "🏆 100%",
};

const selectStyle =
  "relative z-10 w-full bg-[#090810] border border-purple-800 rounded-lg p-3 text-white cursor-pointer pointer-events-auto";

function getAchievementLabel(progress: string | null): string {
  if (!progress) return "Not set";

  return achievementLabels[progress] ?? progress;
}

export default function Library() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tous");
  const [sort, setSort] = useState("title");
  const [removingGameId, setRemovingGameId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError("");

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      if (!auth.user) {
        setGames([]);
        return;
      }

      const { data: entries, error: entriesError } = await supabase
        .from("user_games")
        .select(
          "id, game_id, private_rating, status, private_note, achievement_progress"
        )
        .eq("user_id", auth.user.id);

      if (entriesError) throw entriesError;

      if (!entries || entries.length === 0) {
        setGames([]);
        return;
      }

      const ids = entries.map((entry) => entry.game_id);

      const { data: gameData, error: gamesError } = await supabase
        .from("games")
        .select("id, title, cover_url")
        .in("id", ids);

      if (gamesError) throw gamesError;

      const entriesByGameId = new Map(
        entries.map((entry) => [entry.game_id, entry])
      );

      const result: Game[] = (gameData ?? []).flatMap((game) => {
        const entry = entriesByGameId.get(game.id);

        if (!entry) return [];

        return [
          {
            id: game.id,
            title: game.title,
            cover_url: game.cover_url,
            private_rating: entry.private_rating,
            status: (entry.status ?? null) as Status | null,
            private_note: entry.private_note,
            achievement_progress: entry.achievement_progress,
          },
        ];
      });

      setGames(result);
    } catch (error) {
      console.error("Library loading error:", error);
      setError(
        error instanceof Error
          ? error.message
          : "Unable to load your library."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function removeGame(game: Game) {
    const confirmed = window.confirm(
      `Are you sure you want to remove "${game.title}" from your library?`
    );

    if (!confirmed) return;

    setRemovingGameId(game.id);
    setError("");

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      if (!auth.user) {
        throw new Error("You must be logged in to remove a game.");
      }

      const { error: deleteError } = await supabase
        .from("user_games")
        .delete()
        .eq("user_id", auth.user.id)
        .eq("game_id", game.id);

      if (deleteError) throw deleteError;

      setGames((currentGames) =>
        currentGames.filter((item) => item.id !== game.id)
      );
    } catch (error) {
      console.error("Remove game error:", error);
      setError(
        error instanceof Error
          ? error.message
          : "Unable to remove this game from your library."
      );
    } finally {
      setRemovingGameId(null);
    }
  }

  const visible = useMemo(() => {
    let result = [...games];

    if (query.trim()) {
      result = result.filter((game) =>
        game.title.toLowerCase().includes(query.trim().toLowerCase())
      );
    }

    if (statusFilter !== "Tous") {
      result = result.filter((game) => game.status === statusFilter);
    }

    if (sort === "title") {
      result.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sort === "rating") {
      result.sort(
        (a, b) => (b.private_rating ?? 0) - (a.private_rating ?? 0)
      );
    } else if (sort === "status") {
      result.sort((a, b) =>
        (a.status ?? "").localeCompare(b.status ?? "")
      );
    }

    return result;
  }, [games, query, statusFilter, sort]);

  const completed = games.filter(
    (game) => game.status === "Terminé"
  ).length;

  const playing = games.filter(
    (game) => game.status === "En cours"
  ).length;

  const rated = games.filter(
    (game) => game.private_rating !== null
  ).length;

  return (
    <main className="min-h-screen bg-[#090810] text-white px-5 py-10">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-3">
            My Library
          </h1>
          <p className="text-gray-400">
            Your personal space to organize and rate your games.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <Stat label="Total Games" value={games.length} />
          <Stat label="Completed" value={completed} />
          <Stat label="Currently Playing" value={playing} />
          <Stat label="Rated Games" value={rated} />
        </div>

        <div className="bg-[#171322] border border-purple-900 rounded-2xl p-5 mb-8">
          <div className="grid md:grid-cols-3 gap-4">
            <input
              type="search"
              placeholder="Search a game..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="bg-[#090810] border border-purple-800 rounded-lg p-3 w-full"
            />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={selectStyle}
            >
              <option value="Tous">All statuses</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className={selectStyle}
            >
              <option value="title">Sort by title</option>
              <option value="rating">Highest rated</option>
              <option value="status">Sort by status</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="bg-red-950/40 border border-red-800 rounded-xl p-4 mb-6 text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-gray-400">Loading your library...</p>
        ) : games.length === 0 ? (
          <div className="text-center bg-[#171322] border border-purple-900 rounded-2xl p-10">
            <h2 className="text-2xl font-bold mb-3">
              Your library is empty
            </h2>
            <p className="text-gray-400">
              Add games from their pages to find them here.
            </p>
          </div>
        ) : visible.length === 0 ? (
          <p className="text-gray-400">
            No games match your filters.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {visible.map((game) => (
              <div
                key={game.id}
                className="group min-w-0 overflow-hidden rounded-xl border border-white/[0.07] bg-[#120e1c] transition duration-300 hover:-translate-y-1 hover:border-purple-400/60 hover:shadow-[0_0_25px_rgba(168,85,247,0.2)]"
                title={game.title}
              >
                <Link
                  to={`/game/${game.id}`}
                  state={{ from: "/library" }}
                  className="block"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#211333]">
                    {game.cover_url ? (
                      <img
                        src={game.cover_url}
                        alt={game.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-3 text-center text-xs text-gray-500">
                        Cover unavailable
                      </div>
                    )}
                  </div>

                  <div className="p-3">
                    <h3 className="truncate text-sm font-bold text-gray-100 transition group-hover:text-violet-300">
                      {game.title}
                    </h3>

                    <div className="mt-3 space-y-2 border-t border-white/[0.06] pt-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-500">My rating</span>
                        <span className="font-bold text-amber-200">
                          {game.private_rating !== null
                            ? `★ ${game.private_rating}/10`
                            : "—"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-500">
                          My Achievement Progress
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-semibold text-violet-300">
                          {getAchievementLabel(game.achievement_progress)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-500">Status</span>
                        <span
                          className={`truncate font-semibold ${
                            game.status === "Terminé"
                              ? "text-green-400"
                              : "text-gray-300"
                          }`}
                        >
                          {game.status
                            ? statusLabels[game.status]
                            : "Not set"}
                        </span>
                      </div>
                    </div>

                    {game.private_note && (
                      <div className="mt-3 border-t border-white/[0.06] pt-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-violet-400">
                          My Private Comment
                        </p>
                        <p className="mt-1 line-clamp-3 break-words text-xs leading-5 text-gray-400">
                          {game.private_note}
                        </p>
                      </div>
                    )}

                    <div className="mt-3 border-t border-white/[0.06] pt-3 text-xs font-semibold text-violet-400 transition group-hover:text-violet-300">
                      View game →
                    </div>
                  </div>
                </Link>

                <div className="px-3 pb-3">
                  <button
                    type="button"
                    onClick={() => removeGame(game)}
                    disabled={removingGameId === game.id}
                    className="w-full rounded-lg border border-red-900/70 bg-red-950/40 px-3 py-2.5 text-xs font-semibold text-red-300 transition hover:border-red-500 hover:bg-red-900/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {removingGameId === game.id
                      ? "Removing..."
                      : "✕ Remove from Library"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="bg-[#171322] border border-purple-900 rounded-xl p-5">
      <p className="text-gray-400 text-sm">{label}</p>
      <p className="text-3xl font-bold text-purple-300 mt-2">
        {value}
      </p>
    </div>
  );
}
