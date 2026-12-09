
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";

type Status = "À faire" | "En cours" | "Terminé" | "Abandonné";

type Game = {
  id: string;
  title: string;
  cover_url: string | null;
  release_date: string | null;
  libraryId: string;
  private_rating: number | null;
  private_note: string | null;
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
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tous");
  const [sort, setSort] = useState("title");
  const [gameToRemove, setGameToRemove] = useState<Game | null>(null);
  const [removing, setRemoving] = useState(false);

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
        .select("id, game_id, private_rating, private_note, status")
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
        .select("id, title, cover_url, release_date")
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
          release_date: game.release_date,
          libraryId: entry.id,
          private_rating: entry.private_rating,
          private_note: entry.private_note,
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

  async function saveGame(
    libraryId: string,
    rating: number | null,
    note: string | null,
    status: Status | null
  ) {
    const { error } = await supabase
      .from("user_games")
      .update({
        private_rating: rating,
        private_note: note,
        status,
      })
      .eq("id", libraryId);

    if (error) {
      setError(error.message);
      throw error;
    }

    await load();
  }

  async function removeGame() {
    if (!gameToRemove || removing) return;

    setRemoving(true);
    setError("");

    const { error } = await supabase
      .from("user_games")
      .delete()
      .eq("id", gameToRemove.libraryId);

    if (error) {
      setError(error.message);
      setRemoving(false);
      return;
    }

    setGames((previous) =>
      previous.filter(
        (game) => game.libraryId !== gameToRemove.libraryId
      )
    );

    setGameToRemove(null);
    setRemoving(false);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!gameToRemove) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !removing) {
        setGameToRemove(null);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [gameToRemove, removing]);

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
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visible.map((game) => (
              <LibraryGame
                key={game.libraryId}
                game={game}
                onSave={saveGame}
                onRemove={() => setGameToRemove(game)}
              />
            ))}
          </div>
        )}
      </div>

      {gameToRemove && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !removing) {
              setGameToRemove(null);
            }
          }}
        >
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />

          <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-purple-500/30 bg-[#100d18] shadow-[0_25px_100px_rgba(0,0,0,0.7)] animate-[fadeIn_.2s_ease-out]">
            <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-purple-500 to-transparent" />

            <div className="p-7 sm:p-8">
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                  <svg
                    width="28"
                    height="28"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#f87171"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="m19 6-1 14H6L5 6" />
                    <path d="M10 11v5M14 11v5" />
                  </svg>
                </div>
              </div>

              <div className="text-center">
                <p className="text-purple-300/80 text-[10px] font-semibold tracking-[0.25em] uppercase mb-3">
                  Library management
                </p>

                <h2 className="text-2xl font-bold text-white mb-3">
                  Remove this game?
                </h2>

                <p className="text-gray-400 text-sm leading-relaxed">
                  Are you sure you want to remove{" "}
                  <span className="text-purple-200 font-semibold">
                    {gameToRemove.title}
                  </span>{" "}
                  from your library?
                </p>

                <p className="text-gray-500 text-xs mt-3">
                  This won't delete the game from Infinite Vault.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 mt-8">
                <button
                  type="button"
                  disabled={removing}
                  onClick={() => setGameToRemove(null)}
                  className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-gray-300 hover:text-white px-5 py-3 transition-all duration-200 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={removing}
                  onClick={removeGame}
                  className="flex-1 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-300 hover:text-red-200 px-5 py-3 font-semibold transition-all duration-200 disabled:opacity-50"
                >
                  {removing ? "Removing..." : "Remove Game"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>
        {`
          @keyframes fadeIn {
            from {
              opacity: 0;
              transform: translateY(10px) scale(.98);
            }
            to {
              opacity: 1;
              transform: translateY(0) scale(1);
            }
          }
        `}
      </style>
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

function LibraryGame({
  game,
  onSave,
  onRemove,
}: {
  game: Game;
  onSave: (
    id: string,
    rating: number | null,
    note: string | null,
    status: Status | null
  ) => Promise<void>;
  onRemove: () => void;
}) {
  const [rating, setRating] = useState<number | null>(
    game.private_rating
  );
  const [note, setNote] = useState(game.private_note ?? "");
  const [status, setStatus] = useState<Status | "">(
    game.status ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setRating(game.private_rating);
    setNote(game.private_note ?? "");
    setStatus(game.status ?? "");
  }, [game]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      await onSave(
        game.libraryId,
        rating,
        note.trim() || null,
        status === "" ? null : status
      );

      setMessage("Changes saved successfully!");
    } catch {
      setMessage("Error while saving changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="bg-[#171322] border border-purple-900 rounded-2xl overflow-hidden">
      {game.cover_url ? (
        <img
          src={game.cover_url}
          alt={game.title}
          loading="lazy"
          className="w-full aspect-[3/4] object-cover"
        />
      ) : (
        <div className="aspect-[3/4] flex items-center justify-center bg-[#211333] text-gray-400">
          No cover available
        </div>
      )}

      <div className="p-5">
        <h2 className="text-xl font-bold">{game.title}</h2>

        <p className="text-gray-400 text-sm mt-1 mb-5">
          {game.release_date
            ? game.release_date.slice(0, 4)
            : "Unknown release date"}
        </p>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-300 mb-2">
              My Private Rating
            </label>
            <select
              value={rating ?? ""}
              onChange={(e) =>
                setRating(
                  e.target.value === "" ? null : Number(e.target.value)
                )
              }
              className={selectStyle}
              aria-label={`Private rating for ${game.title}`}
            >
              <option value="">No rating</option>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} / 10
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-2">
              My Status
            </label>
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as Status | "")
              }
              className={selectStyle}
              aria-label={`Status for ${game.title}`}
            >
              <option value="">No status</option>
              {statuses.map((item) => (
                <option key={item} value={item}>
                  {statusLabels[item]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-2">
              My Private Comment
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={4}
              placeholder="Your personal thoughts..."
              className="w-full bg-[#090810] border border-purple-800 rounded-lg p-3 resize-y"
            />
            <p className="text-xs text-gray-500 mt-1">
              Only visible in your library.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-50 rounded-lg px-4 py-3 font-semibold"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>

          {message && (
            <p className="text-sm text-purple-300">{message}</p>
          )}
        </form>

        <button
          type="button"
          onClick={onRemove}
          className="w-full mt-4 border border-red-900 text-red-400 hover:bg-red-950/40 rounded-lg px-4 py-3 transition-colors"
        >
          Remove from Library
        </button>
      </div>
    </article>
  );
}
