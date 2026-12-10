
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
  equipped_title: string | null;
  equipped_avatar_frame: string | null;
};

type PublicReward = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  reward_type: "title" | "avatar_frame";
  rarity: "Common" | "Rare" | "Epic" | "Legendary";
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

function getRewardClass(slug: string) {
  return slug.replace(/[^a-z0-9_-]/gi, "-").toLowerCase();
}

function getRarityClass(rarity: string) {
  return rarity.toLowerCase();
}

function getRewardSymbol(slug: string) {
  const symbols: Record<string, string> = {
    the_initiate: "✧",
    gilded_entry: "♛",
    the_curator: "◆",
    obsidian_crest: "◈",
    infinite_collector: "✦",
    the_finisher: "⚔",
    royal_insignia: "♜",
    the_veteran: "⚜",
    eternal_vault: "✺",
  };

  return symbols[slug] || "✦";
}

export default function PublicProfile() {
  const { username } = useParams();

  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [games, setGames] = useState<GameLists>(emptyGames);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [unlocked, setUnlocked] = useState<UnlockedAchievement[]>([]);
  const [rewards, setRewards] = useState<PublicReward[]>([]);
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
      setRewards([]);
      setComparison(null);
      setFriendship(null);

      const { data, error: profileError } = await supabase
        .from("profiles")
        .select(
          "id, username, display_name, avatar_url, banner_url, bio, created_at, equipped_title, equipped_avatar_frame"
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

      setProfile(data as PublicProfileData);

      const { data: authData } = await supabase.auth.getUser();
      const user = authData.user;

      if (cancelled) return;

      setCurrentUserId(user?.id ?? null);

      const [
        { data: gamesData, error: gamesFetchError },
        { data: achievementData },
        { data: unlockedData },
        { data: comparisonData },
        { data: rewardData },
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
        supabase
          .from("rewards")
          .select("id, slug, name, description, reward_type, rarity"),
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
      setRewards((rewardData ?? []) as PublicReward[]);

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
    return (
      <section className="public-profile-loading">
        <span className="loading-star">✦</span>
        <p>Loading profile...</p>
        <PublicProfileStyles />
      </section>
    );
  }

  if (error || !profile) {
    return (
      <section className="block">
        <h2>Profile not found</h2>
        <p>This profile does not exist or is private.</p>
        <Link to="/membres">Discover other members</Link>
        <PublicProfileStyles />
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

  const equippedTitle = rewards.find(
    (reward) =>
      reward.reward_type === "title" &&
      reward.slug === profile.equipped_title
  );

  const equippedFrame = rewards.find(
    (reward) =>
      reward.reward_type === "avatar_frame" &&
      reward.slug === profile.equipped_avatar_frame
  );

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

  const frameClass = equippedFrame
    ? `public-frame-${getRewardClass(equippedFrame.slug)} public-frame-${getRarityClass(equippedFrame.rarity)}`
    : "public-frame-default";

  const titleClass = equippedTitle
    ? `public-title-${getRewardClass(equippedTitle.slug)} public-title-${getRarityClass(equippedTitle.rarity)}`
    : "";

  return (
    <div style={containerStyle}>
      <PublicProfileStyles />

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
          <div className={`public-avatar-frame ${frameClass}`}>
            <div className="public-avatar-decoration">
              <span className="avatar-spark avatar-spark-one">✦</span>
              <span className="avatar-spark avatar-spark-two">✧</span>
              <span className="avatar-spark avatar-spark-three">✦</span>
            </div>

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
          </div>

          <div className="public-profile-identity">
            <h1 style={nameStyle}>
              {profile.display_name || profile.username}
            </h1>

            <p className="public-profile-username">
              @{profile.username}
            </p>

            {equippedTitle ? (
              <div className={`public-equipped-title ${titleClass}`}>
                <span className="equipped-title-symbol">
                  {getRewardSymbol(equippedTitle.slug)}
                </span>
                <span>{equippedTitle.name}</span>
                <span className="equipped-title-symbol">
                  {getRewardSymbol(equippedTitle.slug)}
                </span>
              </div>
            ) : (
              <div className="public-no-title">
                No title equipped
              </div>
            )}

            <p style={mutedStyle}>
              Member since{" "}
              {new Date(profile.created_at).toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </p>

            {equippedFrame && (
              <div className="public-frame-label">
                <span>✦</span>
                {equippedFrame.name}
                <span className="frame-rarity-label">
                  {equippedFrame.rarity}
                </span>
              </div>
            )}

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

function PublicProfileStyles() {
  return (
    <style>{`
      .public-profile-identity {
        min-width: 220px;
        flex: 1;
        padding-top: 12px;
      }

      .public-profile-username {
        color: #c6a568;
        margin: 5px 0 9px;
        font-size: 13px;
      }

      .public-avatar-frame {
        width: 124px;
        height: 124px;
        margin-top: -58px;
        flex-shrink: 0;
        position: relative;
        display: grid;
        place-items: center;
        border-radius: 50%;
        padding: 7px;
        z-index: 2;
        isolation: isolate;
        background: conic-gradient(
          from 0deg,
          #72502d,
          #f5dfaa,
          #9a713c,
          #fff0c4,
          #72502d
        );
        box-shadow:
          0 0 18px rgba(198,165,104,.4),
          0 0 38px rgba(198,165,104,.13);
        animation: public-frame-breathe 3s ease-in-out infinite;
      }

      .public-avatar-frame::before {
        content: "";
        position: absolute;
        inset: -5px;
        border-radius: inherit;
        border: 1px solid rgba(232,213,165,.55);
        opacity: .8;
        animation: public-frame-rotate 12s linear infinite;
        pointer-events: none;
      }

      .public-avatar-frame::after {
        content: "";
        position: absolute;
        inset: -10px;
        border-radius: inherit;
        border: 1px dashed rgba(198,165,104,.38);
        animation: public-frame-rotate 22s linear infinite reverse;
        pointer-events: none;
      }

      .public-avatar-decoration {
        position: absolute;
        inset: -14px;
        pointer-events: none;
        z-index: 4;
      }

      .avatar-spark {
        position: absolute;
        color: #f5dfa9;
        font-size: 13px;
        text-shadow: 0 0 9px currentColor;
        animation: public-spark-float 2.8s ease-in-out infinite;
      }

      .avatar-spark-one {
        top: 5px;
        right: 12px;
      }

      .avatar-spark-two {
        bottom: 12px;
        left: 3px;
        animation-delay: .8s;
      }

      .avatar-spark-three {
        top: 50%;
        right: -9px;
        animation-delay: 1.5s;
      }

      .public-avatar-frame > div[style] {
        position: relative;
        z-index: 2;
      }

      .public-frame-default {
        background: linear-gradient(135deg, #51475b, #17121e, #716078);
        box-shadow: 0 0 14px rgba(150,130,170,.18);
        animation: none;
      }

      .public-frame-default::before {
        border-color: rgba(180,165,190,.35);
      }

      .public-frame-default::after {
        border-color: rgba(180,165,190,.2);
      }

      .public-frame-gilded-entry {
        background: conic-gradient(
          from 0deg,
          #65451f,
          #ffe5a0,
          #a87832,
          #fff1bd,
          #65451f
        );
        box-shadow: 0 0 22px rgba(218,175,91,.5);
      }

      .public-frame-obsidian-crest {
        background: conic-gradient(
          from 0deg,
          #08090d,
          #aeb8c9,
          #292d3a,
          #f2f4ff,
          #08090d
        );
        box-shadow: 0 0 25px rgba(164,181,212,.45);
      }

      .public-frame-royal-insignia {
        background: conic-gradient(
          from 0deg,
          #4c2678,
          #e2c1ff,
          #7945b3,
          #fff0ff,
          #4c2678
        );
        box-shadow: 0 0 25px rgba(176,117,239,.5);
      }

      .public-frame-eternal-vault {
        background: conic-gradient(
          from 0deg,
          #65451f,
          #fff4c9,
          #d5a74e,
          #fff,
          #65451f
        );
        box-shadow:
          0 0 24px rgba(255,215,130,.65),
          0 0 55px rgba(255,191,73,.25);
      }

      .public-frame-legendary {
        animation: public-legendary-frame 3s ease-in-out infinite;
      }

      .public-frame-epic::before {
        border-width: 2px;
        animation-duration: 7s;
      }

      .public-frame-rare::after {
        border-color: rgba(117,185,245,.5);
      }

      .public-equipped-title {
        width: fit-content;
        max-width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        padding: 8px 13px;
        margin: 10px 0;
        border: 1px solid rgba(198,165,104,.45);
        border-radius: 5px;
        background: linear-gradient(
          110deg,
          rgba(198,165,104,.15),
          rgba(198,165,104,.035),
          rgba(198,165,104,.15)
        );
        color: #f0dcae;
        font-family: Cinzel, serif;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 1.5px;
        text-transform: uppercase;
        position: relative;
        overflow: hidden;
        box-shadow: 0 0 16px rgba(198,165,104,.1);
      }

      .public-equipped-title::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(
          110deg,
          transparent 30%,
          rgba(255,255,255,.2) 50%,
          transparent 70%
        );
        transform: translateX(-120%);
        animation: public-title-shine 5s ease-in-out infinite;
        pointer-events: none;
      }

      .equipped-title-symbol {
        color: #f7dfa1;
        font-size: 14px;
        text-shadow: 0 0 9px currentColor;
      }

      .public-title-the_initiate {
        color: #d7c6a6;
        border-color: rgba(180,160,130,.5);
      }

      .public-title-the_curator {
        color: #a9d4fa;
        border-color: rgba(96,165,250,.5);
        background: rgba(40,100,160,.12);
        box-shadow: 0 0 18px rgba(96,165,250,.12);
      }

      .public-title-the_veteran {
        color: #d7b8ff;
        border-color: rgba(176,132,245,.55);
        background: rgba(118,82,168,.14);
        box-shadow: 0 0 20px rgba(176,132,245,.18);
      }

      .public-title-infinite_collector {
        color: #ffe8ad;
        border-color: rgba(241,210,137,.7);
        background: linear-gradient(
          100deg,
          rgba(128,87,35,.25),
          rgba(241,210,137,.12),
          rgba(128,87,35,.25)
        );
        box-shadow: 0 0 22px rgba(241,210,137,.2);
        animation: public-legendary-title 3s ease-in-out infinite;
      }

      .public-title-epic {
        box-shadow: 0 0 18px rgba(176,132,245,.18);
      }

      .public-title-legendary {
        text-shadow: 0 0 12px rgba(255,220,150,.35);
      }

      .public-no-title {
        margin: 9px 0;
        color: #756d79;
        font-size: 10px;
        letter-spacing: 1px;
      }

      .public-frame-label {
        display: flex;
        align-items: center;
        gap: 7px;
        margin-top: 8px;
        color: #c6a568;
        font-size: 10px;
        letter-spacing: .8px;
      }

      .public-frame-label > span:first-child {
        color: #f2dca6;
        text-shadow: 0 0 8px currentColor;
      }

      .frame-rarity-label {
        padding: 3px 7px;
        border-radius: 3px;
        background: rgba(198,165,104,.1);
        color: #e8d5a5;
        font-size: 8px;
        text-transform: uppercase;
        letter-spacing: 1px;
      }

      .public-profile-loading {
        min-height: 65vh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: #c6a568;
        background: #090810;
      }

      .public-profile-loading p {
        color: #99929e;
        font-size: 12px;
        letter-spacing: 2px;
      }

      .loading-star {
        font-size: 40px;
        animation: public-legendary-title 2s ease-in-out infinite;
      }

      @keyframes public-frame-rotate {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      @keyframes public-frame-breathe {
        0%, 100% {
          filter: brightness(1);
          transform: scale(1);
        }
        50% {
          filter: brightness(1.2);
          transform: scale(1.025);
        }
      }

      @keyframes public-legendary-frame {
        0%, 100% {
          filter: brightness(1);
          box-shadow:
            0 0 24px rgba(255,215,130,.5),
            0 0 45px rgba(255,191,73,.15);
        }
        50% {
          filter: brightness(1.4);
          box-shadow:
            0 0 32px rgba(255,235,180,.8),
            0 0 65px rgba(255,191,73,.3);
        }
      }

      @keyframes public-spark-float {
        0%, 100% {
          opacity: .4;
          transform: translateY(3px) scale(.8);
        }
        50% {
          opacity: 1;
          transform: translateY(-5px) scale(1.25);
        }
      }

      @keyframes public-title-shine {
        0%, 35% { transform: translateX(-120%); }
        65%, 100% { transform: translateX(120%); }
      }

      @keyframes public-legendary-title {
        0%, 100% { filter: brightness(1); }
        50% { filter: brightness(1.35); }
      }

      @media (max-width: 600px) {
        .public-avatar-frame {
          width: 108px;
          height: 108px;
          margin-top: -48px;
        }

        .public-profile-identity {
          padding-top: 12px;
        }

        .public-equipped-title {
          font-size: 9px;
          letter-spacing: 1px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .public-avatar-frame,
        .public-avatar-frame::before,
        .public-avatar-frame::after,
        .avatar-spark,
        .public-equipped-title,
        .public-equipped-title::after,
        .loading-star {
          animation: none !important;
        }
      }
    `}</style>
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
  width: "100%",
  height: "100%",
  border: "3px solid #100d14",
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
