
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Tab = "personal" | "community";

type Status =
  | "À faire"
  | "En cours"
  | "Terminé"
  | "Abandonné";

type UserGame = {
  id: string;
  status: string | null;
  private_rating: number | null;
  private_note: string | null;
  games: {
    title: string;
    cover_url: string | null;
  } | null;
};

type CommunityGame = {
  game_id: string;
  title: string;
  cover_url: string | null;
  additions: number;
};

type CommunityStats = {
  total_entries: number;
  community_members: number;
  unique_games: number;
  top_games: CommunityGame[];
};

const statusOptions = [
  { value: "Terminé", label: "Completed", icon: "🏆" },
  { value: "En cours", label: "Playing", icon: "⚔️" },
  { value: "À faire", label: "Planned", icon: "📚" },
  { value: "Abandonné", label: "Dropped", icon: "🚫" },
];

function normalizeStatus(status: string | null) {
  const value = status?.toLowerCase().trim();

  if (value === "terminé" || value === "completed") {
    return "Terminé";
  }

  if (value === "en cours" || value === "playing") {
    return "En cours";
  }

  if (
    value === "à faire" ||
    value === "a faire" ||
    value === "planned" ||
    value === "backlog"
  ) {
    return "À faire";
  }

  if (value === "abandonné" || value === "abandoned" || value === "dropped") {
    return "Abandonné";
  }

  return null;
}

function StatCard({
  label,
  value,
  icon,
  description,
}: {
  label: string;
  value: string | number;
  icon: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#15111f] p-5 transition duration-300 hover:border-[#C9A45C]/40">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm text-gray-400">{label}</span>
        <span className="text-2xl">{icon}</span>
      </div>

      <p className="text-3xl font-extrabold text-white">{value}</p>
      <p className="mt-2 text-xs text-gray-500">{description}</p>
    </div>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#15111f] p-5 sm:p-6">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-white">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
        )}
      </div>

      {children}
    </section>
  );
}

function ProgressBar({
  label,
  value,
  total,
  color,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
}) {
  const percentage = total > 0 ? (value / total) * 100 : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-gray-300">{label}</span>
        <span className="font-semibold text-white">
          {value} <span className="text-gray-500">({Math.round(percentage)}%)</span>
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{
            width: `${percentage}%`,
            background: color,
          }}
        />
      </div>
    </div>
  );
}

