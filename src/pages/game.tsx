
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
  const igdbRating = game.total_rating != null
    ? game.total_rating / 10
    : null;

  const igdbRatingColor =
    igdbRating !== null && (igdbRating <= 5 || igdbRating > 9)
      ? "text-[#d8ba82]"
      : "text-purple-300";

  return (
    <main className="vault-page min-h-screen bg-[#090810] text-white">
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

        .vault-page {
          --vault-gold: #c6a568;
          --vault-gold-light: #e8d5a5;
          --vault-purple: #7652a8;
          --vault-purple-light: #b99adf;
        }

        .vault-page [class*="border-purple-"],
        .vault-page [class*="border-violet-"] {
          border-color: rgba(198, 165, 104, 0.32);
        }

        .vault-page [class*="hover:border-purple-"]:hover,
        .vault-page [class*="hover:border-violet-"]:hover {
          border-color: rgba(232, 213, 165, 0.75);
        }

        .vault-page input:focus,
        .vault-page select:focus,
        .vault-page textarea:focus {
          border-color: var(--vault-gold) !important;
          box-shadow: 0 0 0 3px rgba(198, 165, 104, 0.10);
        }

        .vault-page .review-panel {
          background:
            radial-gradient(ellipse at top left, rgba(118, 82, 168, 0.14), transparent 48%),
            linear-gradient(145deg, #191326 0%, #120e1b 55%, #0d0b12 100%);
          border: 1px solid rgba(198, 165, 104, 0.30);
          box-shadow:
            0 18px 55px rgba(0, 0, 0, 0.22),
            inset 0 1px 0 rgba(232, 213, 165, 0.04);
        }

        .vault-page .review-card {
          background:
            linear-gradient(145deg, rgba(31, 23, 43, 0.97), rgba(15, 12, 21, 0.98));
          border: 1px solid rgba(198, 165, 104, 0.22);
          box-shadow: 0 12px 35px rgba(0, 0, 0, 0.18);
          transition: border-color 220ms ease, box-shadow 220ms ease, transform 220ms ease;
        }

        .vault-page .review-card:hover {
          border-color: rgba(232, 213, 165, 0.58);
          box-shadow:
            0 16px 42px rgba(0, 0, 0, 0.28),
            0 0 24px rgba(118, 82, 168, 0.09);
        }

        .vault-page .review-input {
          background: #090810;
          border: 1px solid rgba(198, 165, 104, 0.28);
          color: #f5f0e8;
          transition: border-color 180ms ease, box-shadow 180ms ease;
        }

        .vault-page .review-input::placeholder {
          color: rgba(190, 184, 201, 0.42);
        }

        .vault-page .review-input:focus {
          outline: none;
          border-color: #c6a568;
          box-shadow: 0 0 0 3px rgba(198, 165, 104, 0.10);
        }

        .vault-page .review-gold-button {
          background: linear-gradient(135deg, #d9bd83, #b58d4e);
          color: #100d14;
          box-shadow: 0 5px 18px rgba(198, 165, 104, 0.13);
          transition: transform 180ms ease, box-shadow 180ms ease, filter 180ms ease;
        }

        .vault-page .review-gold-button:hover:not(:disabled) {
          filter: brightness(1.08);
          transform: translateY(-1px);
          box-shadow: 0 8px 24px rgba(198, 165, 104, 0.22);
        }

        .vault-page .review-gold-button:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .vault-page .review-purple-button {
          background: rgba(118, 82, 168, 0.18);
          border: 1px solid rgba(198, 165, 104, 0.30);
          color: #d7c3f1;
          transition: background 180ms ease, border-color 180ms ease;
        }

        .vault-page .review-purple-button:hover:not(:disabled) {
          background: rgba(118, 82, 168, 0.30);
          border-color: rgba(232, 213, 165, 0.65);
        }

        .vault-page .review-divider {
          border-color: rgba(198, 165, 104, 0.18);
        }

        .vault-page .vault-private-panel {
          background:
            radial-gradient(ellipse at top left, rgba(118, 82, 168, 0.16), transparent 55%),
            linear-gradient(145deg, #1b1427 0%, #15101f 60%, #100d18 100%);
          border: 1px solid rgba(198, 165, 104, 0.38);
          box-shadow:
            0 18px 50px rgba(0, 0, 0, 0.25),
            inset 0 1px 0 rgba(232, 213, 165, 0.05);
        }

        .vault-page .vault-statistics-panel {
          border-color: rgba(198, 165, 104, 0.32);
          background:
            radial-gradient(ellipse at center, rgba(118, 82, 168, 0.18), transparent 68%),
            linear-gradient(145deg, #171122, #0e0b16);
          box-shadow:
            inset 0 1px 0 rgba(232, 213, 165, 0.04),
            0 18px 50px rgba(0, 0, 0, 0.22);
        }

        .vault-page .vault-library-button {
          border-color: rgba(198, 165, 104, 0.42);
          background: rgba(118, 82, 168, 0.18);
          color: #e0d0f5;
          box-shadow: inset 0 1px 0 rgba(232, 213, 165, 0.04);
        }

        .vault-page .vault-library-button:hover {
          border-color: rgba(232, 213, 165, 0.85);
          background: rgba(118, 82, 168, 0.30);
          color: #f3e7d0;
          box-shadow: 0 0 22px rgba(198, 165, 104, 0.10);
        }

        .vault-page .vault-add-button {
          border: 1px solid rgba(198, 165, 104, 0.48);
          background: linear-gradient(135deg, #7652a8, #503675);
          color: #f5edff;
          box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22);
        }

        .vault-page .vault-add-button:hover:not(:disabled) {
          border-color: rgba(232, 213, 165, 0.85);
          background: linear-gradient(135deg, #8965b8, #624486);
          box-shadow: 0 8px 24px rgba(198, 165, 104, 0.12);
        }

        /*
         * Mobile game header:
         * stretch both columns to the same height and push the
         * left-side library actions to the bottom, level with IGDB.
         */
        @media (max-width: 640px) {
          .vault-page .game-header {
            align-items: stretch;
          }

          .vault-page .game-header-cover-column {
            display: flex;
            flex-direction: column;
            min-height: 100%;
          }

          .vault-page .game-header-library-actions {
            margin-top: auto;
            padding-top: 12px;
          }

          .vault-page .review-card:hover {
            transform: none;
          }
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

          .review-card,
          .review-gold-button,
          .review-purple-button {
            transition: none !important;
          }
        }
      `}</style>

      <div className="max-w-6xl mx-auto px-5 py-10">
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

        {/* Game header */}
        <section className="game-header grid grid-cols-[150px_minmax(0,1fr)] sm:grid-cols-[170px_minmax(0,1fr)] md:grid-cols-[280px_minmax(0,1fr)] gap-4 sm:gap-6 md:gap-8 mt-6 md:mt-8 items-stretch md:items-start">
          <div className="game-header-cover-column min-w-0">
            {cover && (
              <img
                src={cover}
                alt={game.name}
                className="w-full aspect-[3/4] object-cover rounded-xl md:rounded-2xl border border-[#c6a568]/30 shadow-2xl shadow-purple-950/40"
              />
            )}

            {isInLibrary ? (
              <div className="game-header-library-actions grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 mt-3 sm:mt-5">
                <Link
                  to="/library"
                  className="vault-library-button min-w-0 flex items-center justify-center gap-2 rounded-xl border px-2 sm:px-3 py-2 sm:py-3 text-center text-xs sm:text-sm font-semibold transition-all duration-200"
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
                  className="min-w-0 flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 hover:border-red-400/60 px-2 sm:px-3 py-2 sm:py-3 text-center text-xs sm:text-sm font-semibold text-red-300 transition-all duration-200"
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
              <div className="game-header-library-actions">
                <button
                  onClick={addToLibrary}
                  disabled={saving}
                  className="vault-add-button w-full mt-3 sm:mt-5 rounded-xl disabled:opacity-50 px-2 sm:px-5 py-2 sm:py-3 text-xs sm:text-base font-semibold transition-all duration-200"
                >
                  {saving ? "Adding..." : "＋ Add to my library"}
                </button>

                <Link
                  to="/library"
                  className="block text-center mt-2 sm:mt-3 text-xs sm:text-base text-purple-300 hover:text-[#e8d5a5] transition-colors"
                >
                  View my library →
                </Link>
              </div>
            )}
          </div>

          <div className="min-w-0">
            <h1 className="text-xl sm:text-3xl md:text-5xl font-bold mb-2 sm:mb-4 break-words">
              {game.name}
            </h1>

            {game.first_release_date && (
              <p className="text-gray-400 text-xs sm:text-base mb-3 sm:mb-4">
                Release date:{" "}
                {new Date(
                  game.first_release_date * 1000
                ).toLocaleDateString("en-US")}
              </p>
            )}

            <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-3 sm:mb-5">
              {game.genres?.map((genre) => (
                <span
                  key={genre.name}
                  className="bg-purple-950/80 border border-purple-800 rounded-full px-2 sm:px-3 py-1 text-[10px] sm:text-sm text-purple-100 shadow-[inset_0_1px_0_rgba(232,213,165,0.04)]"
                >
                  {genre.name}
                </span>
              ))}
            </div>

            <h2 className="text-sm sm:text-xl font-semibold mb-2">
              Platforms
            </h2>

            <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-3 sm:mb-6">
              {game.platforms?.map((platform) => (
                <span
                  key={platform.name}
                  className="bg-white/[0.06] border border-[#c6a568]/20 rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-sm text-gray-300"
                >
                  {platform.name}
                </span>
              ))}
            </div>

            {igdbRating !== null && (
              <div className="mb-0 sm:mb-4">
                <p className="text-gray-400 text-xs sm:text-sm">
                  IGDB Rating
                </p>
                <p className={`text-2xl sm:text-3xl font-bold ${igdbRatingColor}`}>
                  {igdbRating.toFixed(1)}/10
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Description */}
        <section className="mt-6 sm:mt-8">
          <h2 className="text-xl font-semibold mb-2">
            Description
          </h2>

          <p className="text-gray-300 text-sm sm:text-base leading-relaxed">
            {game.summary || "No description available."}
          </p>
        </section>

        {/* Trailer */}
        {trailer && (
          <section className="mt-10 sm:mt-14">
            <h2 className="text-2xl font-bold mb-5">
              Trailer
            </h2>

            <div className="aspect-video overflow-hidden rounded-2xl border border-[#c6a568]/30 shadow-[0_12px_40px_rgba(0,0,0,0.25)]">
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
              className="vault-private-panel rounded-2xl p-5 md:p-6"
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
                className="w-full rounded-xl bg-[#7652a8] hover:bg-[#8965b8] border border-[#c6a568]/50 hover:border-[#e8d5a5]/80 disabled:opacity-50 text-white px-5 py-3 font-bold transition-all shadow-[0_5px_18px_rgba(0,0,0,0.18)]"
              >
                {savingPrivate
                  ? "Saving..."
                  : "Save Private Details"}
              </button>
            </form>

            <div className="vault-statistics-panel relative min-h-[480px] overflow-hidden rounded-2xl border flex items-center justify-center">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.18),transparent_65%)]" />

              <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-purple-700/10 blur-3xl vault-glow" />
              <div className="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-[#c6a568]/10 blur-3xl vault-glow" />

              <div className="absolute top-5 left-0 right-0 text-center z-20">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#d8ba82]/70">
                  Click the vault to view your statistics
                </p>
              </div>

              <div className="relative w-72 h-72 max-w-[85%] flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border border-[#c6a568]/20 vault-pulse" />

                <div className="absolute inset-4 rounded-full border border-dashed border-[#c6a568]/25 vault-orbit" />

                <div className="absolute inset-9 rounded-full border border-[#c6a568]/35 vault-orbit-reverse">
                  <span className="absolute -top-1 left-1/2 w-2 h-2 rounded-full bg-[#e8d5a5] shadow-[0_0_14px_rgba(232,213,165,0.9)]" />
                </div>

                <div className="absolute inset-16 rounded-full border border-purple-300/25 vault-orbit">
                  <span className="absolute top-1/2 -right-1 w-2 h-2 rounded-full bg-[#d8ba82] shadow-[0_0_14px_rgba(198,165,104,0.9)]" />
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
                  className="relative z-10 w-24 h-24 rounded-3xl border border-[#c6a568]/55 bg-gradient-to-br from-[#302344] to-[#100d1c] shadow-[0_0_45px_rgba(139,92,246,0.22)] flex items-center justify-center vault-pulse cursor-pointer transition-all duration-300 hover:border-[#e8d5a5] hover:shadow-[0_0_65px_rgba(198,165,104,0.4)] hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d5a5] focus-visible:ring-offset-4 focus-visible:ring-offset-[#100d1c]"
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

                <span className="absolute top-8 left-10 w-1.5 h-1.5 rounded-full bg-[#d8ba82] vault-float pointer-events-none" />
                <span className="absolute bottom-12 right-8 w-2 h-2 rounded-full bg-[#d8ba82] vault-float pointer-events-none" style={{ animationDelay: "1s" }} />
                <span className="absolute top-16 right-5 w-1 h-1 rounded-full bg-purple-200 vault-float pointer-events-none" style={{ animationDelay: "2s" }} />
                <span className="absolute bottom-7 left-16 w-1.5 h-1.5 rounded-full bg-[#d8ba82] vault-float pointer-events-none" style={{ animationDelay: "0.5s" }} />
                <span className="absolute top-1/2 left-0 w-1 h-1 rounded-full bg-[#d8ba82] vault-float pointer-events-none" style={{ animationDelay: "1.5s" }} />
              </div>

              <div className="absolute bottom-8 left-0 right-0 text-center">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#c6a568] shadow-[0_0_8px_rgba(198,165,104,0.8)]" />
                  <p className="text-[10px] uppercase tracking-[0.35em] text-[#c6a568]/90">
                    Infinite Vault
                  </p>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#c6a568] shadow-[0_0_8px_rgba(198,165,104,0.8)]" />
                </div>
                <p className="text-xs text-purple-200/50 tracking-[0.2em] uppercase">
                  Your gaming universe
                </p>
              </div>

              <div className="absolute top-5 left-5 w-8 h-8 border-t border-l border-[#c6a568]/40 rounded-tl-lg" />
              <div className="absolute top-5 right-5 w-8 h-8 border-t border-r border-[#c6a568]/40 rounded-tr-lg" />
              <div className="absolute bottom-5 left-5 w-8 h-8 border-b border-l border-[#c6a568]/40 rounded-bl-lg" />
              <div className="absolute bottom-5 right-5 w-8 h-8 border-b border-r border-[#c6a568]/40 rounded-br-lg" />
            </div>
          </section>
        )}

        {/* PLAYER REVIEWS */}
        <section className="mt-14 sm:mt-16">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-7">
            <div>
              <p className="text-[10px] sm:text-xs uppercase tracking-[0.3em] text-[#c6a568] mb-2">
                The community
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Player Reviews
              </h2>
              <p className="text-sm text-gray-500 mt-2">
                Opinions and ratings from the Infinite Vault community.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-purple-200/70">
              <span className="w-2 h-2 rounded-full bg-[#c6a568] shadow-[0_0_10px_rgba(198,165,104,0.6)]" />
              Community opinions
            </div>
          </div>

          {reviews.length > 0 && (
            <div className="review-panel relative overflow-hidden rounded-2xl sm:rounded-3xl p-5 sm:p-7 mb-8">
              <div className="absolute -top-20 -right-12 w-56 h-56 rounded-full bg-purple-600/10 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 left-1/4 w-64 h-40 rounded-full bg-[#c6a568]/5 blur-3xl pointer-events-none" />

              <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
                <div>
                  <p className="text-xs uppercase tracking-[0.22em] text-[#c6a568]/80">
                    Community score
                  </p>
                  <p className="text-sm text-gray-400 mt-2">
                    Average member rating
                  </p>

                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-5xl sm:text-6xl font-bold tracking-tight text-[#ead7a6]">
                      {average.toFixed(1)}
                    </span>
                    <span className="text-lg text-[#c6a568]/70 font-medium">
                      /10
                    </span>
                  </div>
                </div>

                <div className="sm:text-right">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#c6a568]/30 bg-black/20 px-4 py-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#c6a568]" />
                    <span className="text-sm text-gray-300">
                      {reviews.length} review{reviews.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-3">
                    Based on community ratings
                  </p>
                </div>
              </div>

              <div className="relative mt-6 h-px bg-gradient-to-r from-[#c6a568]/35 via-purple-500/20 to-transparent" />
            </div>
          )}

          {/* Review form */}
          <div className="mb-10">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl border border-[#c6a568]/35 bg-purple-500/10 flex items-center justify-center text-[#d8ba82]">
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
                </svg>
              </div>

              <div>
                <h3 className="text-lg sm:text-xl font-semibold text-white">
                  {editingReview ? "Edit my review" : "Write a review"}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Share your experience with the community.
                </p>
              </div>
            </div>

            {userId ? (
              <form
                onSubmit={submitReview}
                className="review-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6"
              >
                <div className="grid sm:grid-cols-[180px_minmax(0,1fr)] gap-5 sm:gap-7">
                  <div>
                    <label className="block mb-2 text-xs font-semibold uppercase tracking-[0.13em] text-[#c6a568]">
                      Your rating
                    </label>

                    <div className="relative">
                      <select
                        value={rating}
                        onChange={(event) =>
                          setRating(Number(event.target.value))
                        }
                        className="review-input appearance-none rounded-xl p-3 pr-10 w-full text-sm"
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

                      <svg
                        viewBox="0 0 24 24"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#c6a568] pointer-events-none"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </div>

                    <p className="text-[11px] text-gray-500 mt-2">
                      Give this game a score from 1 to 10.
                    </p>
                  </div>

                  <div>
                    <label className="block mb-2 text-xs font-semibold uppercase tracking-[0.13em] text-[#c6a568]">
                      Your thoughts
                    </label>

                    <textarea
                      value={comment}
                      onChange={(event) =>
                        setComment(event.target.value)
                      }
                      placeholder="What do you think about this game?"
                      rows={4}
                      className="review-input w-full rounded-xl p-3 text-sm resize-y min-h-[112px]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-5 pt-5 border-t review-divider">
                  <p className="text-xs text-gray-500">
                    Your review will be visible to other members.
                  </p>

                  <div className="flex flex-col-reverse sm:flex-row gap-2">
                    {editingReview && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReview(null);
                          setComment("");
                          setRating(10);
                        }}
                        className="rounded-xl border border-[#c6a568]/25 bg-white/[0.03] hover:bg-white/[0.07] px-5 py-3 text-sm font-medium text-gray-300 transition-colors"
                      >
                        Cancel
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={saving}
                      className="review-gold-button rounded-xl px-6 py-3 text-sm font-bold"
                    >
                      {saving
                        ? "Publishing..."
                        : editingReview
                          ? "Save changes"
                          : "Publish review"}
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="review-panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="font-semibold text-white">
                    Join the conversation
                  </p>
                  <p className="text-sm text-gray-400 mt-1">
                    Sign in to share your rating and write a review.
                  </p>
                </div>
                <Link
                  to="/login"
                  className="review-gold-button inline-flex justify-center rounded-xl px-5 py-3 text-sm font-bold"
                >
                  Sign in
                </Link>
              </div>
            )}
          </div>

          {message && (
            <div className="mb-5 rounded-xl border border-[#c6a568]/30 bg-[#c6a568]/[0.06] px-4 py-3 text-sm text-[#ead7a6]">
              {message}
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-xl border border-red-500/20 bg-red-500/[0.06] px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          {/* Member reviews list */}
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-white">
                Member Reviews
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Real opinions from players.
              </p>
            </div>

            <span className="rounded-full border border-[#c6a568]/30 bg-purple-500/[0.10] px-3 py-1.5 text-xs text-purple-200">
              {reviews.length} total
            </span>
          </div>

          {reviews.length === 0 ? (
            <div className="review-panel rounded-2xl sm:rounded-3xl p-7 sm:p-10 text-center">
              <div className="mx-auto w-12 h-12 rounded-2xl border border-[#c6a568]/30 bg-purple-500/[0.08] flex items-center justify-center text-[#c6a568] mb-4">
                <svg
                  viewBox="0 0 24 24"
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M8 10h8M8 14h5" />
                  <path d="M21 11.5a8.5 8.5 0 0 1-12.8 7.3L3 20l1.2-4.2A8.5 8.5 0 1 1 21 11.5Z" />
                </svg>
              </div>
              <p className="text-white font-semibold">
                No reviews yet
              </p>
              <p className="text-sm text-gray-500 mt-2">
                Be the first to share your thoughts about this game.
              </p>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-5 mb-10">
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
                    className="review-card rounded-2xl sm:rounded-3xl p-4 sm:p-6"
                  >
                    <div className="flex justify-between items-start gap-3 sm:gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {review.username ? (
                          <Link
                            to={`/profile/${review.username}`}
                            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden flex-shrink-0 border border-[#c6a568]/45 bg-[#241a30] flex items-center justify-center text-[#ead7a6] font-semibold"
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
                          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden flex-shrink-0 border border-[#c6a568]/45 bg-[#241a30] flex items-center justify-center text-[#ead7a6] font-semibold">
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
                              className="font-semibold text-white hover:text-[#ead7a6] transition-colors break-words"
                            >
                              {reviewerName}
                            </Link>
                          ) : (
                            <p className="font-semibold text-white break-words">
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
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#c6a568]/40 bg-purple-500/[0.10] px-3 py-2 text-lg font-bold text-[#ead7a6] shadow-[0_0_18px_rgba(198,165,104,0.05)]">
                          {review.rating}
                          <span className="text-xs font-medium text-[#c6a568]/70">
                            /10
                          </span>
                        </span>
                      </div>
                    </div>

                    {review.comment && (
                      <div className="mt-5 rounded-xl border border-[#c6a568]/15 bg-black/20 px-4 py-4">
                        <p className="text-gray-300 text-sm sm:text-base leading-relaxed whitespace-pre-wrap break-words">
                          {review.comment}
                        </p>
                      </div>
                    )}

                    {review.user_id === userId && (
                      <div className="flex flex-wrap gap-5 mt-5 pt-4 border-t border-[#c6a568]/15 text-sm">
                        <button
                          onClick={() => startEditing(review)}
                          className="text-[#c6a568] hover:text-[#ead7a6] transition-colors"
                        >
                          Edit review
                        </button>

                        <button
                          onClick={() => deleteReview(review.id)}
                          className="text-red-400/80 hover:text-red-300 transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    )}

                    {/* Discussion */}
                    <div className="mt-6 pt-5 border-t review-divider">
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <h4 className="text-sm font-semibold text-gray-200">
                          Discussion
                        </h4>

                        <span className="text-xs text-gray-500 rounded-full border border-[#c6a568]/15 bg-white/[0.04] px-2.5 py-1">
                          {commentsForReview.length} comment
                          {commentsForReview.length !== 1 ? "s" : ""}
                        </span>
                      </div>

                      {commentsForReview.length > 0 && (
                        <div className="space-y-3 sm:space-y-4 mb-5">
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
                                className="flex gap-2.5 sm:gap-3"
                              >
                                {reviewComment.username ? (
                                  <Link
                                    to={`/profile/${reviewComment.username}`}
                                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#c6a568]/35 bg-[#241a30] flex items-center justify-center text-[#ead7a6] text-xs font-semibold"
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
                                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#c6a568]/35 bg-[#241a30] flex items-center justify-center text-[#ead7a6] text-xs font-semibold">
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

                                <div className="flex-1 min-w-0 bg-[#090810]/75 border border-[#c6a568]/20 rounded-xl p-3 sm:p-4">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-2">
                                    {reviewComment.username ? (
                                      <Link
                                        to={`/profile/${reviewComment.username}`}
                                        className="text-sm font-semibold text-white hover:text-[#ead7a6] transition-colors"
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
                                      <span className="text-[10px] uppercase tracking-wider text-gray-600">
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
                                        className="review-input w-full rounded-lg p-3 text-sm mb-3 resize-y"
                                      />

                                      <div className="flex flex-wrap gap-3 text-sm">
                                        <button
                                          type="button"
                                          disabled={saving}
                                          onClick={() =>
                                            saveEditedComment(
                                              reviewComment.id
                                            )
                                          }
                                          className="text-[#c6a568] hover:text-[#ead7a6] disabled:opacity-50"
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
                                    <p className="text-sm text-gray-300 whitespace-pre-wrap break-words leading-relaxed">
                                      {reviewComment.content}
                                    </p>
                                  )}

                                  {reviewComment.user_id === userId &&
                                    !isEditing && (
                                      <div className="flex gap-4 mt-3 pt-2 border-t border-[#c6a568]/15 text-xs">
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
                                          className="text-[#c6a568] hover:text-[#ead7a6]"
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
                                          className="text-red-400/80 hover:text-red-300"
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
                          className="flex flex-col sm:flex-row gap-2.5 sm:gap-3"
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
                            className="review-input flex-1 min-w-0 rounded-xl p-3 text-sm resize-y"
                          />

                          <button
                            type="submit"
                            disabled={
                              saving ||
                              !(commentDrafts[review.id] ?? "").trim()
                            }
                            className="review-purple-button w-full sm:w-auto sm:self-stretch rounded-xl px-5 py-3 text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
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
