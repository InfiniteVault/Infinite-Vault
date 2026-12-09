
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Status = "À faire" | "En cours" | "Terminé" | "Abandonné";

type Game = {
  id: string;
  title: string;
  cover_url: string | null;
  private_rating: number | null;
  status: Status | null;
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

const selectStyle =
  "relative z-10 w-full bg-[#090810] border border-purple-800 rounded-lg p-3 text-white cursor-pointer pointer-events-auto";

export default function Library() {
  const navigate = useNavigate();

  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tous");
  const [sort, setSort] = useState("title");

  async function load() {
    setLoading(true);
    setError("");

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError || !auth.user) {
        setGames([]);
        return;
      }

      const { data: entries, error: entriesError } = await supabase
        .from("user_games")
        .select("id, game_id, private_rating, status")
        .eq("user_id", auth.user.id);

      if (entriesError) {
        setError(entriesError.message);
        return;
      }

      if (!entries || entries.length === 0) {
        setGames([]);
        return;
      }

      const ids = entries.map((entry) => entry.game_id);

      const { data: gameData, error: gamesError } = await supabase
        .from("games")
        .select("id, title, cover_url")
        .in("id", ids);

      if (gamesError) {
        setError(gamesError.message);
        return;
      }

      const result: Game[] = [];

      for (const game of gameData ?? []) {
        const entry = entries.find(
          (item) => item.game_id === game.id
        );

        if (!entry) continue;

        result.push({
          id: game.id,
          title: game.title,
          cover_url: game.cover_url,
          private_rating: entry.private_rating,
          status: (entry.status ?? null) as Status | null,
        });
      }

      setGames(result);
    } catch (error) {
      console.error("Library loading error:", error);
      setError("Unable to load your library.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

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
              onChange={(e) => setQuery(e.target.value)}
              className="bg-[#090810] border border-purple-800 rounded-lg p-3 w-full"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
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
              onChange={(e) => setSort(e.target.value)}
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
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {visible.map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => navigate(`/game/${game.id}`)}
                aria-label={`Open ${game.title}`}
                title={game.title}
                className="group relative block w-full overflow-hidden rounded-xl border border-purple-900/60 bg-[#171322] transition-all duration-300 hover:border-purple-400 hover:shadow-[0_0_25px_rgba(168,85,247,0.2)] hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-purple-400"
              >
                {game.cover_url ? (
                  <img
                    src={game.cover_url}
                    alt={game.title}
                    loading="lazy"
                    className="w-full aspect-[3/4] object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="w-full aspect-[3/4] flex items-center justify-center bg-[#211333] text-gray-400 text-sm">
                    No cover available
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
              </button>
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
