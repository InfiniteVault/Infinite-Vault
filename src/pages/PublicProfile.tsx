
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";

type PublicProfileData = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  bio: string | null;
  created_at: string;
};

type PublicGame = {
  id: string | number;
  title: string;
  cover_url: string | null;
};

type GameLists = {
  completed: PublicGame[];
  playing: PublicGame[];
  backlog: PublicGame[];
};

type Achievement = {
  id: number;
  slug: string;
  name: string;
  description: string;
  icon: string;
  rarity: string;
  requirement_type: string;
  requirement_value: number;
};

type UnlockedAchievement = {
  achievement_id: number;
  unlocked_at: string;
};

type ComparisonGame = PublicGame & {
  your_status: string;
  member_status: string;
};

type ComparisonData = {
  is_friend: boolean;
  common_games: ComparisonGame[];
};

type Friendship = {
  id: number;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted" | "declined";
};

const emptyGames: GameLists = {
  completed: [],
  playing: [],
  backlog: [],
};

export default function PublicProfile() {
  const { username } = useParams();

  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [games, setGames] = useState<GameLists>(emptyGames);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [unlocked, setUnlocked] = useState<UnlockedAchievement[]>([]);
  const [comparison, setComparison] = useState<ComparisonData | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [friendship, setFriendship] = useState<Friendship | null>(null);
  const [friendshipLoading, setFriendshipLoading] = useState(false);
  const [friendshipError, setFriendshipError] = useState("");
  const [loading, setLoading] = useState(true);
  const [gamesError, setGamesError] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      if (!username) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setGamesError("");
      setFriendshipError("");
      setProfile(null);
      setGames(emptyGames);
      setAchievements([]);
      setUnlocked([]);
      setComparison(null);
      setFriendship(null);

      const { data, error: profileError } = await supabase
        .from("profiles")
        .select(
          "id, username, display_name, avatar_url, banner_url, bio, created_at"
        )
        .eq("username", username)
        .eq("is_public", true)
        .maybeSingle();

      if (cancelled) return;

      if (profileError || !data) {
        setError("Profile not found.");
        setLoading(false);
        return;
      }

      setProfile(data);

      const { data: authData } = await supabase.auth.getUser();
      const user = authData.user;

      if (cancelled) return;

      setCurrentUserId(user?.id ?? null);

      const [
        { data: gamesData, error: gamesFetchError },
        { data: achievementData },
        { data: unlockedData },
        { data: comparisonData },
      ] = await Promise.all([
        supabase.rpc("get_public_profile_games", {
          p_username: username,
        }),
        supabase
          .from("achievements")
          .select(
            "id, slug, name, description, icon, rarity, requirement_type, requirement_value"
          )
          .order("requirement_value", { ascending: true }),
        supabase
          .from("user_achievements")
          .select("achievement_id, unlocked_at")
          .eq("user_id", data.id),
        supabase.rpc("get_friend_game_comparison", {
          p_username: username,
        }),
      ]);

      if (cancelled) return;

      if (gamesFetchError) {
        setGamesError("Unable to load this member's game library.");
      } else if (gamesData) {
        setGames({
          completed: gamesData.completed ?? [],
          playing: gamesData.playing ?? [],
          backlog: gamesData.backlog ?? [],
        });
      }

      setAchievements((achievementData ?? []) as Achievement[]);
      setUnlocked((unlockedData ?? []) as UnlockedAchievement[]);

      if (comparisonData && !comparisonData.error) {
        setComparison(comparisonData as ComparisonData);
      }

      if (user && user.id !== data.id) {
        const { data: friendshipRows, error: friendshipFetchError } =
          await supabase
            .from("friendships")
            .select("id, requester_id, addressee_id, status")
            .or(
              `requester_id.eq.${user.id},addressee_id.eq.${user.id}`
            );

        if (cancelled) return;

        if (friendshipFetchError) {
          setFriendshipError("Unable to load friendship status.");
        } else {
          const existingFriendship = (friendshipRows ?? []).find(
            (item: Friendship) =>
              (item.requester_id === user.id &&
                item.addressee_id === data.id) ||
              (item.requester_id === data.id &&
                item.addressee_id === user.id)
          );

          setFriendship(existingFriendship ?? null);
        }
      }

      setLoading(false);
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [username]);

  async function sendFriendRequest() {
    if (!currentUserId || !profile || friendshipLoading) return;

    setFriendshipLoading(true);
    setFriendshipError("");

    const { data, error: insertError } = await supabase
      .from("friendships")
      .insert({
        requester_id: currentUserId,
        addressee_id: profile.id,
        status: "pending",
      })
      .select("id, requester_id, addressee_id, status")
      .single();

    if (insertError) {
      setFriendshipError(
        insertError.code === "23505"
          ? "A friendship request already exists."
          : insertError.message
      );
    } else if (data) {
      setFriendship(data as Friendship);
    }

    setFriendshipLoading(false);
  }

  async function respondToFriendRequest(
    newStatus: "accepted" | "declined"
  ) {
    if (
      !friendship ||
      !currentUserId ||
      friendship.addressee_id !== currentUserId ||
      friendship.status !== "pending" ||
      friendshipLoading
    ) {
      return;
    }

    setFriendshipLoading(true);
    setFriendshipError("");

    const { data, error: updateError } = await supabase
      .from("friendships")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", friendship.id)
      .select("id, requester_id, addressee_id, status")
      .single();

    if (updateError) {
      setFriendshipError(updateError.message);
    } else if (data) {
      setFriendship(data as Friendship);

      if (newStatus === "accepted") {
        setComparison((previous) =>
          previous
            ? { ...previous, is_friend: true }
            : { is_friend: true, common_games: [] }
        );
      } else {
        setComparison((previous) =>
          previous
            ? { ...previous, is_friend: false, common_games: [] }
            : previous
        );
      }
    }

    setFriendshipLoading(false);
  }

  if (loading) {
    return <section className="block">Loading profile...</section>;
  }

  if (error || !profile) {
    return (
      <section className="block">
        <h2>Profile not found</h2>
        <p>This profile does not exist or is private.</p>
        <Link to="/membres">Discover other members</Link>
      </section>
    );
  }

  const isOwnProfile = currentUserId === profile.id;
  const isIncomingRequest =
    friendship?.status === "pending" &&
    friendship.addressee_id === currentUserId;
  const isOutgoingRequest =
    friendship?.status === "pending" &&
    friendship.requester_id === currentUserId;
  const isFriend = friendship?.status === "accepted";

  const initial = (
    profile.display_name || profile.username
  ).charAt(0).toUpperCase();

  const totalGames =
    games.completed.length +
    games.playing.length +
    games.backlog.length;

  const unlockedIds = new Set(
    unlocked.map((item) => item.achievement_id)
  );

  const unlockedCount = achievements.filter((achievement) =>
    unlockedIds.has(achievement.id)
  ).length;

  function getProgress(achievement: Achievement) {
    const current =
      achievement.requirement_type === "games_completed"
        ? games.completed.length
        : totalGames;

    return Math.min(
      100,
      Math.round((current / achievement.requirement_value) * 100)
    );
  }

  return (
    <div style={containerStyle}>
      <div style={profileCardStyle}>
        <div
          style={{
            height: 230,
            background: profile.banner_url
              ? `linear-gradient(rgba(8,7,11,.2),rgba(8,7,11,.65)), url("${profile.banner_url}") center/cover`
              : "linear-gradient(120deg, #21152e, #100d14 60%, #382a20)",
          }}
        />

        <div style={identityStyle}>
          <div style={avatarStyle}>
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Profile avatar"
                style={imageStyle}
              />
            ) : (
              initial
            )}
          </div>

          <div style={{ paddingTop: 12 }}>
            <h1 style={nameStyle}>
              {profile.display_name || profile.username}
            </h1>

            <p style={{ color: "#c6a568", margin: "5px 0" }}>
              @{profile.username}
            </p>

            <p style={mutedStyle}>
              Member since{" "}
              {new Date(profile.created_at).toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </p>

            {!isOwnProfile && currentUserId && (
              <div style={friendshipButtonsContainerStyle}>
                {isFriend ? (
                  <button
                    type="button"
                    disabled
                    style={friendButtonStyle}
                  >
                    ✓ Friends
                  </button>
                ) : isOutgoingRequest ? (
                  <button
                    type="button"
                    disabled
                    style={pendingButtonStyle}
                  >
                    <span>◷</span> Request Sent
                  </button>
                ) : isIncomingRequest ? (
                  <>
                    <button
                      type="button"
                      onClick={() => respondToFriendRequest("accepted")}
                      disabled={friendshipLoading}
                      style={friendButtonStyle}
                    >
                      {friendshipLoading ? "Please wait..." : "✓ Accept"}
                    </button>

                    <button
                      type="button"
                      onClick={() => respondToFriendRequest("declined")}
                      disabled={friendshipLoading}
                      style={declineButtonStyle}
                    >
                      Decline
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={sendFriendRequest}
                    disabled={friendshipLoading}
                    style={friendButtonStyle}
                  >
                    {friendshipLoading ? "Sending..." : "+ Add Friend"}
                  </button>
                )}
              </div>
            )}

            {friendshipError && (
              <p style={friendshipErrorStyle}>{friendshipError}</p>
            )}
          </div>
        </div>

        <div style={bioStyle}>
          <h2 style={sectionTitle}>About</h2>
          <p style={{ color: "#b9afc2", lineHeight: 1.7 }}>
            {profile.bio || "This member hasn't written a biography yet."}
          </p>
        </div>
      </div>

      <div style={statsCardStyle}>
        <div>
          <strong style={statNumberStyle}>{totalGames}</strong>
          <span style={statLabelStyle}>Games in library</span>
        </div>

        <div>
          <strong style={statNumberStyle}>
            {games.completed.length}
          </strong>
          <span style={statLabelStyle}>Completed</span>
        </div>

        <div>
          <strong style={statNumberStyle}>
            {games.playing.length}
          </strong>
          <span style={statLabelStyle}>Currently playing</span>
        </div>

        <div>
          <strong style={statNumberStyle}>
            {games.backlog.length}
          </strong>
          <span style={statLabelStyle}>Backlog</span>
        </div>
      </div>

      {comparison?.is_friend && (
        <section style={gameSectionStyle}>
          <div style={sectionHeaderStyle}>
            <div>
              <h2 style={sectionTitle}>Your Games in Common</h2>
              <p style={mutedStyle}>
                Games you both have in your libraries
              </p>
            </div>

            <span style={countStyle}>
              {comparison.common_games.length} shared games
            </span>
          </div>

          {comparison.common_games.length === 0 ? (
            <p style={emptyStyle}>
              You don't have any games in common yet.
            </p>
          ) : (
            <div style={gamesGridStyle}>
              {comparison.common_games.map((game) => (
                <Link
                  key={game.id}
                  to={`/game/${game.id}`}
                  style={gameCardStyle}
                >
                  {game.cover_url ? (
                    <img
                      src={game.cover_url}
                      alt={game.title}
                      style={coverStyle}
                      loading="lazy"
                    />
                  ) : (
                    <div style={coverPlaceholderStyle}>
                      No cover available
                    </div>
                  )}

                  <div style={gameTitleStyle}>{game.title}</div>

                  <div style={comparisonStatusStyle}>
                    <span>
                      You: {formatStatus(game.your_status)}
                    </span>
                    <span>
                      Member: {formatStatus(game.member_status)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      <section style={gameSectionStyle}>
        <div style={sectionHeaderStyle}>
          <div>
            <h2 style={sectionTitle}>Achievements</h2>
            <p style={mutedStyle}>
              This member's unlocked achievements
            </p>
          </div>

          <span style={countStyle}>
            {unlockedCount} / {achievements.length} unlocked
          </span>
        </div>

        {achievements.length === 0 ? (
          <p style={emptyStyle}>No achievements available yet.</p>
        ) : (
          <div style={achievementGridStyle}>
            {achievements.map((achievement) => {
              const unlockedAchievement = unlocked.find(
                (item) => item.achievement_id === achievement.id
              );

              const isUnlocked = Boolean(unlockedAchievement);
              const progress = getProgress(achievement);

              return (
                <div
                  key={achievement.id}
                  style={{
                    ...achievementCardStyle,
                    opacity: isUnlocked ? 1 : 0.65,
                    borderColor: isUnlocked
                      ? rarityColor(achievement.rarity)
                      : "rgba(198,165,104,0.15)",
                  }}
                >
                  <div style={achievementTopStyle}>
                    <span style={achievementIconStyle}>
                      {achievement.icon}
                    </span>

                    <span
                      style={{
                        ...rarityStyle,
                        color: rarityColor(achievement.rarity),
                      }}
                    >
                      {achievement.rarity}
                    </span>
                  </div>

                  <h3 style={achievementNameStyle}>
                    {achievement.name}
                  </h3>

                  <p style={achievementDescriptionStyle}>
                    {achievement.description}
                  </p>

                  {isUnlocked ? (
                    <div style={unlockedStyle}>
                      ✓ Unlocked{" "}
                      {new Date(
                        unlockedAchievement!.unlocked_at
                      ).toLocaleDateString("en-US")}
                    </div>
                  ) : (
                    <>
                      <div style={progressTrackStyle}>
                        <div
                          style={{
                            ...progressFillStyle,
                            width: `${progress}%`,
                          }}
                        />
                      </div>

                      <span style={progressTextStyle}>
                        {progress}% progress
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {gamesError && (
        <p style={{ color: "#f08c8c" }}>{gamesError}</p>
      )}

      <GameSection
        title="Completed Games"
        subtitle="Games this member has finished"
        items={games.completed}
      />

      <GameSection
        title="Currently Playing"
        subtitle="Games this member is playing"
        items={games.playing}
      />

      <GameSection
        title="Backlog"
        subtitle="Games waiting to be played"
        items={games.backlog}
      />

      <Link to="/membres" style={backLinkStyle}>
        ← Discover other members
      </Link>
    </div>
  );
}

function formatStatus(status: string) {
  switch (status) {
    case "Terminé":
      return "Completed";
    case "En cours":
      return "Playing";
    case "À faire":
      return "Backlog";
    default:
      return status;
  }
}

function rarityColor(rarity: string) {
  switch (rarity) {
    case "Rare":
      return "#60a5fa";
    case "Epic":
      return "#b084f5";
    case "Legendary":
      return "#c6a568";
    default:
      return "#aaa0b5";
  }
}

function GameSection({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle: string;
  items: PublicGame[];
}) {
  return (
    <section style={gameSectionStyle}>
      <div style={sectionHeaderStyle}>
        <div>
          <h2 style={sectionTitle}>{title}</h2>
          <p style={mutedStyle}>{subtitle}</p>
        </div>

        <span style={countStyle}>{items.length} games</span>
      </div>

      {items.length === 0 ? (
        <p style={emptyStyle}>No games in this category yet.</p>
      ) : (
        <div style={gamesGridStyle}>
          {items.map((game) => (
            <Link
              key={game.id}
              to={`/game/${game.id}`}
              style={gameCardStyle}
            >
              {game.cover_url ? (
                <img
                  src={game.cover_url}
                  alt={game.title}
                  style={coverStyle}
                  loading="lazy"
                />
              ) : (
                <div style={coverPlaceholderStyle}>
                  No cover available
                </div>
              )}

              <div style={gameTitleStyle}>{game.title}</div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

const containerStyle: React.CSSProperties = {
  maxWidth: 1050,
  margin: "50px auto",
  padding: "0 22px 60px",
  color: "#eee8f5",
};

const profileCardStyle: React.CSSProperties = {
  background: "#100d14",
  border: "1px solid rgba(198,165,104,0.25)",
  borderRadius: 12,
  overflow: "hidden",
};

const identityStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 22,
  flexWrap: "wrap",
  padding: "0 30px 25px",
};

const avatarStyle: React.CSSProperties = {
  width: 110,
  height: 110,
  marginTop: -50,
  border: "4px solid #100d14",
  borderRadius: "50%",
  background: "#241a30",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
  color: "#ead7a6",
  fontSize: 36,
  flexShrink: 0,
};

const imageStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

const nameStyle: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: 27,
  fontWeight: 500,
  margin: 0,
};

const mutedStyle: React.CSSProperties = {
  color: "#8f8499",
  fontSize: 13,
};

const bioStyle: React.CSSProperties = {
  borderTop: "1px solid rgba(198,165,104,0.15)",
  padding: "25px 30px",
};

const sectionTitle: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: 19,
  fontWeight: 500,
  margin: 0,
};

const statsCardStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
  gap: 15,
  padding: 22,
  marginTop: 22,
  background: "#100d14",
  border: "1px solid rgba(198,165,104,0.2)",
  borderRadius: 10,
};

const statNumberStyle: React.CSSProperties = {
  display: "block",
  color: "#c6a568",
  fontSize: 25,
  fontWeight: 600,
};

const statLabelStyle: React.CSSProperties = {
  display: "block",
  color: "#9b91a6",
  fontSize: 12,
  marginTop: 5,
};

const friendshipButtonsContainerStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  flexWrap: "wrap",
  marginTop: 13,
};

const friendButtonStyle: React.CSSProperties = {
  border: "1px solid rgba(198,165,104,0.6)",
  borderRadius: 7,
  padding: "10px 17px",
  background: "#c6a568",
  color: "#100d14",
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
};

const pendingButtonStyle: React.CSSProperties = {
  border: "1px solid rgba(198,165,104,0.35)",
  borderRadius: 7,
  padding: "10px 17px",
  background: "rgba(198,165,104,0.08)",
  color: "#c6a568",
  fontSize: 12,
  fontWeight: 600,
  cursor: "default",
};

const declineButtonStyle: React.CSSProperties = {
  border: "1px solid rgba(240,140,140,0.4)",
  borderRadius: 7,
  padding: "10px 17px",
  background: "rgba(240,140,140,0.08)",
  color: "#f08c8c",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
};

const friendshipErrorStyle: React.CSSProperties = {
  color: "#f08c8c",
  fontSize: 12,
  marginTop: 9,
};

const gameSectionStyle: React.CSSProperties = {
  marginTop: 35,
};

const sectionHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 15,
  marginBottom: 18,
};

const countStyle: React.CSSProperties = {
  color: "#c6a568",
  fontSize: 12,
};

const emptyStyle: React.CSSProperties = {
  color: "#8f8499",
  padding: 22,
  background: "#100d14",
  border: "1px solid rgba(198,165,104,0.15)",
  borderRadius: 8,
};

const achievementGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
  gap: 15,
};

const achievementCardStyle: React.CSSProperties = {
  background: "#100d14",
  border: "1px solid",
  borderRadius: 10,
  padding: 18,
  minWidth: 0,
};

const achievementTopStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
};

const achievementIconStyle: React.CSSProperties = {
  fontSize: 29,
};

const rarityStyle: React.CSSProperties = {
  fontSize: 10,
  textTransform: "uppercase",
  letterSpacing: 1,
  fontWeight: 700,
};

const achievementNameStyle: React.CSSProperties = {
  fontSize: 15,
  margin: "15px 0 7px",
  color: "#eee8f5",
};

const achievementDescriptionStyle: React.CSSProperties = {
  fontSize: 12,
  color: "#9b91a6",
  lineHeight: 1.5,
  minHeight: 36,
};

const unlockedStyle: React.CSSProperties = {
  marginTop: 14,
  fontSize: 11,
  color: "#c6a568",
};

const progressTrackStyle: React.CSSProperties = {
  height: 5,
  background: "#29212f",
  borderRadius: 10,
  overflow: "hidden",
  marginTop: 16,
};

const progressFillStyle: React.CSSProperties = {
  height: "100%",
  background: "#8b5cf6",
  borderRadius: 10,
};

const progressTextStyle: React.CSSProperties = {
  display: "block",
  fontSize: 10,
  color: "#8f8499",
  marginTop: 7,
};

const gamesGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(145px, 1fr))",
  gap: 18,
};

const gameCardStyle: React.CSSProperties = {
  display: "block",
  color: "#eee8f5",
  textDecoration: "none",
  minWidth: 0,
};

const coverStyle: React.CSSProperties = {
  width: "100%",
  aspectRatio: "3 / 4",
  objectFit: "cover",
  borderRadius: 8,
  border: "1px solid rgba(198,165,104,0.2)",
  background: "#100d14",
};

const coverPlaceholderStyle: React.CSSProperties = {
  width: "100%",
  aspectRatio: "3 / 4",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  color: "#8f8499",
  background: "#21152e",
  borderRadius: 8,
};

const gameTitleStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  marginTop: 9,
  lineHeight: 1.4,
};

const comparisonStatusStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 5,
  marginTop: 9,
  padding: "9px 10px",
  background: "#17111f",
  border: "1px solid rgba(198,165,104,0.15)",
  borderRadius: 7,
  color: "#b9afc2",
  fontSize: 10,
};

const backLinkStyle: React.CSSProperties = {
  display: "inline-block",
  marginTop: 30,
  color: "#c6a568",
  textDecoration: "none",
};