export default function Stats() {
  const [activeTab, setActiveTab] = useState<Tab>("personal");
  const [games, setGames] = useState<UserGame[]>([]);
  const [community, setCommunity] = useState<CommunityStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [personalError, setPersonalError] = useState("");
  const [communityError, setCommunityError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadStats() {
      setLoading(true);
      setPersonalError("");
      setCommunityError("");

      const [authResult, communityResult] = await Promise.all([
        supabase.auth.getUser(),
        supabase.rpc("get_community_stats"),
      ]);

      if (!active) return;

      if (communityResult.error) {
        console.error("Community statistics error:", communityResult.error);
        setCommunityError(communityResult.error.message);
      } else {
        setCommunity(communityResult.data as CommunityStats);
      }

      const user = authResult.data.user;

      if (authResult.error || !user) {
        setGames([]);
        setPersonalError("Please sign in to view your personal statistics.");
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("user_games")
        .select(`
          id,
          status,
          private_rating,
          private_note,
          games (
            title,
            cover_url
          )
        `)
        .eq("user_id", user.id);

      if (!active) return;

      if (error) {
        console.error("Personal statistics error:", error);
        setPersonalError(error.message);
      } else {
        setGames((data ?? []) as unknown as UserGame[]);
      }

      setLoading(false);
    }

    loadStats();

    return () => {
      active = false;
    };
  }, []);

  const completed = games.filter(
    (game) => normalizeStatus(game.status) === "Terminé"
  ).length;

  const playing = games.filter(
    (game) => normalizeStatus(game.status) === "En cours"
  ).length;

  const planned = games.filter(
    (game) => normalizeStatus(game.status) === "À faire"
  ).length;

  const dropped = games.filter(
    (game) => normalizeStatus(game.status) === "Abandonné"
  ).length;

  const ratedGames = games.filter(
    (game) => game.private_rating !== null &&
      game.private_rating !== undefined
  );

  const averageRating = ratedGames.length
    ? ratedGames.reduce(
        (sum, game) => sum + Number(game.private_rating),
        0
      ) / ratedGames.length
    : 0;

  const topGames = [...ratedGames]
    .sort(
      (a, b) =>
        Number(b.private_rating) - Number(a.private_rating)
    )
    .slice(0, 5);

  const ratingDistribution = useMemo(
    () =>
      Array.from({ length: 10 }, (_, index) => {
        const rating = index + 1;

        return {
          rating,
          count: ratedGames.filter(
            (game) => Math.round(Number(game.private_rating)) === rating
          ).length,
        };
      }),
    [ratedGames]
  );

  const completionRate = games.length
    ? Math.round((completed / games.length) * 100)
    : 0;

  const personalStats = [
    {
      label: "Total Games",
      value: games.length,
      icon: "🎮",
      description: "Games in your library",
    },
    {
      label: "Completed",
      value: completed,
      icon: "🏆",
      description: "Games you have finished",
    },
    {
      label: "Currently Playing",
      value: playing,
      icon: "⚔️",
      description: "Games you are playing",
    },
    {
      label: "Rated Games",
      value: ratedGames.length,
      icon: "⭐",
      description: "Games with a personal rating",
    },
  ];

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090810] text-white">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-violet-500/20 border-t-violet-400" />
          <p className="text-gray-400">Loading statistics...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090810] px-4 py-10 text-white sm:px-6">
      <div className="mx-auto max-w-[1400px]">

        {/* HEADER */}
        <div className="mb-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#C9A45C]">
            Infinite Vault Analytics
          </p>

          <h1 className="text-3xl font-extrabold sm:text-4xl">
            Statistics
          </h1>

          <p className="mt-2 text-gray-400">
            Explore your gaming journey and the Infinite Vault community.
          </p>
        </div>

        {/* TABS */}
        <div className="mb-8 flex flex-wrap gap-3 border-b border-white/10 pb-5">
          <button
            type="button"
            onClick={() => setActiveTab("personal")}
            className={`rounded-xl px-5 py-3 text-sm font-bold transition ${
              activeTab === "personal"
                ? "border border-violet-400/40 bg-violet-600/20 text-violet-200"
                : "border border-white/10 bg-[#15111f] text-gray-400 hover:text-white"
            }`}
          >
            👤 My Statistics
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("community")}
            className={`rounded-xl px-5 py-3 text-sm font-bold transition ${
              activeTab === "community"
                ? "border border-[#C9A45C]/40 bg-[#C9A45C]/10 text-[#E7CF91]"
                : "border border-white/10 bg-[#15111f] text-gray-400 hover:text-white"
            }`}
          >
            🌍 Community Statistics
          </button>
        </div>

        {/* PERSONAL STATISTICS */}
        {activeTab === "personal" && (
          <div className="space-y-6">
            {personalError ? (
              <div className="rounded-xl border border-red-800 bg-red-950/30 p-5 text-red-300">
                {personalError}
              </div>
            ) : !games.length ? (
              <div className="rounded-2xl border border-white/10 bg-[#15111f] p-12 text-center">
                <div className="mb-4 text-5xl">🎮</div>
                <h2 className="text-xl font-bold">Your library is empty</h2>
                <p className="mt-2 text-gray-400">
                  Add games to your library to discover your statistics.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {personalStats.map((stat) => (
                    <StatCard key={stat.label} {...stat} />
                  ))}
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  {/* COMPLETION */}
                  <Section
                    title="Gaming Progress"
                    subtitle="Your personal library completion"
                  >
                    <div className="mb-7 flex items-end justify-between">
                      <span className="text-5xl font-extrabold text-violet-300">
                        {completionRate}%
                      </span>
                      <span className="text-sm text-gray-400">
                        {completed} / {games.length} games
                      </span>
                    </div>

                    <div className="mb-7 h-3 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-800 to-violet-400 transition-all duration-700"
                        style={{ width: `${completionRate}%` }}
                      />
                    </div>

                    <div className="space-y-5">
                      <ProgressBar
                        label="Completed"
                        value={completed}
                        total={games.length}
                        color="#8B5CF6"
                      />
                      <ProgressBar
                        label="Playing"
                        value={playing}
                        total={games.length}
                        color="#C9A45C"
                      />
                      <ProgressBar
                        label="Planned"
                        value={planned}
                        total={games.length}
                        color="#A78BFA"
                      />
                      <ProgressBar
                        label="Dropped"
                        value={dropped}
                        total={games.length}
                        color="#777080"
                      />
                    </div>
                  </Section>

                  {/* RATING */}
                  <Section
                    title="Your Rating Overview"
                    subtitle="Based exclusively on your private ratings"
                  >
                    <div className="mb-8 flex items-center gap-5">
                      <div className="text-5xl font-extrabold text-[#E7CF91]">
                        {ratedGames.length ? averageRating.toFixed(1) : "—"}
                      </div>

                      <div>
                        <p className="font-semibold text-white">Out of 10</p>
                        <p className="mt-1 text-sm text-gray-500">
                          {ratedGames.length} rated games
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {ratingDistribution.slice().reverse().map((item) => (
                        <div
                          key={item.rating}
                          className="flex items-center gap-3"
                        >
                          <span className="w-8 text-sm text-gray-400">
                            {item.rating}/10
                          </span>

                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#B88935] to-[#E7CF91]"
                              style={{
                                width: `${
                                  ratedGames.length
                                    ? (item.count / ratedGames.length) * 100
                                    : 0
                                }%`,
                              }}
                            />
                          </div>

                          <span className="w-6 text-right text-xs text-gray-500">
                            {item.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  </Section>
                </div>

                {/* TOP GAMES */}
                <Section
                  title="Your Hall of Fame"
                  subtitle="Your five highest-rated games"
                >
                  {topGames.length === 0 ? (
                    <p className="text-gray-400">
                      You haven't rated any games yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {topGames.map((game, index) => (
                        <div
                          key={game.id}
                          className="flex items-center gap-4 rounded-xl border border-white/5 bg-[#100D19] p-3"
                        >
                          <span className="w-7 text-center text-lg font-bold text-[#C9A45C]">
                            #{index + 1}
                          </span>

                          {game.games?.cover_url ? (
                            <img
                              src={game.games.cover_url}
                              alt={game.games.title}
                              loading="lazy"
                              className="h-16 w-12 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="flex h-16 w-12 items-center justify-center rounded-lg bg-violet-950">
                              🎮
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-white">
                              {game.games?.title ?? "Unknown game"}
                            </p>

                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-violet-700 to-[#C9A45C]"
                                style={{
                                  width: `${Math.min(
                                    Number(game.private_rating) * 10,
                                    100
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>

                          <span className="font-bold text-[#E7CF91]">
                            {game.private_rating}/10
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Section>
              </>
            )}
          </div>
        )}

        {/* COMMUNITY STATISTICS */}
        {activeTab === "community" && (
          <div className="space-y-6">
            {communityError ? (
              <div className="rounded-xl border border-red-800 bg-red-950/30 p-5 text-red-300">
                Community statistics could not be loaded. Make sure the
                Supabase function has been created.
              </div>
            ) : !community ? (
              <div className="rounded-2xl border border-white/10 bg-[#15111f] p-8 text-center text-gray-400">
                No community statistics available yet.
              </div>
            ) : (
              <>
                <div className="mb-2">
                  <p className="text-sm text-gray-400">
                    Combined activity from Infinite Vault users.
                  </p>
                  <p className="mt-1 text-xs text-gray-600">
                    Only aggregated library data is displayed.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                  <StatCard
                    label="Community Members"
                    value={community.community_members}
                    icon="👥"
                    description="Users with library entries"
                  />

                  <StatCard
                    label="Games Collected"
                    value={community.total_entries}
                    icon="🎮"
                    description="Total library additions"
                  />

                  <StatCard
                    label="Unique Games"
                    value={community.unique_games}
                    icon="🌌"
                    description="Different games collected"
                  />
                </div>

                <Section
                  title="Most Collected Games"
                  subtitle="Games appearing most often in community libraries"
                >
                  {community.top_games.length === 0 ? (
                    <p className="text-gray-400">
                      No community games have been added yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {community.top_games.map((game, index) => {
                        const maximum = Math.max(
                          ...community.top_games.map((item) => item.additions),
                          1
                        );

                        return (
                          <div
                            key={game.game_id}
                            className="flex items-center gap-4 rounded-xl border border-white/5 bg-[#100D19] p-3"
                          >
                            <span className="w-7 text-center font-bold text-[#E7CF91]">
                              #{index + 1}
                            </span>

                            {game.cover_url ? (
                              <img
                                src={game.cover_url}
                                alt={game.title}
                                loading="lazy"
                                className="h-16 w-12 rounded-lg object-cover"
                              />
                            ) : (
                              <div className="flex h-16 w-12 items-center justify-center rounded-lg bg-violet-950">
                                🎮
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-white">
                                {game.title}
                              </p>

                              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-violet-700 to-[#C9A45C]"
                                  style={{
                                    width: `${(game.additions / maximum) * 100}%`,
                                  }}
                                />
                              </div>
                            </div>

                            <div className="text-right">
                              <p className="font-bold text-[#E7CF91]">
                                {game.additions}
                              </p>
                              <p className="text-[10px] text-gray-500">
                                additions
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Section>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
