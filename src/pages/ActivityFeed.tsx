
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Activity = {
  id: number;
  user_id: string;
  type: string;
  game_id: string | null;
  game_title: string | null;
  related_user_id: string | null;
  achievement_name: string | null;
  created_at: string;
};

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

type Game = {
  id: string | number;
  cover_url: string | null;
};

type Like = {
  activity_id: number;
  user_id: string;
};

type Comment = {
  id: number;
  activity_id: number;
  user_id: string;
  content: string;
  created_at: string;
};

type Filter = "all" | "games" | "achievements" | "friends" | "reviews";

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All Activity" },
  { id: "games", label: "Games" },
  { id: "achievements", label: "Achievements" },
  { id: "friends", label: "Friends" },
  { id: "reviews", label: "Reviews" },
];

export default function ActivityFeed() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [likes, setLikes] = useState<Like[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<Filter>("all");
  const [openComments, setOpenComments] = useState<number[]>([]);
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [sendingComment, setSendingComment] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadActivities() {
    try {
      const { data: activityData, error: activityError } = await supabase
        .from("activities")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (activityError) throw activityError;

      const items = (activityData || []) as Activity[];
      setActivities(items);

      const activityIds = items.map((activity) => activity.id);

      const { data: authData } = await supabase.auth.getUser();
      const currentUserId = authData.user?.id || null;
      setUserId(currentUserId);

      if (activityIds.length === 0) {
        setProfiles([]);
        setGames([]);
        setLikes([]);
        setComments([]);
        setError("");
        return;
      }

      const [
        { data: likeData, error: likeError },
        { data: commentData, error: commentError },
      ] = await Promise.all([
        supabase
          .from("activity_likes")
          .select("activity_id, user_id")
          .in("activity_id", activityIds),
        supabase
          .from("activity_comments")
          .select("*")
          .in("activity_id", activityIds)
          .order("created_at", { ascending: true }),
      ]);

      if (likeError) throw likeError;
      if (commentError) throw commentError;

      const loadedLikes = (likeData || []) as Like[];
      const loadedComments = (commentData || []) as Comment[];

      setLikes(loadedLikes);
      setComments(loadedComments);

      const userIds = [
        ...new Set([
          ...items.flatMap((activity) =>
            [activity.user_id, activity.related_user_id].filter(
              (id): id is string => Boolean(id)
            )
          ),
          ...loadedComments.map((comment) => comment.user_id),
        ]),
      ];

      const gameIds = [
        ...new Set(
          items
            .map((activity) => activity.game_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      if (userIds.length > 0) {
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("id, username, display_name, avatar_url")
          .in("id", userIds);

        if (profileError) throw profileError;
        setProfiles((profileData || []) as Profile[]);
      } else {
        setProfiles([]);
      }

      if (gameIds.length > 0) {
        const { data: gameData, error: gameError } = await supabase
          .from("games")
          .select("id, cover_url")
          .in("id", gameIds);

        if (gameError) throw gameError;
        setGames((gameData || []) as Game[]);
      } else {
        setGames([]);
      }

      setError("");
    } catch (err) {
      console.error("Activity feed error:", err);
      setError("Unable to load activity right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadActivities();

    const interval = setInterval(loadActivities, 15000);
    return () => clearInterval(interval);
  }, []);

  const getProfile = (id: string) =>
    profiles.find((profile) => profile.id === id);

  const getGame = (id: string | null) =>
    games.find((game) => String(game.id) === String(id));

  const getProfileName = (profile?: Profile) =>
    profile?.display_name || profile?.username || "Player";

  const getProfileLink = (profile?: Profile) =>
    profile?.username ? `/profile/${profile.username}` : "/membres";

  const filteredActivities = useMemo(() => {
    if (activeFilter === "all") return activities;

    const types: Record<Exclude<Filter, "all">, string[]> = {
      games: ["game_added", "game_completed"],
      achievements: ["achievement_unlocked"],
      friends: ["friend_added"],
      reviews: ["review_posted"],
    };

    return activities.filter((activity) =>
      types[activeFilter].includes(activity.type)
    );
  }, [activities, activeFilter]);

  function getActivityContent(activity: Activity) {
    switch (activity.type) {
      case "game_added":
        return {
          icon: "🎮",
          text: "added a game to their library",
          color: "text-violet-300",
        };
      case "game_completed":
        return {
          icon: "🏆",
          text: "completed a game",
          color: "text-amber-300",
        };
      case "achievement_unlocked":
        return {
          icon: "✨",
          text: "unlocked an achievement",
          color: "text-amber-300",
        };
      case "friend_added":
        return {
          icon: "🤝",
          text: "became friends with",
          color: "text-emerald-300",
        };
      case "review_posted":
        return {
          icon: "✍️",
          text: "posted a review for",
          color: "text-violet-300",
        };
      default:
        return {
          icon: "⚡",
          text: "performed an activity",
          color: "text-violet-300",
        };
    }
  }

  function formatDate(date: string) {
    const value = new Date(date);
    const diff = Date.now() - value.getTime();
    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;

    return value.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year:
        value.getFullYear() !== new Date().getFullYear()
          ? "numeric"
          : undefined,
    });
  }

  async function toggleLike(activityId: number) {
    if (!userId) {
      alert("Please sign in to like activities.");
      return;
    }

    const existingLike = likes.find(
      (like) =>
        like.activity_id === activityId && like.user_id === userId
    );

    if (existingLike) {
      setLikes((current) =>
        current.filter(
          (like) =>
            !(
              like.activity_id === activityId &&
              like.user_id === userId
            )
        )
      );

      const { error } = await supabase
        .from("activity_likes")
        .delete()
        .eq("activity_id", activityId)
        .eq("user_id", userId);

      if (error) {
        console.error(error);
        await loadActivities();
      }
    } else {
      setLikes((current) => [
        ...current,
        { activity_id: activityId, user_id: userId },
      ]);

      const { error } = await supabase.from("activity_likes").insert({
        activity_id: activityId,
        user_id: userId,
      });

      if (error) {
        console.error(error);
        await loadActivities();
      }
    }
  }

  async function submitComment(activityId: number) {
    const content = (commentDrafts[activityId] || "").trim();

    if (!userId) {
      alert("Please sign in to comment.");
      return;
    }

    if (!content || sendingComment !== null) return;

    setSendingComment(activityId);

    const { error } = await supabase.from("activity_comments").insert({
      activity_id: activityId,
      user_id: userId,
      content,
    });

    if (error) {
      console.error(error);
      alert("Unable to post your comment. Please try again.");
    } else {
      setCommentDrafts((current) => ({
        ...current,
        [activityId]: "",
      }));
      await loadActivities();
    }

    setSendingComment(null);
  }

  function toggleComments(activityId: number) {
    setOpenComments((current) =>
      current.includes(activityId)
        ? current.filter((id) => id !== activityId)
        : [...current, activityId]
    );
  }

  return (
    <div className="min-h-screen bg-[#090810] text-white">
      <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        <div className="mb-10">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium uppercase tracking-[0.25em] text-violet-400">
            <span className="h-2 w-2 rounded-full bg-violet-400 shadow-[0_0_12px_#a78bfa]" />
            Community
          </div>

          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
            Activity <span className="text-violet-400">Feed</span>
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-6 text-gray-400 md:text-base">
            Discover what the Infinite Vault community is playing,
            achieving and sharing.
          </p>
        </div>

        <div className="mb-8 flex flex-wrap gap-2 border-b border-white/10 pb-5">
          {filters.map((filter) => (
            <button
              key={filter.id}
              onClick={() => setActiveFilter(filter.id)}
              className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                activeFilter === filter.id
                  ? "bg-violet-500/20 text-violet-300 ring-1 ring-violet-500/40"
                  : "bg-white/[0.03] text-gray-400 hover:bg-white/[0.07] hover:text-white"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="mb-4 h-9 w-9 animate-spin rounded-full border-2 border-violet-500/20 border-t-violet-400" />
            <p className="text-sm text-gray-500">Loading activities...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-8 text-center">
            <p className="text-sm text-red-300">{error}</p>
            <button
              onClick={() => {
                setLoading(true);
                loadActivities();
              }}
              className="mt-4 rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/15"
            >
              Try again
            </button>
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-20 text-center">
            <div className="mb-5 text-4xl">🌌</div>
            <h2 className="text-xl font-semibold">Nothing to see yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              Community activities will appear here as members add games,
              unlock achievements and share their experiences.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredActivities.map((activity) => {
              const profile = getProfile(activity.user_id);
              const relatedProfile = activity.related_user_id
                ? getProfile(activity.related_user_id)
                : undefined;
              const game = getGame(activity.game_id);
              const content = getActivityContent(activity);
              const profileName = getProfileName(profile);

              const activityLikes = likes.filter(
                (like) => like.activity_id === activity.id
              );
              const likedByMe = activityLikes.some(
                (like) => like.user_id === userId
              );

              const activityComments = comments.filter(
                (comment) => comment.activity_id === activity.id
              );

              const isCommentsOpen = openComments.includes(activity.id);

              return (
                <article
                  key={activity.id}
                  className="group rounded-2xl border border-white/[0.07] bg-[#11101a] p-4 transition hover:border-violet-500/30 hover:bg-[#151321] md:p-5"
                >
                  <div className="flex items-start gap-4">
                    <Link
                      to={getProfileLink(profile)}
                      className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-violet-500/20 bg-violet-500/10"
                    >
                      {profile?.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt={profileName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-lg font-bold text-violet-300">
                          {profileName.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <Link
                          to={getProfileLink(profile)}
                          className="font-semibold text-white transition hover:text-violet-300"
                        >
                          {profileName}
                        </Link>

                        <span className="text-gray-400">
                          {content.text}
                        </span>

                        <span className="text-xs text-gray-600">
                          · {formatDate(activity.created_at)}
                        </span>
                      </div>

                      {activity.type === "achievement_unlocked" ? (
                        <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-amber-400/15 bg-amber-400/[0.06] px-3 py-2">
                          <span>{content.icon}</span>
                          <span className="text-sm font-medium text-amber-200">
                            {activity.achievement_name || "New achievement"}
                          </span>
                        </div>
                      ) : activity.type === "friend_added" ? (
                        <Link
                          to={getProfileLink(relatedProfile)}
                          className="mt-3 inline-flex items-center gap-2 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.05] px-3 py-2 text-sm font-medium text-emerald-200 transition hover:bg-emerald-400/10"
                        >
                          🤝 {getProfileName(relatedProfile)}
                        </Link>
                      ) : activity.game_title ? (
                        <Link
                          to={activity.game_id ? `/game/${activity.game_id}` : "/"}
                          className="mt-3 flex max-w-md items-center gap-3 rounded-xl border border-white/[0.06] bg-black/20 p-2 transition hover:border-violet-500/30"
                        >
                          {game?.cover_url ? (
                            <img
                              src={game.cover_url}
                              alt={activity.game_title}
                              className="h-16 w-12 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-xl">
                              {content.icon}
                            </div>
                          )}

                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">
                              {activity.game_title}
                            </p>
                            <p className={`mt-1 text-xs ${content.color}`}>
                              {activity.type === "game_completed"
                                ? "Game completed"
                                : activity.type === "review_posted"
                                  ? "Community review"
                                  : "Added to library"}
                            </p>
                          </div>
                        </Link>
                      ) : (
                        <p className="mt-2 text-sm text-gray-500">
                          {content.icon} Activity update
                        </p>
                      )}

                      <div className="mt-4 flex items-center gap-5 border-t border-white/[0.06] pt-3">
                        <button
                          onClick={() => toggleLike(activity.id)}
                          className={`flex items-center gap-2 text-sm transition ${
                            likedByMe
                              ? "text-pink-400"
                              : "text-gray-500 hover:text-pink-400"
                          }`}
                        >
                          <span className="text-base">
                            {likedByMe ? "❤️" : "♡"}
                          </span>
                          <span>
                            {activityLikes.length > 0
                              ? activityLikes.length
                              : "Like"}
                          </span>
                        </button>

                        <button
                          onClick={() => toggleComments(activity.id)}
                          className={`flex items-center gap-2 text-sm transition ${
                            isCommentsOpen
                              ? "text-violet-300"
                              : "text-gray-500 hover:text-violet-300"
                          }`}
                        >
                          <span>💬</span>
                          <span>
                            {activityComments.length > 0
                              ? activityComments.length
                              : "Comment"}
                          </span>
                        </button>
                      </div>

                      {isCommentsOpen && (
                        <div className="mt-4 border-t border-white/[0.06] pt-4">
                          <div className="space-y-4">
                            {activityComments.map((comment) => {
                              const commentProfile = getProfile(comment.user_id);
                              const commentName = getProfileName(commentProfile);

                              return (
                                <div
                                  key={comment.id}
                                  className="flex items-start gap-3"
                                >
                                  <Link
                                    to={getProfileLink(commentProfile)}
                                    className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-violet-500/10"
                                  >
                                    {commentProfile?.avatar_url ? (
                                      <img
                                        src={commentProfile.avatar_url}
                                        alt={commentName}
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-violet-300">
                                        {commentName.charAt(0).toUpperCase()}
                                      </div>
                                    )}
                                  </Link>

                                  <div className="min-w-0 flex-1 rounded-xl bg-black/25 px-3 py-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Link
                                        to={getProfileLink(commentProfile)}
                                        className="text-xs font-semibold text-violet-300 hover:text-violet-200"
                                      >
                                        {commentName}
                                      </Link>
                                      <span className="text-[10px] text-gray-600">
                                        {formatDate(comment.created_at)}
                                      </span>
                                    </div>
                                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-300">
                                      {comment.content}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}

                            {activityComments.length === 0 && (
                              <p className="text-xs text-gray-600">
                                No comments yet. Be the first!
                              </p>
                            )}
                          </div>

                          <div className="mt-4 flex gap-2">
                            <input
                              type="text"
                              maxLength={1000}
                              value={commentDrafts[activity.id] || ""}
                              onChange={(event) =>
                                setCommentDrafts((current) => ({
                                  ...current,
                                  [activity.id]: event.target.value,
                                }))
                              }
                              onKeyDown={(event) => {
                                if (event.key === "Enter" && !event.shiftKey) {
                                  event.preventDefault();
                                  submitComment(activity.id);
                                }
                              }}
                              placeholder={
                                userId
                                  ? "Write a comment..."
                                  : "Sign in to comment..."
                              }
                              disabled={!userId || sendingComment === activity.id}
                              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-violet-500/50 disabled:opacity-50"
                            />

                            <button
                              onClick={() => submitComment(activity.id)}
                              disabled={
                                !userId ||
                                !(commentDrafts[activity.id] || "").trim() ||
                                sendingComment === activity.id
                              }
                              className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {sendingComment === activity.id
                                ? "..."
                                : "Post"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!loading && activities.length > 0 && (
          <p className="mt-8 text-center text-xs text-gray-600">
            Showing the latest {activities.length} community activities
          </p>
        )}
      </div>
    </div>
  );
}
