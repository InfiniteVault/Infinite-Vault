import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import {
  getGameById,
  coverUrl,
  trailerUrl,
  type IgdbGame,
} from "../lib/igdb";
import { supabase } from "../lib/supabase";

type Review = {
  id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
};

type ReviewComment = {
  id: number;
  review_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
};

type GameRow = {
  id: string;
  title: string;
  cover_url: string | null;
  release_date: string | null;
};

type LibraryEntry = {
  id: string;
  private_rating: number | null;
  private_note: string | null;
  status: string | null;
  achievement_progress: string | null;
};

const STATUS_OPTIONS = [
  { value: "À faire", label: "Planned" },
  { value: "En cours", label: "Playing" },
  { value: "Terminé", label: "Completed" },
  { value: "Abandonné", label: "Dropped" },
];

const ACHIEVEMENT_OPTIONS = [
  { value: "NA", label: "NA — No achievements" },
  { value: "0-25", label: "0–25%" },
  { value: "25-50", label: "25–50%" },
  { value: "50-75", label: "50–75%" },
  { value: "75-100", label: "75–100%" },
  { value: "100%", label: "🏆 100%" },
];

export default function Game() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const navigationState = location.state as {
    from?: string;
    fromTab?: number;
  } | null;

  const cameFromLibrary = navigationState?.from === "/library";
  const fromTab = navigationState?.fromTab;

  const returnTab =
    typeof fromTab === "number" && fromTab >= 0 && fromTab <= 2
      ? fromTab
      : 0;

  const [game, setGame] = useState<IgdbGame | null>(null);
  const [gameRow, setGameRow] = useState<GameRow | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewComments, setReviewComments] = useState<
    Record<string, ReviewComment[]>
  >({});
  const [commentDrafts, setCommentDrafts] = useState<
    Record<string, string>
  >({});
  const [editingComment, setEditingComment] = useState<number | null>(
    null
  );
  const [editingCommentContent, setEditingCommentContent] = useState("");

  const [isInLibrary, setIsInLibrary] = useState(false);
  const [libraryEntry, setLibraryEntry] = useState<LibraryEntry | null>(
    null
  );

  const [privateRating, setPrivateRating] = useState("10");
  const [privateStatus, setPrivateStatus] = useState("À faire");
  const [privateNote, setPrivateNote] = useState("");
  const [achievementProgress, setAchievementProgress] = useState("");

  const [rating, setRating] = useState(10);
  const [comment, setComment] = useState("");
  const [editingReview, setEditingReview] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPrivate, setSavingPrivate] = useState(false);
  const [removingFromLibrary, setRemovingFromLibrary] = useState(false);
  const [showRemoveConfirmation, setShowRemoveConfirmation] =
    useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }, [id]);

  const average =
    reviews.length > 0
      ? reviews.reduce((total, review) => total + review.rating, 0) /
        reviews.length
      : 0;

  function updatePrivateFields(entry: LibraryEntry | null) {
    setLibraryEntry(entry);
    setIsInLibrary(!!entry);

    if (entry) {
      setPrivateRating(
        entry.private_rating != null
          ? String(entry.private_rating)
          : "10"
      );
      setPrivateStatus(entry.status || "À faire");
      setPrivateNote(entry.private_note || "");
      setAchievementProgress(entry.achievement_progress || "");
    } else {
      setPrivateRating("10");
      setPrivateStatus("À faire");
      setPrivateNote("");
      setAchievementProgress("");
    }
  }

  async function getOrCreateGameRow(
    currentGame: IgdbGame
  ): Promise<GameRow> {
    const cover = coverUrl(currentGame.cover?.image_id);

    const releaseDate = currentGame.first_release_date
      ? new Date(currentGame.first_release_date * 1000)
          .toISOString()
          .split("T")[0]
      : null;

    const { data: existing, error: findError } = await supabase
      .from("games")
      .select("id, title, cover_url, release_date")
      .eq("title", currentGame.name)
      .maybeSingle();

    if (findError) throw findError;
    if (existing) return existing as GameRow;

    const { data: created, error: insertError } = await supabase
      .from("games")
      .insert({
        title: currentGame.name,
        cover_url: cover,
        release_date: releaseDate,
      })
      .select("id, title, cover_url, release_date")
      .single();

    if (insertError) throw insertError;

    return created as GameRow;
  }

  async function loadReviewComments(reviewIds: string[]) {
    if (reviewIds.length === 0) {
      setReviewComments({});
      return;
    }

    const { data, error } = await supabase
      .from("review_comments")
      .select("id, review_id, user_id, content, created_at, updated_at")
      .in("review_id", reviewIds)
      .order("created_at", { ascending: true });

    if (error) throw error;

    const commentRows = data ?? [];
    const userIds = [
      ...new Set(commentRows.map((item) => item.user_id)),
    ];

    let profilesById: Record<
      string,
      {
        username: string | null;
        display_name: string | null;
        avatar_url: string | null;
      }
    > = {};

    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", userIds);

      profilesById = Object.fromEntries(
        (profiles ?? []).map((profile) => [
          profile.id,
          {
            username: profile.username,
            display_name: profile.display_name,
            avatar_url: profile.avatar_url,
          },
        ])
      );
    }

    const grouped: Record<string, ReviewComment[]> = {};

    commentRows.forEach((item) => {
      const enriched = {
        ...item,
        ...(profilesById[item.user_id] ?? {}),
      } as ReviewComment;

      if (!grouped[item.review_id]) {
        grouped[item.review_id] = [];
      }

      grouped[item.review_id].push(enriched);
    });

    setReviewComments(grouped);
  }

  async function loadReviews(gameId: string) {
    const { data, error } = await supabase
      .from("reviews")
      .select("id, user_id, rating, comment, created_at")
      .eq("game_id", gameId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const reviewRows = data ?? [];
    const userIds = [
      ...new Set(reviewRows.map((review) => review.user_id)),
    ];

    let profilesById: Record<
      string,
      {
        username: string | null;
        display_name: string | null;
        avatar_url: string | null;
      }
    > = {};

    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", userIds);

      profilesById = Object.fromEntries(
        (profiles ?? []).map((profile) => [
          profile.id,
          {
            username: profile.username,
            display_name: profile.display_name,
            avatar_url: profile.avatar_url,
          },
        ])
      );
    }

    setReviews(
      reviewRows.map((review) => ({
        ...review,
        ...(profilesById[review.user_id] ?? {}),
      })) as Review[]
    );

    await loadReviewComments(reviewRows.map((review) => review.id));
  }

  async function loadLibraryStatus(
    gameId: string,
    currentUserId: string
  ) {
    const { data, error } = await supabase
      .from("user_games")
      .select(
        "id, private_rating, private_note, status, achievement_progress"
      )
      .eq("user_id", currentUserId)
      .eq("game_id", gameId)
      .maybeSingle();

    if (error) throw error;

    updatePrivateFields(data as LibraryEntry | null);
  }

  useEffect(() => {
    let cancelled = false;

    async function loadGame() {
      try {
        setLoading(true);
        setError("");
        setMessage("");
        setGame(null);
        setGameRow(null);
        setReviews([]);
        setReviewComments({});
        setCommentDrafts({});
        updatePrivateFields(null);

        const { data: authData } = await supabase.auth.getUser();
        const currentUserId = authData.user?.id ?? null;

        if (cancelled) return;
        setUserId(currentUserId);

        if (!id) {
          setError("Invalid game ID.");
          return;
        }

        const found = await getGameById(id);

        if (cancelled) return;

        if (!found) {
          setError("Game not found.");
          return;
        }

        setGame(found);

        const row = await getOrCreateGameRow(found);

        if (cancelled) return;
        setGameRow(row);

        await loadReviews(row.id);

        if (cancelled) return;

        if (currentUserId) {
          await loadLibraryStatus(row.id, currentUserId);
        } else {
          updatePrivateFields(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : String(err)
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadGame();

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function addToLibrary() {
    if (!userId || !gameRow) {
      setMessage("Sign in to add this game to your library.");
      return;
    }

    setSaving(true);
    setMessage("");

    const { data, error } = await supabase
      .from("user_games")
      .insert({
        user_id: userId,
        game_id: gameRow.id,
      })
      .select(
        "id, private_rating, private_note, status, achievement_progress"
      )
      .single();

    if (error) {
      setMessage(error.message);
    } else {
      updatePrivateFields(data as LibraryEntry);
      setMessage("Game added to your library!");
    }

    setSaving(false);
  }

  async function removeFromLibrary() {
    if (!userId || !gameRow || !libraryEntry) return;

    setRemovingFromLibrary(true);
    setMessage("");

    const { error } = await supabase
      .from("user_games")
      .delete()
      .eq("id", libraryEntry.id)
      .eq("user_id", userId)
      .eq("game_id", gameRow.id);

    if (error) {
      setMessage(error.message);
    } else {
      updatePrivateFields(null);
      setShowRemoveConfirmation(false);
      setMessage("Game removed from your library.");
    }

    setRemovingFromLibrary(false);
  }

  async function savePrivateDetails(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!userId || !libraryEntry) return;

    setSavingPrivate(true);
    setMessage("");

    const ratingValue =
      privateRating.trim() === "" ? null : Number(privateRating);

    if (
      ratingValue !== null &&
      (!Number.isFinite(ratingValue) ||
        ratingValue < 0 ||
        ratingValue > 10)
    ) {
      setMessage("Your private rating must be between 0 and 10.");
      setSavingPrivate(false);
      return;
    }

    const updatedDetails = {
      private_rating: ratingValue,
      status: privateStatus,
      private_note: privateNote.trim() || null,
      achievement_progress: achievementProgress || null,
    };

    const { data, error } = await supabase
      .from("user_games")
      .update(updatedDetails)
      .eq("id", libraryEntry.id)
      .eq("user_id", userId)
      .select(
        "id, private_rating, private_note, status, achievement_progress"
      )
      .single();

    if (error) {
      setMessage(error.message);
    } else {
      updatePrivateFields(data as LibraryEntry);
      setMessage("Your private game details have been saved!");
    }

    setSavingPrivate(false);
  }

  async function submitReview(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!userId || !gameRow) {
      setMessage("Sign in to publish a review.");
      return;
    }

    setSaving(true);
    setMessage("");

    const reviewData = {
      rating,
      comment: comment.trim() || null,
    };

    const result = editingReview
      ? await supabase
          .from("reviews")
          .update(reviewData)
          .eq("id", editingReview)
          .eq("user_id", userId)
      : await supabase.from("reviews").insert({
          ...reviewData,
          user_id: userId,
          game_id: gameRow.id,
        });

    if (result.error) {
      setMessage(result.error.message);
    } else {
      setMessage(
        editingReview ? "Review updated!" : "Review published!"
      );

      setComment("");
      setRating(10);
      setEditingReview(null);

      await loadReviews(gameRow.id);
    }

    setSaving(false);
  }

  function startEditing(review: Review) {
    setEditingReview(review.id);
    setRating(review.rating);
    setComment(review.comment ?? "");
    setMessage("");

    window.scrollTo({
      top: document.body.scrollHeight,
      behavior: "smooth",
    });
  }

  async function deleteReview(reviewId: string) {
    if (!userId || !gameRow) return;

    const confirmed = window.confirm("Delete this review?");
    if (!confirmed) return;

    const { error } = await supabase
      .from("reviews")
      .delete()
      .eq("id", reviewId)
      .eq("user_id", userId);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Review deleted.");
      await loadReviews(gameRow.id);
    }
  }

  async function submitReviewComment(
    event: FormEvent<HTMLFormElement>,
    reviewId: string
  ) {
    event.preventDefault();

    if (!userId) return;

    const content = (commentDrafts[reviewId] ?? "").trim();

    if (!content) return;

    setSaving(true);
    setMessage("");

    const { error } = await supabase.from("review_comments").insert({
      review_id: reviewId,
      user_id: userId,
      content,
    });

    if (error) {
      setMessage(error.message);
    } else {
      setCommentDrafts((previous) => ({
        ...previous,
        [reviewId]: "",
      }));

      await loadReviewComments(reviews.map((review) => review.id));
    }

    setSaving(false);
  }

  async function saveEditedComment(commentId: number) {
    if (!userId) return;

    const content = editingCommentContent.trim();

    if (!content) return;

    setSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("review_comments")
      .update({
        content,
        updated_at: new Date().toISOString(),
      })
      .eq("id", commentId)
      .eq("user_id", userId);

    if (error) {
      setMessage(error.message);
    } else {
      setEditingComment(null);
      setEditingCommentContent("");
      await loadReviewComments(reviews.map((review) => review.id));
    }

    setSaving(false);
  }

  async function deleteReviewComment(commentId: number) {
    if (!userId) return;

    const confirmed = window.confirm("Delete this comment?");
    if (!confirmed) return;

    setSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("review_comments")
      .delete()
      .eq("id", commentId)
      .eq("user_id", userId);

    if (error) {
      setMessage(error.message);
    } else {
      await loadReviewComments(reviews.map((review) => review.id));
    }

    setSaving(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090810] text-white flex items-center justify-center">
        Loading game...
      </div>
    );
  }

  if (!game) {
    return (
      <div className="min-h-screen bg-[#090810] text-white p-10">
        <p>{error || "Game not found."}</p>
        <Link
          to={cameFromLibrary ? "/library" : "/"}
          className="text-purple-400 underline"
        >
          Back
        </Link>
      </div>
    );
  }

  const cover = coverUrl(game.cover?.image_id);
  const trailer = trailerUrl(game.videos);

  return (
    <main className="min-h-screen bg-[#090810] text-white">
      <style>{`
        @keyframes vault-orbit {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        @keyframes vault-orbit-reverse {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }

        @keyframes vault-pulse {
          0%, 100% {
            transform: scale(0.94);
            opacity: 0.55;
          }
          50% {
            transform: scale(1.08);
            opacity: 1;
          }
        }

        @keyframes vault-float {
          0%, 100% {
            transform: translateY(0px);
            opacity: 0.35;
          }
          50% {
            transform: translateY(-13px);
            opacity: 0.9;
          }
        }

        @keyframes vault-glow {
          0%, 100% {
            opacity: 0.2;
          }
          50% {
            opacity: 0.55;
          }
        }

        @keyframes remove-modal-enter {
          from {
            opacity: 0;
            transform: translateY(14px) scale(0.96);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .vault-orbit {
          animation: vault-orbit 32s linear infinite;
        }

        .vault-orbit-reverse {
          animation: vault-orbit-reverse 24s linear infinite;
        }

        .vault-pulse {
          animation: vault-pulse 5s ease-in-out infinite;
        }

        .vault-float {
          animation: vault-float 4s ease-in-out infinite;
        }

        .vault-glow {
          animation: vault-glow 6s ease-in-out infinite;
        }

        .remove-modal-enter {
          animation: remove-modal-enter 0.25s ease-out both;
        }

        @media (prefers-reduced-motion: reduce) {
          .vault-orbit,
          .vault-orbit-reverse,
          .vault-pulse,
          .vault-float,
          .vault-glow,
          .remove-modal-enter {
            animation: none !important;
          }
        }
      `}</style>

      <div className="max-w-6xl mx-auto px-4 sm:px-5 py-6 sm:py-10">
        <Link
          to={cameFromLibrary ? "/library" : "/"}
          state={cameFromLibrary ? undefined : { activeTab: returnTab }}
          aria-label="Back"
          title="Back"
          className="group inline-flex h-11 w-11 items-center justify-center rounded-full border border-violet-400/20 bg-violet-500/10 text-violet-300 transition-all duration-300 hover:border-[#e8d5a5]/50 hover:bg-violet-500/20 hover:text-[#e8d5a5] hover:shadow-[0_0_20px_rgba(139,92,246,0.2)]"
        >
          <svg
            className="h-5 w-5 transition-transform duration-300 group-hover:-translate-x-1"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 12H5" />
            <path d="M12 19l-7-7 7-7" />
          </svg>
        </Link>

        {/* GAME HEADER */}
        <section className="grid grid-cols-[104px_minmax(0,1fr)] sm:grid-cols-[140px_minmax(0,1fr)] md:grid-cols-[280px_minmax(0,1fr)] gap-x-4 sm:gap-x-6 md:gap-x-8 gap-y-5 mt-6 md:mt-8 items-start">
          {/* COVER */}
          <div className="min-w-0 col-start-1 row-start-1">
            {cover && (
              <img
                src={cover}
                alt={game.name}
                className="w-full aspect-[3/4] object-cover rounded-xl md:rounded-2xl shadow-2xl shadow-purple-950/40"
              />
            )}
          </div>

          {/* GAME INFORMATION */}
          <div className="min-w-0 col-start-2 row-start-1 md:row-span-2">
            <h1 className="text-xl sm:text-3xl md:text-5xl font-bold mb-2 sm:mb-4 leading-tight break-words">
              {game.name}
            </h1>

            {game.first_release_date && (
              <p className="text-gray-400 text-xs sm:text-sm mb-3 sm:mb-4">
                Release date:{" "}
                {new Date(
                  game.first_release_date * 1000
                ).toLocaleDateString("en-US")}
              </p>
            )}

            <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-4 sm:mb-5">
              {game.genres?.map((genre) => (
                <span
                  key={genre.name}
                  className="bg-purple-950 border border-purple-800 rounded-full px-2 sm:px-3 py-1 text-[10px] sm:text-sm"
                >
                  {genre.name}
                </span>
              ))}
            </div>

            <h2 className="text-sm sm:text-xl font-semibold mb-2">
              Platforms
            </h2>

            <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-4 sm:mb-6">
              {game.platforms?.map((platform) => (
                <span
                  key={platform.name}
                  className="bg-white/10 rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-sm text-gray-300"
                >
                  {platform.name}
                </span>
              ))}
            </div>

            {game.total_rating != null && (
              <div className="mb-4 sm:mb-6">
                <p className="text-gray-400 text-xs sm:text-sm">
                  IGDB Rating
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-purple-300">
                  {(game.total_rating / 10).toFixed(1)}/10
                </p>
              </div>
            )}

            <h2 className="text-sm sm:text-xl font-semibold mb-2">
              Description
            </h2>

            <p className="text-gray-300 text-xs sm:text-base leading-relaxed">
              {game.summary || "No description available."}
            </p>
          </div>

          {/* LIBRARY ACTIONS */}
          <div className="min-w-0 col-span-2 md:col-span-1 md:col-start-1 md:row-start-2">
            {isInLibrary ? (
              <div className="grid grid-cols-2 md:grid-cols-1 gap-2 sm:gap-3">
                <Link
                  to="/library"
                  className="min-w-0 flex items-center justify-center gap-2 rounded-xl border border-purple-400/30 bg-purple-600/15 hover:bg-purple-600/30 hover:border-purple-300/60 px-2 sm:px-3 py-2.5 sm:py-3 text-center text-xs sm:text-sm font-semibold text-purple-200 transition-all duration-200"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0"
                  >
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
                    <path d="M8 7h8M8 11h8" />
                  </svg>
                  <span>View library</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setShowRemoveConfirmation(true)}
                  className="min-w-0 flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 hover:border-red-400/60 px-2 sm:px-3 py-2.5 sm:py-3 text-center text-xs sm:text-sm font-semibold text-red-300 transition-all duration-200"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="m19 6-1 14H6L5 6" />
                    <path d="M10 11v5M14 11v5" />
                  </svg>
                  <span>Remove</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2 sm:gap-3">
                <button
                  onClick={addToLibrary}
                  disabled={saving}
                  className="w-full rounded-xl bg-purple-600 hover:bg-purple-500 disabled:bg-purple-950 px-3 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-base font-semibold transition-colors"
                >
                  {saving ? "Adding..." : "＋ Add to my library"}
                </button>

                <Link
                  to="/library"
                  className="flex items-center justify-center text-center rounded-xl border border-purple-400/20 bg-purple-500/5 px-3 py-2.5 text-xs sm:text-sm text-purple-300 hover:text-white hover:bg-purple-500/10 transition-colors"
                >
                  View my library →
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* TRAILER - DIRECTLY UNDER THE GAME PRESENTATION */}
        {trailer && (
          <section className="mt-8 sm:mt-12 md:mt-14">
            <h2 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-5">
              Trailer
            </h2>

            <div className="aspect-video overflow-hidden rounded-xl sm:rounded-2xl border border-purple-900">
              <iframe
                src={trailer}
                title={`${game.name} trailer`}
                className="w-full h-full"
                allowFullScreen
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              />
            </div>
          </section>
        )}

        {userId && isInLibrary && libraryEntry && (
          <section className="grid md:grid-cols-2 gap-6 mt-10 items-stretch">
            <form
              onSubmit={savePrivateDetails}
              className="bg-[#171322] border border-[#c6a568]/30 rounded-2xl p-5 md:p-6"
            >
              <div className="mb-5">
                <p className="text-[#c6a568] text-xs uppercase tracking-[0.2em] mb-2">
                  Personal collection
                </p>
                <h2 className="text-xl font-bold text-white">
                  My Private Details
                </h2>
                <p className="text-gray-400 text-xs mt-2">
                  Only you can see these details.
                </p>
              </div>

              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  My Private Rating
                </label>
                <select
                  value={privateRating}
                  onChange={(event) =>
                    setPrivateRating(event.target.value)
                  }
                  className="w-full bg-[#090810] border border-purple-800 rounded-lg p-3 text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="">Not rated</option>
                  {Array.from(
                    { length: 11 },
                    (_, index) => index
                  ).map((number) => (
                    <option key={number} value={number}>
                      {number}/10
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  My Status
                </label>
                <select
                  value={privateStatus}
                  onChange={(event) =>
                    setPrivateStatus(event.target.value)
                  }
                  className="w-full bg-[#090810] border border-purple-800 rounded-lg p-3 text-white focus:outline-none focus:border-purple-500"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  My Achievement Progress
                </label>
                <select
                  value={achievementProgress}
                  onChange={(event) =>
                    setAchievementProgress(event.target.value)
                  }
                  className="w-full bg-[#090810] border border-purple-800 rounded-lg p-3 text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="">Not set</option>
                  {ACHIEVEMENT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  My Private Comment
                </label>
                <textarea
                  value={privateNote}
                  onChange={(event) =>
                    setPrivateNote(event.target.value)
                  }
                  placeholder="Write your personal thoughts about this game..."
                  rows={4}
                  className="w-full bg-[#090810] border border-purple-800 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={savingPrivate}
                className="w-full rounded-xl bg-[#c6a568] hover:bg-[#d8ba82] disabled:opacity-50 text-[#090810] px-5 py-3 font-bold transition-colors"
              >
                {savingPrivate
                  ? "Saving..."
                  : "Save Private Details"}
              </button>
            </form>

            <div className="relative min-h-[480px] overflow-hidden rounded-2xl border border-purple-500/20 bg-[#100d1c] flex items-center justify-center">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18),transparent_65%)]" />

              <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-purple-700/10 blur-3xl vault-glow" />
              <div className="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-[#c6a568]/10 blur-3xl vault-glow" />

              <div className="absolute top-5 left-0 right-0 text-center z-20">
                <p className="text-[10px] uppercase tracking-[0.18em] text-purple-200/50">
                  Click the vault to view your statistics
                </p>
              </div>

              <div className="relative w-72 h-72 max-w-[85%] flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border border-purple-400/10 vault-pulse" />

                <div className="absolute inset-4 rounded-full border border-dashed border-purple-400/20 vault-orbit" />

                <div className="absolute inset-9 rounded-full border border-[#c6a568]/25 vault-orbit-reverse">
                  <span className="absolute -top-1 left-1/2 w-2 h-2 rounded-full bg-[#e8d5a5] shadow-[0_0_14px_rgba(232,213,165,0.9)]" />
                </div>

                <div className="absolute inset-16 rounded-full border border-purple-300/20 vault-orbit">
                  <span className="absolute top-1/2 -right-1 w-2 h-2 rounded-full bg-purple-300 shadow-[0_0_14px_rgba(192,132,252,0.9)]" />
                </div>

                <div className="absolute w-36 h-36 rounded-full bg-purple-600/10 blur-2xl vault-pulse" />

                <Link
                  to="/statistics"
                  aria-label="Open my statistics"
                  title="View my statistics"
                  onClick={(event) => {
                    event.preventDefault();
                    navigate("/statistics");
                    window.scrollTo({
                      top: 0,
                      left: 0,
                      behavior: "instant",
                    });
                  }}
                  className="relative z-10 w-24 h-24 rounded-3xl border border-[#c6a568]/40 bg-gradient-to-br from-[#292039] to-[#100d1c] shadow-[0_0_45px_rgba(139,92,246,0.22)] flex items-center justify-center vault-pulse cursor-pointer transition-all duration-300 hover:border-[#e8d5a5]/80 hover:shadow-[0_0_65px_rgba(198,165,104,0.4)] hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d5a5] focus-visible:ring-offset-4 focus-visible:ring-offset-[#100d1c]"
                >
                  <svg
                    viewBox="0 0 64 64"
                    className="w-12 h-12 text-[#d8ba82]"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M32 5L53 17V41L32 59L11 41V17L32 5Z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      opacity="0.8"
                    />
                    <path
                      d="M32 15L44 22V37L32 48L20 37V22L32 15Z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M32 25L38 29V36L32 41L26 36V29L32 25Z"
                      fill="currentColor"
                      fillOpacity="0.25"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M32 5V15M53 17L44 22M11 17L20 22"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      opacity="0.5"
                    />
                  </svg>
                </Link>

                <span className="absolute top-8 left-10 w-1.5 h-1.5 rounded-full bg-purple-300 vault-float pointer-events-none" />
                <span className="absolute bottom-12 right-8 w-2 h-2 rounded-full bg-[#d8ba82] vault-float pointer-events-none" style={{ animationDelay: "1s" }} />
                <span className="absolute top-16 right-5 w-1 h-1 rounded-full bg-purple-200 vault-float pointer-events-none" style={{ animationDelay: "2s" }} />
                <span className="absolute bottom-7 left-16 w-1.5 h-1.5 rounded-full bg-purple-400 vault-float pointer-events-none" style={{ animationDelay: "0.5s" }} />
                <span className="absolute top-1/2 left-0 w-1 h-1 rounded-full bg-[#d8ba82] vault-float pointer-events-none" style={{ animationDelay: "1.5s" }} />
              </div>

              <div className="absolute bottom-8 left-0 right-0 text-center">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#c6a568] shadow-[0_0_8px_rgba(198,165,104,0.8)]" />
                  <p className="text-[10px] uppercase tracking-[0.35em] text-[#c6a568]/80">
                    Infinite Vault
                  </p>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#c6a568] shadow-[0_0_8px_rgba(198,165,104,0.8)]" />
                </div>
                <p className="text-xs text-purple-200/40 tracking-[0.2em] uppercase">
                  Your gaming universe
                </p>
              </div>

              <div className="absolute top-5 left-5 w-8 h-8 border-t border-l border-purple-400/30 rounded-tl-lg" />
              <div className="absolute top-5 right-5 w-8 h-8 border-t border-r border-purple-400/30 rounded-tr-lg" />
              <div className="absolute bottom-5 left-5 w-8 h-8 border-b border-l border-purple-400/30 rounded-bl-lg" />
              <div className="absolute bottom-5 right-5 w-8 h-8 border-b border-r border-purple-400/30 rounded-br-lg" />
            </div>
          </section>
        )}

        <section className="mt-10 sm:mt-14">
          <h2 className="text-xl sm:text-2xl font-bold mb-5">
            Player Reviews
          </h2>

          <div className="bg-[#171322] border border-purple-900 rounded-2xl p-5 sm:p-6 mb-8">
            <p className="text-gray-400">
              Average member rating
            </p>

            <div className="flex items-end gap-3 mt-2">
              <span className="text-5xl font-bold text-purple-300">
                {reviews.length ? average.toFixed(1) : "—"}
              </span>
              <span className="text-gray-400 mb-2">/10</span>
            </div>

            <p className="text-gray-400 mt-2">
              {reviews.length} review
              {reviews.length !== 1 ? "s" : ""}
            </p>
          </div>

          <h3 className="text-xl font-semibold mb-4">
            {editingReview ? "Edit my review" : "Write a review"}
          </h3>

          {userId ? (
            <form
              onSubmit={submitReview}
              className="bg-[#171322] border border-purple-900 rounded-2xl p-5 sm:p-6 mb-10"
            >
              <label className="block mb-2 text-gray-300">
                Your rating out of 10
              </label>

              <select
                value={rating}
                onChange={(event) =>
                  setRating(Number(event.target.value))
                }
                className="bg-[#090810] border border-purple-800 rounded-lg p-3 mb-5 w-full"
              >
                {Array.from(
                  { length: 10 },
                  (_, index) => index + 1
                ).map((number) => (
                  <option key={number} value={number}>
                    {number}/10
                  </option>
                ))}
              </select>

              <label className="block mb-2 text-gray-300">
                Your comment
              </label>

              <textarea
                value={comment}
                onChange={(event) =>
                  setComment(event.target.value)
                }
                placeholder="What do you think about this game?"
                rows={4}
                className="w-full bg-[#090810] border border-purple-800 rounded-lg p-3 mb-5"
              />

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-purple-600 hover:bg-purple-500 rounded-lg px-6 py-3 font-semibold disabled:opacity-50"
                >
                  {saving
                    ? "Publishing..."
                    : editingReview
                      ? "Save changes"
                      : "Publish review"}
                </button>

                {editingReview && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReview(null);
                      setComment("");
                      setRating(10);
                    }}
                    className="bg-white/10 rounded-lg px-6 py-3"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          ) : (
            <p className="text-gray-400 mb-8">
              Sign in to publish a review.
            </p>
          )}

          {message && (
            <p className="text-purple-300 mb-5">{message}</p>
          )}

          {error && (
            <p className="text-red-400 mb-5">{error}</p>
          )}

          <h3 className="text-xl font-semibold mb-4">
            Member Reviews
          </h3>

          {reviews.length === 0 ? (
            <p className="text-gray-400 mb-8">
              No member reviews yet.
            </p>
          ) : (
            <div className="space-y-5 mb-10">
              {reviews.map((review) => {
                const reviewerName =
                  review.display_name ||
                  review.username ||
                  (review.user_id === userId ? "You" : "Member");

                const initial = reviewerName
                  .charAt(0)
                  .toUpperCase();

                const commentsForReview =
                  reviewComments[review.id] ?? [];

                return (
                  <article
                    key={review.id}
                    className="bg-[#171322] border border-purple-900/70 hover:border-purple-700 rounded-2xl p-5 transition-colors"
                  >
                    <div className="flex justify-between items-start gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {review.username ? (
                          <Link
                            to={`/profile/${review.username}`}
                            className="w-12 h-12 rounded-full overflow-hidden flex-shrink-0 border border-[#c6a568]/40 bg-[#241a30] flex items-center justify-center text-[#ead7a6] font-semibold"
                          >
                            {review.avatar_url ? (
                              <img
                                src={review.avatar_url}
                                alt={reviewerName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              initial
                            )}
                          </Link>
                        ) : (
                          <div className="w-12 h-12 rounded-full overflow-hidden flex-shrink-0 border border-[#c6a568]/40 bg-[#241a30] flex items-center justify-center text-[#ead7a6] font-semibold">
                            {review.avatar_url ? (
                              <img
                                src={review.avatar_url}
                                alt={reviewerName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              initial
                            )}
                          </div>
                        )}

                        <div className="min-w-0">
                          {review.username ? (
                            <Link
                              to={`/profile/${review.username}`}
                              className="font-semibold text-white hover:text-purple-300 transition-colors"
                            >
                              {reviewerName}
                            </Link>
                          ) : (
                            <p className="font-semibold text-white">
                              {reviewerName}
                            </p>
                          )}

                          {review.username && (
                            <p className="text-[#c6a568] text-xs">
                              @{review.username}
                            </p>
                          )}

                          <p className="text-gray-500 text-xs mt-1">
                            {new Date(
                              review.created_at
                            ).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex-shrink-0 text-right">
                        <span className="inline-flex items-center gap-1 bg-purple-950/70 border border-purple-800/70 rounded-lg px-3 py-2 text-lg font-bold text-purple-300">
                          {review.rating}
                          <span className="text-xs text-purple-400">
                            /10
                          </span>
                        </span>
                      </div>
                    </div>

                    {review.comment && (
                      <p className="text-gray-300 mt-5 leading-relaxed whitespace-pre-wrap">
                        {review.comment}
                      </p>
                    )}

                    {review.user_id === userId && (
                      <div className="flex gap-5 mt-5 pt-4 border-t border-white/5 text-sm">
                        <button
                          onClick={() => startEditing(review)}
                          className="text-purple-300 hover:text-white transition-colors"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => deleteReview(review.id)}
                          className="text-red-400 hover:text-red-300 transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    )}

                    <div className="mt-6 pt-5 border-t border-purple-900/50">
                      <h4 className="text-sm font-semibold text-gray-200 mb-4">
                        Discussion ({commentsForReview.length})
                      </h4>

                      {commentsForReview.length > 0 && (
                        <div className="space-y-4 mb-5">
                          {commentsForReview.map((reviewComment) => {
                            const commentAuthor =
                              reviewComment.display_name ||
                              reviewComment.username ||
                              (reviewComment.user_id === userId
                                ? "You"
                                : "Member");

                            const commentInitial = commentAuthor
                              .charAt(0)
                              .toUpperCase();

                            const isEditing =
                              editingComment === reviewComment.id;

                            return (
                              <div
                                key={reviewComment.id}
                                className="flex gap-3"
                              >
                                {reviewComment.username ? (
                                  <Link
                                    to={`/profile/${reviewComment.username}`}
                                    className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#c6a568]/30 bg-[#241a30] flex items-center justify-center text-[#ead7a6] text-sm font-semibold"
                                  >
                                    {reviewComment.avatar_url ? (
                                      <img
                                        src={reviewComment.avatar_url}
                                        alt={commentAuthor}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      commentInitial
                                    )}
                                  </Link>
                                ) : (
                                  <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#c6a568]/30 bg-[#241a30] flex items-center justify-center text-[#ead7a6] text-sm font-semibold">
                                    {reviewComment.avatar_url ? (
                                      <img
                                        src={reviewComment.avatar_url}
                                        alt={commentAuthor}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      commentInitial
                                    )}
                                  </div>
                                )}

                                <div className="flex-1 min-w-0 bg-[#090810]/70 rounded-xl p-3">
                                  <div className="flex flex-wrap items-center gap-2 mb-2">
                                    {reviewComment.username ? (
                                      <Link
                                        to={`/profile/${reviewComment.username}`}
                                        className="text-sm font-semibold text-white hover:text-purple-300"
                                      >
                                        {commentAuthor}
                                      </Link>
                                    ) : (
                                      <span className="text-sm font-semibold text-white">
                                        {commentAuthor}
                                      </span>
                                    )}

                                    {reviewComment.username && (
                                      <span className="text-xs text-[#c6a568]">
                                        @{reviewComment.username}
                                      </span>
                                    )}

                                    <span className="text-xs text-gray-500">
                                      {new Date(
                                        reviewComment.created_at
                                      ).toLocaleDateString("en-US")}
                                    </span>

                                    {reviewComment.updated_at !==
                                      reviewComment.created_at && (
                                      <span className="text-xs text-gray-500">
                                        Edited
                                      </span>
                                    )}
                                  </div>

                                  {isEditing ? (
                                    <div>
                                      <textarea
                                        value={editingCommentContent}
                                        onChange={(event) =>
                                          setEditingCommentContent(
                                            event.target.value
                                          )
                                        }
                                        rows={3}
                                        className="w-full bg-[#171322] border border-purple-800 rounded-lg p-3 text-sm mb-3"
                                      />

                                      <div className="flex gap-3 text-sm">
                                        <button
                                          type="button"
                                          disabled={saving}
                                          onClick={() =>
                                            saveEditedComment(
                                              reviewComment.id
                                            )
                                          }
                                          className="text-purple-300 hover:text-white disabled:opacity-50"
                                        >
                                          Save
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingComment(null);
                                            setEditingCommentContent("");
                                          }}
                                          className="text-gray-400 hover:text-white"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="text-sm text-gray-300 whitespace-pre-wrap break-words">
                                      {reviewComment.content}
                                    </p>
                                  )}

                                  {reviewComment.user_id === userId &&
                                    !isEditing && (
                                      <div className="flex gap-4 mt-3 text-xs">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingComment(
                                              reviewComment.id
                                            );
                                            setEditingCommentContent(
                                              reviewComment.content
                                            );
                                          }}
                                          className="text-purple-300 hover:text-white"
                                        >
                                          Edit
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            deleteReviewComment(
                                              reviewComment.id
                                            )
                                          }
                                          className="text-red-400 hover:text-red-300"
                                        >
                                          Delete
                                        </button>
                                      </div>
                                    )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {userId ? (
                        <form
                          onSubmit={(event) =>
                            submitReviewComment(event, review.id)
                          }
                          className="flex flex-col sm:flex-row gap-3"
                        >
                          <textarea
                            value={commentDrafts[review.id] ?? ""}
                            onChange={(event) =>
                              setCommentDrafts((previous) => ({
                                ...previous,
                                [review.id]: event.target.value,
                              }))
                            }
                            placeholder="Write a comment..."
                            rows={2}
                            className="flex-1 min-w-0 bg-[#090810] border border-purple-900 rounded-xl p-3 text-sm focus:outline-none focus:border-purple-500"
                          />

                          <button
                            type="submit"
                            disabled={
                              saving ||
                              !(commentDrafts[review.id] ?? "").trim()
                            }
                            className="self-end sm:self-auto bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl px-5 py-3 text-sm font-semibold transition-colors"
                          >
                            Reply
                          </button>
                        </form>
                      ) : (
                        <p className="text-xs text-gray-500">
                          Sign in to join the discussion.
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {showRemoveConfirmation && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md px-4 py-8"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !removingFromLibrary
            ) {
              setShowRemoveConfirmation(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-game-title"
            className="remove-modal-enter relative w-full max-w-md overflow-hidden rounded-3xl border border-red-400/20 bg-[#15111f] shadow-[0_25px_100px_rgba(0,0,0,0.65)]"
          >
            <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(239,68,68,0.12),transparent_60%)]" />

            <div className="relative px-7 pt-8 pb-7 text-center">
              <div className="mx-auto mb-6 relative w-24 h-24 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border border-red-400/20 bg-red-500/5" />
                <div className="absolute inset-2 rounded-full border border-dashed border-red-400/30 rotate-12" />
                <div className="absolute inset-4 rounded-2xl bg-gradient-to-br from-red-500/20 to-red-950/30 border border-red-400/30 flex items-center justify-center shadow-[0_0_35px_rgba(239,68,68,0.12)]">
                  <svg
                    viewBox="0 0 64 64"
                    className="w-12 h-12 text-red-300"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M17 20H47L44.5 52H19.5L17 20Z"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M13 16H51M25 16V11H39V16"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M26 27V44M38 27V44"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M10 54L54 10"
                      stroke="#fca5a5"
                      strokeWidth="3"
                      strokeLinecap="round"
                      opacity="0.9"
                    />
                  </svg>
                </div>
                <span className="absolute -top-1 right-2 w-2 h-2 rounded-full bg-red-300 shadow-[0_0_12px_rgba(252,165,165,0.9)]" />
                <span className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-red-400/70" />
              </div>

              <p className="text-[10px] uppercase tracking-[0.3em] text-red-300/70 mb-3">
                Infinite Vault · Library
              </p>

              <h2
                id="remove-game-title"
                className="text-2xl font-bold text-white mb-3"
              >
                Remove this game?
              </h2>

              <p className="text-sm text-gray-400 leading-relaxed mb-2">
                Are you sure you want to remove
              </p>

              <p className="text-base font-semibold text-white mb-3 break-words">
                {game.name}
              </p>

              <p className="text-xs text-gray-500 leading-relaxed mb-7">
                This game will be removed from your personal library.
                Your public reviews and discussions will remain.
              </p>

              {message && (
                <p className="text-sm text-red-300 mb-4">
                  {message}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={removingFromLibrary}
                  onClick={() => setShowRemoveConfirmation(false)}
                  className="rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-50 px-4 py-3 text-sm font-semibold text-gray-300 transition-colors"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={removingFromLibrary}
                  onClick={removeFromLibrary}
                  className="rounded-xl border border-red-400/30 bg-red-600 hover:bg-red-500 disabled:opacity-50 px-4 py-3 text-sm font-semibold text-white shadow-[0_0_25px_rgba(220,38,38,0.15)] transition-all"
                >
                  {removingFromLibrary ? (
                    <span className="inline-flex items-center justify-center gap-2">
                      <svg
                        className="w-4 h-4 animate-spin"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <circle
                          cx="12"
                          cy="12"
                          r="9"
                          stroke="currentColor"
                          strokeWidth="3"
                          opacity="0.25"
                        />
                        <path
                          d="M21 12a9 9 0 0 0-9-9"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </svg>
                      Removing...
                    </span>
                  ) : (
                    "Remove game"
                  )}
                </button>
              </div>
            </div>

            <div className="h-1 w-full bg-gradient-to-r from-transparent via-red-500/50 to-transparent" />
          </div>
        </div>
      )}
    </main>
  );
}