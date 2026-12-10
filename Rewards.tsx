import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

type RewardType = "title" | "avatar_frame";
type Rarity = "Common" | "Rare" | "Epic" | "Legendary";

type Reward = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  reward_type: RewardType;
  rarity: Rarity;
  created_at: string;
};

type Profile = {
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  equipped_title: string | null;
  equipped_avatar_frame: string | null;
};

type UnlockedReward = {
  reward_id: string;
  unlocked_at: string;
};

type Achievement = {
  id: number;
  slug: string;
  name: string;
  description: string;
  icon: string;
  rarity: Rarity;
  requirement_type: "games_added" | "games_completed";
  requirement_value: number;
};

type UnlockedAchievement = {
  achievement_id: number;
  unlocked_at: string;
};

type AchievementRewardLink = {
  achievement_id: number;
  reward_id: string;
};

type CategoryFilter = "all" | "title" | "avatar_frame";
type RarityFilter = "all" | Rarity;

const rarityInfo: Record<
  Rarity,
  { label: string; icon: string; description: string }
> = {
  Common: {
    label: "COMMON",
    icon: "◇",
    description: "The beginning of a collection.",
  },
  Rare: {
    label: "RARE",
    icon: "✧",
    description: "A reward earned through dedication.",
  },
  Epic: {
    label: "EPIC",
    icon: "◆",
    description: "A mark of a remarkable player.",
  },
  Legendary: {
    label: "LEGENDARY",
    icon: "✦",
    description: "A legacy reserved for the exceptional.",
  },
};

const rarityOrder: Record<Rarity, number> = {
  Common: 0,
  Rare: 1,
  Epic: 2,
  Legendary: 3,
};

const rewardIcons: Record<string, string> = {
  the_initiate: "⚔",
  gilded_entry: "♛",
  the_curator: "✧",
  obsidian_crest: "◈",
  infinite_collector: "✦",
  the_finisher: "☠",
  royal_insignia: "♜",
  the_veteran: "⚜",
  eternal_vault: "♕",
};

const rewardFlavours: Record<string, string> = {
  the_initiate: "FIRST STEPS",
  gilded_entry: "GILDED RELIC",
  the_curator: "THE ARCHIVIST",
  obsidian_crest: "OBSIDIAN",
  infinite_collector: "INFINITE",
  the_finisher: "THE FINISHER",
  royal_insignia: "ROYAL",
  the_veteran: "VETERAN",
  eternal_vault: "ETERNAL",
};

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function rewardClass(slug: string) {
  return slug.replace(/[^a-z0-9_-]/gi, "-").toLowerCase();
}

function getRewardIcon(slug: string, type: RewardType) {
  return rewardIcons[slug] || (type === "title" ? "✦" : "◈");
}

function getRewardFamily(slug: string) {
  const families: Record<string, string> = {
    gilded_entry: "gilded", the_initiate: "gilded", initiate_relic: "gilded",
    the_gatherer: "emerald", bronze_leaf: "emerald", the_curator_apprentice: "emerald", emerald_archive: "emerald", the_connoisseur: "emerald", verdant_crown: "emerald",
    the_enthusiast: "amethyst", amethyst_sigillum: "amethyst", the_curator: "amethyst", royal_insignia: "amethyst", the_achiever: "amethyst", amethyst_crown: "amethyst", eternal_vault_title: "amethyst",
    obsidian_crest: "obsidian", the_vault_keeper: "obsidian", the_relic_hunter: "obsidian", stormforged_frame: "obsidian", the_elite: "obsidian",
    frostbound_ring: "frost", silver_champion: "frost", veteran_mantle: "frost", the_veteran: "frost", trailblazer_frame: "frost", rookie_halo: "frost",
    infinite_collector: "celestial", celestial_gate: "celestial", astral_diadem: "celestial", emperor_sigil: "celestial", infinite_archivist: "celestial", infinite_archive_frame: "celestial", the_vault_master: "celestial", sovereign_of_the_vault: "celestial", the_finisher: "celestial", first_victory_frame: "celestial", the_pathfinder: "celestial", the_initiate_player: "celestial", the_completionist: "celestial", phoenix_aegis: "celestial", the_devoted: "celestial", eternal_vault: "celestial", the_undefeated: "celestial", sovereign_flame: "celestial", gaming_legend: "celestial", legendary_constellation: "celestial", the_eternal_legend: "celestial", crown_of_infinity: "celestial"
  };
  return families[slug] || "gilded";
}

function RarityIcon({ rarity }: { rarity: Rarity }) {
  return (
    <span className={`rarity-icon rarity-icon-${rarity.toLowerCase()}`}>
      {rarityInfo[rarity].icon}
    </span>
  );
}

function FrameArtwork({
  reward,
  locked = false,
}: {
  reward: Reward;
  locked?: boolean;
}) {
  const slug = rewardClass(reward.slug);

  return (
    <div
      className={[
        "frame-artwork",
        `art-${slug}`,
        `family-${getRewardFamily(reward.slug)}`,
        `art-${reward.rarity.toLowerCase()}`,
        locked ? "art-locked" : "",
      ].join(" ")}
    >
      <div className="art-backdrop-grid" />
      <div className="art-glow" />

      <div className="art-rays">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>

      <div className="art-orbit art-orbit-one" />
      <div className="art-orbit art-orbit-two" />

      <div className="art-frame">
        <div className="art-frame-outer">
          <div className="art-frame-middle">
            <div className="art-frame-inner">
              <div className="art-avatar-placeholder">
                <span>{getRewardIcon(reward.slug, reward.reward_type)}</span>
              </div>
            </div>
          </div>
        </div>

        <span className="art-corner corner-top-left">✦</span>
        <span className="art-corner corner-top-right">✦</span>
        <span className="art-corner corner-bottom-left">✧</span>
        <span className="art-corner corner-bottom-right">✧</span>
        <span className="art-gem art-gem-top">◆</span>
        <span className="art-gem art-gem-right">◆</span>
        <span className="art-gem art-gem-bottom">◆</span>
        <span className="art-gem art-gem-left">◆</span>
      </div>

      <div className="art-decoration art-decoration-one">✦</div>
      <div className="art-decoration art-decoration-two">✧</div>
      <div className="art-decoration art-decoration-three">·</div>
      <div className="art-decoration art-decoration-four">✦</div>

      {reward.rarity === "Legendary" && (
        <>
          <div className="legendary-halo" />
          <div className="legendary-flare flare-one">✦</div>
          <div className="legendary-flare flare-two">✧</div>
          <div className="legendary-flare flare-three">✦</div>
          <div className="legendary-flare flare-four">✧</div>
        </>
      )}

      {locked && (
        <div className="art-lock">
          <span>?</span>
          <small>NOT YET DISCOVERED</small>
        </div>
      )}
    </div>
  );
}

function TitleArtwork({
  reward,
  locked = false,
}: {
  reward: Reward;
  locked?: boolean;
}) {
  const slug = rewardClass(reward.slug);

  return (
    <div
      className={[
        "title-artwork",
        `art-${slug}`,
        `family-${getRewardFamily(reward.slug)}`,
        `art-${reward.rarity.toLowerCase()}`,
        locked ? "art-locked" : "",
      ].join(" ")}
    >
      <div className="title-art-stars">
        <span>✦</span>
        <span>✧</span>
        <span>✦</span>
        <span>·</span>
        <span>✧</span>
        <span>✦</span>
      </div>

      <div className="title-art-emblem">
        <div className="title-emblem-ring">
          <span>{getRewardIcon(reward.slug, reward.reward_type)}</span>
        </div>
      </div>

      <div className="title-art-name">
        <span className="title-art-line" />
        <strong>{reward.name}</strong>
        <span className="title-art-line" />
      </div>

      <span className="title-art-subtitle">
        {rewardFlavours[reward.slug] || "INFINITE VAULT"}
      </span>

      <div className="title-art-shine" />

      {locked && (
        <div className="art-lock">
          <span>?</span>
          <small>NOT YET DISCOVERED</small>
        </div>
      )}
    </div>
  );
}

function RewardArtwork({
  reward,
  locked,
}: {
  reward: Reward;
  locked: boolean;
}) {
  return reward.reward_type === "avatar_frame" ? (
    <FrameArtwork reward={reward} locked={locked} />
  ) : (
    <TitleArtwork reward={reward} locked={locked} />
  );
}

function RewardCard({
  reward,
  unlocked,
  equipped,
  onEquip,
  busy,
}: {
  reward: Reward;
  unlocked: boolean;
  equipped: boolean;
  onEquip: () => void;
  busy: boolean;
}) {
  const rarity = reward.rarity.toLowerCase();

  return (
    <article
      className={[
        "reward-card",
        `card-${rewardClass(reward.slug)}`,
        `card-${rarity}`,
        unlocked ? "is-unlocked" : "is-locked",
        equipped ? "is-equipped" : "",
      ].join(" ")}
    >
      <div className="reward-card-top">
        <span className={`reward-rarity rarity-text-${rarity}`}>
          <RarityIcon rarity={reward.rarity} />
          {rarityInfo[reward.rarity].label}
        </span>

        <span className="reward-type">
          {reward.reward_type === "title" ? "✧ TITLE" : "◈ AVATAR FRAME"}
        </span>
      </div>

      <RewardArtwork reward={reward} locked={!unlocked} />

      <div className="reward-card-content">
        <div className="reward-name-row">
          <h3>{reward.name}</h3>
          {equipped && <span className="equipped-check">✓</span>}
        </div>

        <p>{reward.description || rarityInfo[reward.rarity].description}</p>

        <div className="reward-card-status">
          {unlocked ? (
            <span className="status-unlocked">
              <i /> UNLOCKED
            </span>
          ) : (
            <span className="status-locked">
              <i /> LOCKED
            </span>
          )}

          {equipped && <span className="status-equipped">✦ EQUIPPED</span>}
        </div>

        <button
          type="button"
          className={[
            "reward-equip-button",
            equipped ? "button-equipped" : "",
          ].join(" ")}
          disabled={!unlocked || busy}
          onClick={onEquip}
        >
          {busy
            ? "UPDATING..."
            : equipped
              ? "UNEQUIP REWARD"
              : unlocked
                ? "EQUIP REWARD"
                : "LOCKED"}
        </button>
      </div>
    </article>
  );
}

export default function Rewards() {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [unlockedRewards, setUnlockedRewards] = useState<UnlockedReward[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [unlockedAchievements, setUnlockedAchievements] = useState<UnlockedAchievement[]>([]);
  const [achievementRewardLinks, setAchievementRewardLinks] = useState<AchievementRewardLink[]>([]);
  const [totalGames, setTotalGames] = useState(0);
  const [completedGames, setCompletedGames] = useState(0);
  const [achievementCategory, setAchievementCategory] = useState<"all" | "games_added" | "games_completed">("all");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const [category, setCategory] = useState<CategoryFilter>("all");
  const [rarity, setRarity] = useState<RarityFilter>("all");

  const [loading, setLoading] = useState(true);
  const [busyReward, setBusyReward] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadRewards() {
      setLoading(true);
      setMessage("");

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (userError || !user) {
        setMessage("Sign in to discover and equip your rewards.");
        setLoading(false);
        return;
      }

      setUserId(user.id);

      const [
        { data: rewardData, error: rewardError },
        { data: unlockedData, error: unlockedError },
        { data: profileData, error: profileError },
        { data: achievementData, error: achievementError },
        { data: unlockedAchievementData, error: unlockedAchievementError },
        { data: achievementRewardData, error: achievementRewardError },
        { data: userGames, error: userGamesError },
      ] = await Promise.all([
        supabase
          .from("rewards")
          .select("*")
          .order("created_at", { ascending: true }),
        supabase
          .from("user_rewards")
          .select("reward_id, unlocked_at")
          .eq("user_id", user.id),
        supabase
          .from("profiles")
          .select(
            "display_name, username, avatar_url, equipped_title, equipped_avatar_frame"
          )
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("achievements")
          .select("id, slug, name, description, icon, rarity, requirement_type, requirement_value")
          .order("requirement_value", { ascending: true }),
        supabase
          .from("user_achievements")
          .select("achievement_id, unlocked_at")
          .eq("user_id", user.id),
        supabase
          .from("achievement_rewards")
          .select("achievement_id, reward_id"),
        supabase
          .from("user_games")
          .select("status")
          .eq("user_id", user.id),
      ]);

      if (!active) return;

      if (rewardError) {
        setMessage("Unable to load the reward collection.");
        setLoading(false);
        return;
      }

      if (unlockedError) {
        setMessage("Unable to load your unlocked rewards.");
        setLoading(false);
        return;
      }

      if (profileError) {
        setMessage("Unable to load your profile.");
        setLoading(false);
        return;
      }

      if (achievementError || unlockedAchievementError || achievementRewardError || userGamesError) {
        setMessage("Your rewards loaded, but achievement progress could not be fully loaded.");
      }

      setRewards((rewardData || []) as Reward[]);
      setUnlockedRewards((unlockedData || []) as UnlockedReward[]);
      setProfile(profileData as Profile | null);
      setAchievements((achievementData || []) as Achievement[]);
      setUnlockedAchievements((unlockedAchievementData || []) as UnlockedAchievement[]);
      setAchievementRewardLinks((achievementRewardData || []) as AchievementRewardLink[]);
      const games = userGames || [];
      setTotalGames(games.length);
      setCompletedGames(games.filter((game: { status: string }) => game.status === "Terminé").length);
      setLoading(false);
    }

    loadRewards();

    return () => {
      active = false;
    };
  }, []);

  const unlockedIds = useMemo(
    () => new Set(unlockedRewards.map((reward) => reward.reward_id)),
    [unlockedRewards]
  );

  const unlockedAchievementIds = useMemo(
    () => new Set(unlockedAchievements.map((achievement) => achievement.achievement_id)),
    [unlockedAchievements]
  );

  // Succès complétés en premier, puis tri par difficulté
  const filteredAchievements = useMemo(
    () =>
      achievements
        .filter((achievement) => {
          const matchesRarity = rarity === "all" || achievement.rarity === rarity;
          const matchesCategory =
            achievementCategory === "all" ||
            achievement.requirement_type === achievementCategory;
          return matchesRarity && matchesCategory;
        })
        .sort((a, b) => {
          const aDone = unlockedAchievementIds.has(a.id) ? 1 : 0;
          const bDone = unlockedAchievementIds.has(b.id) ? 1 : 0;
          if (aDone !== bDone) return bDone - aDone;
          return a.requirement_value - b.requirement_value;
        }),
    [achievements, rarity, achievementCategory, unlockedAchievementIds]
  );

  // Badges affichés dans l'aperçu du profil (les plus rares d'abord)
  const showcaseAchievements = useMemo(
    () =>
      achievements
        .filter((a) => unlockedAchievementIds.has(a.id))
        .sort(
          (a, b) =>
            rarityOrder[b.rarity] - rarityOrder[a.rarity] ||
            b.requirement_value - a.requirement_value
        )
        .slice(0, 6),
    [achievements, unlockedAchievementIds]
  );

  // Prochain succès le plus proche d'être complété
  const nextAchievement = useMemo(() => {
    const locked = achievements.filter((a) => !unlockedAchievementIds.has(a.id));
    if (!locked.length) return null;
    return locked
      .map((a) => {
        const current = a.requirement_type === "games_added" ? totalGames : completedGames;
        return { achievement: a, current, ratio: current / Math.max(1, a.requirement_value) };
      })
      .sort((a, b) => b.ratio - a.ratio)[0];
  }, [achievements, unlockedAchievementIds, totalGames, completedGames]);

  function achievementProgress(achievement: Achievement) {
    const current = achievement.requirement_type === "games_added" ? totalGames : completedGames;
    return Math.min(100, Math.round((current / Math.max(1, achievement.requirement_value)) * 100));
  }

  function achievementCurrent(achievement: Achievement) {
    return achievement.requirement_type === "games_added" ? totalGames : completedGames;
  }

  function rewardsForAchievement(achievementId: number) {
    const rewardIds = achievementRewardLinks.filter((link) => link.achievement_id === achievementId).map((link) => link.reward_id);
    return rewards.filter((reward) => rewardIds.includes(reward.id));
  }

  const filteredRewards = useMemo(() => {
    return rewards.filter((reward) => {
      const matchesCategory =
        category === "all" || reward.reward_type === category;

      const matchesRarity =
        rarity === "all" || reward.rarity === rarity;

      return matchesCategory && matchesRarity;
    });
  }, [rewards, category, rarity]);

  const titleRewards = filteredRewards.filter(
    (reward) => reward.reward_type === "title"
  );

  const frameRewards = filteredRewards.filter(
    (reward) => reward.reward_type === "avatar_frame"
  );

  const unlockedCount = rewards.filter((reward) =>
    unlockedIds.has(reward.id)
  ).length;

  const titleCount = rewards.filter(
    (reward) => reward.reward_type === "title"
  ).length;

  const frameCount = rewards.filter(
    (reward) => reward.reward_type === "avatar_frame"
  ).length;

  async function equipReward(reward: Reward) {
    if (!userId || !profile || !unlockedIds.has(reward.id)) return;

    const currentlyEquipped =
      reward.reward_type === "title"
        ? profile.equipped_title === reward.slug
        : profile.equipped_avatar_frame === reward.slug;

    setBusyReward(reward.id);
    setMessage("");

    const update =
      reward.reward_type === "title"
        ? { equipped_title: currentlyEquipped ? null : reward.slug }
        : {
            equipped_avatar_frame: currentlyEquipped ? null : reward.slug,
          };

    const { error } = await supabase
      .from("profiles")
      .update(update)
      .eq("id", userId);

    if (error) {
      setMessage("Something went wrong. Your reward was not updated.");
      setBusyReward(null);
      return;
    }

    setProfile((current) =>
      current
        ? {
            ...current,
            ...update,
          }
        : current
    );

    setMessage(
      currentlyEquipped
        ? `${reward.name} has been unequipped.`
        : `${reward.name} is now equipped.`
    );

    setBusyReward(null);
  }

  const equippedTitle = rewards.find(
    (reward) =>
      reward.reward_type === "title" &&
      reward.slug === profile?.equipped_title
  );

  const equippedFrame = rewards.find(
    (reward) =>
      reward.reward_type === "avatar_frame" &&
      reward.slug === profile?.equipped_avatar_frame
  );

  const displayName =
    profile?.display_name || profile?.username || "Vault Member";

  if (loading) {
    return (
      <main className="rewards-page">
        <div className="rewards-loading">
          <div className="loading-rune">✦</div>
          <p>OPENING YOUR VAULT</p>
          <div className="loading-line" />
        </div>
        <RewardsStyles />
      </main>
    );
  }

  return (
    <main className="rewards-page">
      <div className="rewards-background-glow glow-one" />
      <div className="rewards-background-glow glow-two" />
      <div className="rewards-background-grain" />

      <div className="rewards-container">
        <header className="rewards-header">
          <div className="rewards-heading">
            <span className="rewards-eyebrow">
              <i /> THE INFINITE VAULT
            </span>
            <h1>
              YOUR <span>REWARDS</span>
            </h1>
            <p>
              Your achievements. Your identity. Your legacy.
              <br />
              Every reward tells a story about your journey.
            </p>
          </div>

          <div className="rewards-header-count">
            <div className="collection-icon">♛</div>
            <span className="count-label">YOUR COLLECTION</span>
            <strong>
              {unlockedCount}
              <small> / {rewards.length}</small>
            </strong>
            <div className="rewards-progress-track">
              <div
                className="rewards-progress-fill"
                style={{
                  width: `${
                    rewards.length
                      ? (unlockedCount / rewards.length) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
            <span className="rewards-progress-caption">
              {rewards.length
                ? Math.round((unlockedCount / rewards.length) * 100)
                : 0}
              % OF THE VAULT COLLECTED
            </span>
          </div>
        </header>

        {message && (
          <div className="rewards-message" role="status">
            <span>✦</span>
            {message}
          </div>
        )}

        {!userId ? (
          <section className="rewards-signin">
            <div className="signin-symbol">♛</div>
            <span className="rewards-eyebrow">YOUR COLLECTION AWAITS</span>
            <h2>Enter the Vault.</h2>
            <p>Sign in to discover your rewards and customise your identity.</p>
            <Link to="/login">SIGN IN TO CONTINUE</Link>
          </section>
        ) : (
          <>
            <section className="collection-overview">
              <div className="overview-item">
                <span className="overview-icon">✦</span>
                <div>
                  <strong>{unlockedCount}</strong>
                  <small>UNLOCKED</small>
                </div>
              </div>
              <div className="overview-divider" />
              <div className="overview-item">
                <span className="overview-icon">⚜</span>
                <div>
                  <strong>{titleCount}</strong>
                  <small>TITLES</small>
                </div>
              </div>
              <div className="overview-divider" />
              <div className="overview-item">
                <span className="overview-icon">◈</span>
                <div>
                  <strong>{frameCount}</strong>
                  <small>AVATAR FRAMES</small>
                </div>
              </div>
              <div className="overview-divider" />
              <div className="overview-item">
                <span className="overview-icon">♕</span>
                <div>
                  <strong>{rewards.length - unlockedCount}</strong>
                  <small>TO DISCOVER</small>
                </div>
              </div>
            </section>

            <section className="achievement-vault-section">
              <div className="achievement-vault-heading">
                <div>
                  <span className="rewards-eyebrow">YOUR JOURNEY / MILESTONES</span>
                  <h2>ACHIEVEMENTS</h2>
                  <p>Every milestone permanently records a part of your journey.</p>
                </div>
                <div className="achievement-vault-count">
                  <strong>{unlockedAchievements.length}</strong><span> / {achievements.length} UNLOCKED</span>
                </div>
              </div>

              <div className="achievement-filter-row">
                <div className="achievement-category-buttons">
                  {[ ["all", "All milestones"], ["games_added", "Games collected"], ["games_completed", "Games completed"] ].map(([value, label]) => (
                    <button key={value} type="button" className={achievementCategory === value ? "active" : ""} onClick={() => setAchievementCategory(value as typeof achievementCategory)}>{label}</button>
                  ))}
                </div>
                <div className="achievement-live-stats">
                  <span><strong>{totalGames}</strong> IN LIBRARY</span>
                  <span><strong>{completedGames}</strong> COMPLETED</span>
                </div>
              </div>

              {filteredAchievements.length ? (
                <div className="achievement-vault-grid">
                  {filteredAchievements.map((achievement) => {
                    const unlockedAchievement = unlockedAchievements.find((item) => item.achievement_id === achievement.id);
                    const isUnlocked = Boolean(unlockedAchievement);
                    const linkedRewards = rewardsForAchievement(achievement.id);
                    const progress = achievementProgress(achievement);
                    const current = Math.min(achievementCurrent(achievement), achievement.requirement_value);
                    return (
                      <article key={achievement.id} className={`achievement-vault-card rarity-${achievement.rarity.toLowerCase()} ${isUnlocked ? "is-unlocked" : "is-locked"}`}>
                        <div className="achievement-vault-card-top">
                          <span className="achievement-vault-icon">{isUnlocked ? achievement.icon : "🔒"}</span>
                          <span className="achievement-vault-rarity">{achievement.rarity}</span>
                          <span className={`achievement-vault-status ${isUnlocked ? "done" : "pending"}`}>{isUnlocked ? "UNLOCKED" : "IN PROGRESS"}</span>
                        </div>
                        <h3>{achievement.name}</h3>
                        <p className="achievement-vault-description">{achievement.description}</p>
                        {isUnlocked ? (
                          <p className="achievement-vault-date">✓ Earned {new Date(unlockedAchievement!.unlocked_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</p>
                        ) : (
                          <div className="achievement-vault-progress">
                            <div><span>PROGRESS</span><strong>{current} / {achievement.requirement_value}</strong></div>
                            <div className="achievement-vault-track"><i style={{ width: `${progress}%` }} /></div>
                          </div>
                        )}
                        <div className="achievement-vault-rewards">
                          <span className="achievement-rewards-label">REWARDS</span>
                          {linkedRewards.length ? linkedRewards.map((reward) => (
                            <span key={reward.id} className={`achievement-reward-chip ${unlockedIds.has(reward.id) ? "earned" : "locked"}`}>
                              {reward.reward_type === "title" ? "✧" : "◈"} {reward.name}
                              <small>{unlockedIds.has(reward.id) ? "COLLECTED" : "PREVIEW"}</small>
                            </span>
                          )) : <span className="achievement-no-reward">Reward pairing not configured yet</span>}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rewards-empty"><span>✦</span><strong>No milestones in this filter</strong><p>Try another achievement category or rarity.</p></div>
              )}
            </section>

            <section className="rewards-profile-preview">
              <div className="preview-heading">
                <div>
                  <span className="rewards-eyebrow">YOUR PERSONAL IDENTITY</span>
                  <h2>PROFILE PREVIEW</h2>
                </div>
                <span className="preview-live">
                  <i /> LIVE PREVIEW
                </span>
              </div>

              <div className="preview-content">
                <div
                  className={[
                    "preview-avatar-frame",
                    equippedFrame
                      ? `frame-${rewardClass(equippedFrame.slug)}`
                      : "frame-default",
                    equippedFrame ? `family-${getRewardFamily(equippedFrame.slug)}` : "",
                    equippedFrame
                      ? `rarity-${equippedFrame.rarity.toLowerCase()}`
                      : "",
                  ].join(" ")}
                >
                  <div className="preview-frame-decoration">
                    <span>✦</span>
                    <span>✧</span>
                    <span>✦</span>
                    <span>✧</span>
                    <span>◆</span>
                    <span>◆</span>
                    <span>◆</span>
                    <span>◆</span>
                  </div>
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt={displayName} />
                  ) : (
                    <span className="preview-initials">
                      {getInitials(displayName) || "V"}
                    </span>
                  )}
                </div>

                <div className="preview-identity">
                  <h3>{displayName}</h3>
                  <span className="preview-username">
                    @{profile?.username || "vault-member"}
                  </span>

                  <div className="preview-equipped">
                    {equippedTitle ? (
                      <span
                        className={`preview-title title-${rewardClass(
                          equippedTitle.slug
                        )} family-${getRewardFamily(equippedTitle.slug)}`}
                      >
                        <span>✦</span>
                        {equippedTitle.name}
                        <span>✦</span>
                      </span>
                    ) : (
                      <span className="preview-empty">
                        NO TITLE EQUIPPED
                      </span>
                    )}

                    {equippedFrame && (
                      <span className="preview-frame-name">
                        ◈ {equippedFrame.name}
                      </span>
                    )}
                  </div>

                  <div className="preview-achievements">
                    <div className="preview-achievements-head">
                      <span className="preview-achievements-label">🏆 ACHIEVEMENTS</span>
                      <span className="preview-achievements-count">
                        <strong>{unlockedAchievements.length}</strong> / {achievements.length}
                      </span>
                    </div>

                    <div className="preview-achievements-track">
                      <i
                        style={{
                          width: `${
                            achievements.length
                              ? (unlockedAchievements.length / achievements.length) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>

                    {showcaseAchievements.length > 0 ? (
                      <div className="preview-achievement-badges">
                        {showcaseAchievements.map((achievement) => (
                          <span
                            key={achievement.id}
                            className={`preview-achievement-badge badge-${achievement.rarity.toLowerCase()}`}
                            title={`${achievement.name} — ${achievement.description}`}
                          >
                            {achievement.icon}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="preview-empty">NO ACHIEVEMENT UNLOCKED YET</span>
                    )}

                    {nextAchievement && (
                      <div className="preview-next-achievement">
                        <span>NEXT MILESTONE</span>
                        <strong>{nextAchievement.achievement.name}</strong>
                        <small>
                          {Math.min(
                            nextAchievement.current,
                            nextAchievement.achievement.requirement_value
                          )}{" "}
                          / {nextAchievement.achievement.requirement_value}
                        </small>
                      </div>
                    )}
                  </div>
                </div>

                <Link to="/profile" className="preview-profile-link">
                  VIEW MY PROFILE <span>↗</span>
                </Link>
              </div>

              <div className="preview-bottom-line">
                <span>YOUR IDENTITY IS YOUR LEGACY</span>
                <span>THE INFINITE VAULT</span>
              </div>
            </section>

            <section className="rewards-controls">
              <div className="filter-group">
                <span className="filter-label">REWARD CATEGORY</span>
                <div className="filter-buttons">
                  {[
                    ["all", "All rewards"],
                    ["title", "✧ Titles"],
                    ["avatar_frame", "◈ Avatar frames"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={category === value ? "active" : ""}
                      onClick={() =>
                        setCategory(value as CategoryFilter)
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="filter-group rarity-filter">
                <span className="filter-label">RARITY</span>
                <select
                  value={rarity}
                  onChange={(event) =>
                    setRarity(event.target.value as RarityFilter)
                  }
                >
                  <option value="all">All rarities</option>
                  <option value="Common">◇ Common</option>
                  <option value="Rare">✧ Rare</option>
                  <option value="Epic">◆ Epic</option>
                  <option value="Legendary">✦ Legendary</option>
                </select>
              </div>
            </section>

            {(category === "all" || category === "title") && (
              <section className="reward-section">
                <div className="reward-section-heading">
                  <div>
                    <span className="rewards-eyebrow">YOUR ACHIEVEMENTS</span>
                    <h2>
                      <span className="section-heading-icon">⚜</span>
                      MY TITLES
                    </h2>
                    <p>
                      Names that represent your progress through the Vault.
                    </p>
                  </div>
                  <span className="section-count">
                    {titleRewards.filter((item) => unlockedIds.has(item.id)).length}
                    <small> / {titleRewards.length} COLLECTED</small>
                  </span>
                </div>

                {titleRewards.length ? (
                  <div className="rewards-grid">
                    {titleRewards.map((reward) => (
                      <RewardCard
                        key={reward.id}
                        reward={reward}
                        unlocked={unlockedIds.has(reward.id)}
                        equipped={profile?.equipped_title === reward.slug}
                        onEquip={() => equipReward(reward)}
                        busy={busyReward === reward.id}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rewards-empty">
                    <span>⚜</span>
                    <strong>No titles found</strong>
                    <p>Try changing your filters.</p>
                  </div>
                )}
              </section>
            )}

            {(category === "all" || category === "avatar_frame") && (
              <section className="reward-section">
                <div className="reward-section-heading">
                  <div>
                    <span className="rewards-eyebrow">YOUR APPEARANCE</span>
                    <h2>
                      <span className="section-heading-icon">◈</span>
                      AVATAR FRAMES
                    </h2>
                    <p>
                      Distinctive frames to make your profile stand out.
                    </p>
                  </div>
                  <span className="section-count">
                    {frameRewards.filter((item) => unlockedIds.has(item.id)).length}
                    <small> / {frameRewards.length} COLLECTED</small>
                  </span>
                </div>

                {frameRewards.length ? (
                  <div className="rewards-grid">
                    {frameRewards.map((reward) => (
                      <RewardCard
                        key={reward.id}
                        reward={reward}
                        unlocked={unlockedIds.has(reward.id)}
                        equipped={
                          profile?.equipped_avatar_frame === reward.slug
                        }
                        onEquip={() => equipReward(reward)}
                        busy={busyReward === reward.id}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rewards-empty">
                    <span>◈</span>
                    <strong>No avatar frames found</strong>
                    <p>Try changing your filters.</p>
                  </div>
                )}
              </section>
            )}
          </>
        )}

        <footer className="rewards-footer">
          <div>
            <span className="footer-symbol">✦</span>
            <strong>THE INFINITE VAULT</strong>
          </div>
          <span>YOUR JOURNEY. YOUR LEGACY.</span>
        </footer>
      </div>

      <RewardsStyles />
    </main>
  );
}

function RewardsStyles() {
  return (
    <style>{`
      .rewards-page {
        --vault-bg: #090810;
        --vault-panel: #100d16;
        --vault-gold: #c6a568;
        --vault-light-gold: #e8d5a5;
        min-height: 100vh;
        position: relative;
        overflow: hidden;
        padding: 64px 28px 42px;
        background:
          radial-gradient(ellipse at 50% 0%, rgba(118,82,168,.14), transparent 40%),
          radial-gradient(ellipse at 10% 60%, rgba(30,90,100,.07), transparent 35%),
          #090810;
        color: #f3eee6;
      }

      .rewards-page * {
        box-sizing: border-box;
      }

      .rewards-background-glow {
        position: absolute;
        width: 650px;
        height: 650px;
        border-radius: 50%;
        filter: blur(110px);
        pointer-events: none;
        opacity: .5;
      }

      .glow-one {
        top: 100px;
        left: -350px;
        background: rgba(118,82,168,.12);
      }

      .glow-two {
        top: 700px;
        right: -400px;
        background: rgba(36,120,112,.09);
      }

      .rewards-background-grain {
        position: absolute;
        inset: 0;
        opacity: .12;
        pointer-events: none;
        background-image: radial-gradient(rgba(255,255,255,.25) .6px, transparent .6px);
        background-size: 7px 7px;
        mask-image: linear-gradient(to bottom, black, transparent 75%);
      }

      .rewards-container {
        max-width: 1240px;
        margin: 0 auto;
        position: relative;
        z-index: 1;
      }

      .rewards-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 30px;
        padding: 30px 0 42px;
        border-bottom: 1px solid rgba(198,165,104,.2);
      }

      .rewards-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        color: var(--vault-gold);
        font-size: 10px;
        letter-spacing: 3px;
        font-weight: 800;
      }

      .rewards-eyebrow i,
      .preview-live i {
        width: 6px;
        height: 6px;
        display: inline-block;
        border-radius: 50%;
        background: #d7b875;
        box-shadow: 0 0 10px #d7b875;
      }

      .rewards-heading h1 {
        font-size: clamp(36px, 6vw, 66px);
        line-height: 1;
        letter-spacing: 3px;
        margin: 19px 0;
        font-weight: 900;
      }

      .rewards-heading h1 span {
        color: var(--vault-gold);
        text-shadow: 0 0 25px rgba(198,165,104,.18);
      }

      .rewards-heading p,
      .reward-section-heading p {
        color: #99929e;
        font-size: 13px;
        line-height: 1.8;
      }

      .rewards-header-count {
        width: 245px;
        flex-shrink: 0;
        position: relative;
        padding: 21px;
        overflow: hidden;
        background: linear-gradient(145deg, #1a1420, #0d0b12);
        border: 1px solid rgba(198,165,104,.28);
        border-radius: 12px;
        box-shadow: 0 15px 50px rgba(0,0,0,.2);
      }

      .rewards-header-count::after {
        content: "";
        position: absolute;
        width: 140px;
        height: 140px;
        right: -65px;
        top: -75px;
        border-radius: 50%;
        border: 1px solid rgba(232,213,165,.16);
        box-shadow: 0 0 35px rgba(232,213,165,.08);
      }

      .collection-icon {
        color: var(--vault-light-gold);
        font-size: 22px;
        margin-bottom: 9px;
        text-shadow: 0 0 15px rgba(232,213,165,.5);
      }

      .count-label,
      .rewards-progress-caption {
        color: #a69aa8;
        font-size: 9px;
        letter-spacing: 2px;
        font-weight: 700;
      }

      .rewards-header-count strong {
        display: block;
        margin: 8px 0 14px;
        font-size: 36px;
        color: var(--vault-light-gold);
      }

      .rewards-header-count small {
        color: #77717d;
        font-size: 16px;
      }

      .rewards-progress-track {
        height: 5px;
        background: #28212d;
        border-radius: 10px;
        overflow: hidden;
        margin-bottom: 10px;
      }

      .rewards-progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #7652a8, #c6a568, #f1d99e);
        box-shadow: 0 0 14px rgba(232,213,165,.5);
        transition: width .7s ease;
      }

      .rewards-message {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 20px;
        padding: 13px 16px;
        border: 1px solid rgba(198,165,104,.3);
        background: rgba(198,165,104,.07);
        color: var(--vault-light-gold);
        border-radius: 8px;
        font-size: 13px;
      }

      .rewards-message span {
        font-size: 17px;
      }

      .collection-overview {
        display: flex;
        align-items: center;
        justify-content: space-around;
        gap: 15px;
        margin: 25px 0;
        padding: 18px 22px;
        border: 1px solid rgba(198,165,104,.13);
        border-radius: 11px;
        background: linear-gradient(110deg, rgba(20,16,27,.95), rgba(13,11,18,.95));
      }

      .overview-item {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .overview-icon {
        color: var(--vault-gold);
        font-size: 23px;
        text-shadow: 0 0 15px rgba(198,165,104,.3);
      }

      .overview-item strong {
        display: block;
        font-size: 19px;
        color: #eee2c7;
      }

      .overview-item small {
        display: block;
        margin-top: 3px;
        color: #817987;
        font-size: 8px;
        letter-spacing: 1.5px;
        font-weight: 800;
      }

      .overview-divider {
        width: 1px;
        height: 32px;
        background: rgba(198,165,104,.16);
      }

      .rewards-profile-preview {
        margin-top: 25px;
        padding: 24px;
        border-radius: 14px;
        border: 1px solid rgba(198,165,104,.22);
        background:
          radial-gradient(ellipse at 5% 50%, rgba(118,82,168,.09), transparent 45%),
          linear-gradient(120deg, rgba(24,19,29,.97), rgba(13,11,17,.97));
        box-shadow: 0 15px 50px rgba(0,0,0,.2);
      }

      .preview-heading,
      .reward-section-heading {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 20px;
      }

      .preview-heading h2,
      .reward-section-heading h2 {
        font-size: 19px;
        letter-spacing: 2px;
        margin: 8px 0 0;
      }

      .preview-live {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: #8bc69c;
        font-size: 9px;
        letter-spacing: 2px;
        font-weight: 800;
      }

      .preview-live i {
        background: #8bc69c;
        box-shadow: 0 0 10px #8bc69c;
        animation: live-pulse 1.8s infinite;
      }

      .preview-content {
        display: flex;
        align-items: center;
        gap: 21px;
        margin-top: 27px;
      }

      .preview-avatar-frame {
        width: 92px;
        height: 92px;
        flex-shrink: 0;
        display: grid;
        place-items: center;
        border-radius: 50%;
        padding: 6px;
        position: relative;
        isolation: isolate;
        background: conic-gradient(from 0deg, #d5b879, #72502d, #f2dda5, #80602f, #d5b879);
        box-shadow: 0 0 20px rgba(198,165,104,.3);
        animation: preview-frame-glow 4s ease-in-out infinite;
      }

      .preview-avatar-frame::before {
        content: "";
        position: absolute;
        inset: -5px;
        border-radius: 50%;
        border: 1px solid rgba(232,213,165,.45);
        z-index: -1;
        animation: preview-ring 12s linear infinite;
      }

      .preview-avatar-frame img,
      .preview-avatar-frame .preview-initials {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        display: grid;
        place-items: center;
        background: #17121d;
        color: #e8d5a5;
        font-size: 25px;
        font-weight: 800;
        border: 2px solid rgba(255,255,255,.17);
      }

      .preview-avatar-frame.frame-default {
        background: linear-gradient(135deg, #49404e, #211b29, #6d5a75);
        box-shadow: 0 0 18px rgba(118,82,168,.18);
        animation: none;
      }

      .preview-avatar-frame.frame-obsidian-crest {
        background: conic-gradient(from 0deg, #e0e5ed, #343a48, #aeb8c9, #171b25, #e0e5ed);
        box-shadow: 0 0 25px rgba(160,180,210,.35);
      }

      .preview-avatar-frame.frame-eternal-vault {
        background: conic-gradient(from 0deg, #fff1bd, #8b632c, #f8e7ae, #7652a8, #fff1bd);
        box-shadow: 0 0 30px rgba(232,194,108,.5);
      }

      .preview-avatar-frame.frame-royal-insignia {
        background: conic-gradient(from 0deg, #f5d6ff, #7045a9, #e4caff, #4d2c75, #f5d6ff);
        box-shadow: 0 0 27px rgba(166,117,225,.42);
      }

      .preview-avatar-frame.frame-gilded-entry {
        background: conic-gradient(from 0deg, #fff0b6, #a77a35, #f8d98b, #63451f, #fff0b6);
      }

      .preview-frame-decoration {
        position: absolute;
        inset: -12px;
        pointer-events: none;
        color: #f3d994;
        font-size: 11px;
      }

      .preview-frame-decoration span {
        position: absolute;
      }

      .preview-frame-decoration span:nth-child(1) { top: 0; left: 40%; }
      .preview-frame-decoration span:nth-child(2) { right: 0; top: 40%; }
      .preview-frame-decoration span:nth-child(3) { bottom: 0; left: 40%; }
      .preview-frame-decoration span:nth-child(4) { left: 0; top: 40%; }

      .preview-identity {
        min-width: 0;
        flex: 1;
      }

      .preview-identity h3 {
        margin: 0 0 4px;
        font-size: 19px;
      }

      .preview-username {
        color: #88818d;
        font-size: 12px;
      }

      .preview-equipped {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 11px;
      }

      .preview-title,
      .preview-frame-name {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 10px;
        letter-spacing: .7px;
        color: var(--vault-light-gold);
        background: rgba(198,165,104,.1);
        border: 1px solid rgba(198,165,104,.27);
        border-radius: 30px;
        padding: 6px 10px;
      }

      .preview-title {
        animation: title-glimmer 4s ease-in-out infinite;
      }

      .preview-title span {
        color: #f4d99b;
      }

      .preview-frame-name {
        color: #c4b4df;
        background: rgba(118,82,168,.1);
        border-color: rgba(118,82,168,.3);
      }

      .preview-empty {
        color: #716b77;
        font-size: 10px;
        letter-spacing: 1px;
      }

      .preview-profile-link {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        color: var(--vault-gold);
        border: 1px solid rgba(198,165,104,.35);
        padding: 11px 15px;
        border-radius: 6px;
        text-decoration: none;
        font-size: 9px;
        letter-spacing: 1.5px;
        font-weight: 800;
        transition: .2s ease;
      }

      .preview-profile-link:hover {
        background: rgba(198,165,104,.1);
        border-color: var(--vault-gold);
        box-shadow: 0 0 18px rgba(198,165,104,.1);
      }

      .preview-bottom-line {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        margin-top: 22px;
        padding-top: 13px;
        border-top: 1px solid rgba(198,165,104,.12);
        color: #625a68;
        font-size: 8px;
        letter-spacing: 1.7px;
      }

      .rewards-controls {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 20px;
        margin: 38px 0;
      }

      .filter-label {
        display: block;
        color: #817987;
        font-size: 9px;
        letter-spacing: 2px;
        font-weight: 800;
        margin-bottom: 10px;
      }

      .filter-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
      }

      .filter-buttons button,
      .filter-group select {
        color: #a69eaa;
        background: #14101a;
        border: 1px solid #302838;
        border-radius: 6px;
        padding: 10px 13px;
        font-size: 11px;
        cursor: pointer;
        transition: .2s ease;
      }

      .filter-buttons button:hover,
      .filter-buttons button.active {
        color: var(--vault-light-gold);
        border-color: rgba(198,165,104,.65);
        background: rgba(198,165,104,.09);
        box-shadow: 0 0 14px rgba(198,165,104,.07);
      }

      .filter-group select {
        min-width: 155px;
      }

      .reward-section {
        margin: 50px 0;
      }

      .reward-section-heading {
        margin-bottom: 23px;
      }

      .reward-section-heading h2 {
        display: flex;
        align-items: center;
        gap: 11px;
        font-size: 21px;
      }

      .section-heading-icon {
        color: var(--vault-gold);
        font-size: 24px;
        text-shadow: 0 0 15px rgba(198,165,104,.3);
      }

      .section-count {
        color: var(--vault-gold);
        font-size: 14px;
        letter-spacing: 1px;
        white-space: nowrap;
      }

      .section-count small {
        color: #77717d;
        font-size: 8px;
        letter-spacing: 1.3px;
      }

      .rewards-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 19px;
      }

      .reward-card {
        position: relative;
        min-width: 0;
        overflow: hidden;
        border-radius: 12px;
        border: 1px solid rgba(164,145,120,.16);
        background: linear-gradient(155deg, #17121c, #0e0c13 75%);
        transition: transform .3s ease, border-color .3s ease, box-shadow .3s ease;
      }

      .reward-card::before {
        content: "";
        position: absolute;
        top: 0;
        left: 12%;
        right: 12%;
        height: 1px;
        background: linear-gradient(90deg, transparent, rgba(232,213,165,.35), transparent);
      }

      .reward-card:hover {
        transform: translateY(-6px);
        border-color: rgba(198,165,104,.5);
        box-shadow: 0 18px 40px rgba(0,0,0,.35);
      }

      .reward-card.is-equipped {
        border-color: rgba(198,165,104,.6);
        box-shadow: 0 0 25px rgba(198,165,104,.08);
      }

      .reward-card-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 16px 16px 0;
      }

      .reward-rarity {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 9px;
        font-weight: 900;
        letter-spacing: 1.4px;
      }

      .rarity-icon {
        font-size: 15px;
      }

      .rarity-text-common { color: #b6a99a; }
      .rarity-text-rare { color: #83b9ec; }
      .rarity-text-epic { color: #b99ae9; }
      .rarity-text-legendary { color: #e9cb82; }

      .reward-type {
        color: #77707d;
        font-size: 8px;
        letter-spacing: 1.2px;
        font-weight: 800;
      }

      /* Artwork shared */

      .frame-artwork,
      .title-artwork {
        height: 190px;
        position: relative;
        display: grid;
        place-items: center;
        margin: 13px 12px 0;
        overflow: hidden;
        isolation: isolate;
        border-radius: 9px;
        background:
          radial-gradient(ellipse at center, rgba(198,165,104,.13), transparent 65%),
          #100d15;
      }

      .art-backdrop-grid {
        position: absolute;
        inset: 0;
        opacity: .24;
        background-image:
          linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px);
        background-size: 23px 23px;
        mask-image: radial-gradient(ellipse, black, transparent 75%);
      }

      .art-glow {
        position: absolute;
        width: 190px;
        height: 190px;
        border-radius: 50%;
        background: rgba(198,165,104,.12);
        filter: blur(45px);
        animation: art-breathe 4s ease-in-out infinite;
      }

      .art-rays {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        pointer-events: none;
        animation: art-rotate 35s linear infinite;
      }

      .art-rays i {
        position: absolute;
        width: 1px;
        height: 190px;
        background: linear-gradient(to bottom, transparent, rgba(232,213,165,.24), transparent);
      }

      .art-rays i:nth-child(2) { transform: rotate(45deg); }
      .art-rays i:nth-child(3) { transform: rotate(90deg); }
      .art-rays i:nth-child(4) { transform: rotate(135deg); }
      .art-rays i:nth-child(5) { transform: rotate(22.5deg); opacity: .5; }
      .art-rays i:nth-child(6) { transform: rotate(67.5deg); opacity: .5; }
      .art-rays i:nth-child(7) { transform: rotate(112.5deg); opacity: .5; }
      .art-rays i:nth-child(8) { transform: rotate(157.5deg); opacity: .5; }

      .art-orbit {
        position: absolute;
        width: 150px;
        height: 150px;
        border: 1px solid rgba(198,165,104,.22);
        border-radius: 50%;
        pointer-events: none;
      }

      .art-orbit-one {
        animation: art-rotate 14s linear infinite;
      }

      .art-orbit-two {
        width: 174px;
        height: 90px;
        border-color: rgba(198,165,104,.16);
        transform: rotate(-35deg);
        animation: art-rotate-reverse 19s linear infinite;
      }

      .art-frame {
        position: relative;
        z-index: 2;
        width: 112px;
        height: 112px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        padding: 5px;
        background: conic-gradient(from 0deg, #f5e4ad, #89652f, #fff1bd, #a77a35, #f5e4ad);
        box-shadow: 0 0 24px rgba(198,165,104,.32), inset 0 0 8px rgba(255,255,255,.35);
        animation: frame-float 4s ease-in-out infinite;
      }

      .art-frame::before {
        content: "";
        position: absolute;
        inset: -8px;
        border: 1px solid rgba(232,213,165,.5);
        border-radius: 50%;
        border-style: dashed;
        animation: art-rotate 22s linear infinite;
      }

      .art-frame-outer {
        width: 100%;
        height: 100%;
        padding: 4px;
        border-radius: 50%;
        background: linear-gradient(145deg, rgba(255,255,255,.7), rgba(0,0,0,.55));
      }

      .art-frame-middle {
        width: 100%;
        height: 100%;
        padding: 4px;
        border-radius: 50%;
        background: linear-gradient(135deg, #d9c18c, #5c4428, #f4e3b1);
      }

      .art-frame-inner {
        width: 100%;
        height: 100%;
        padding: 4px;
        border-radius: 50%;
        background: #0c0a10;
      }

      .art-avatar-placeholder {
        width: 100%;
        height: 100%;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background:
          radial-gradient(circle at 30% 20%, rgba(255,255,255,.17), transparent 35%),
          radial-gradient(circle at center, #3b3042, #17121e 72%);
        border: 1px solid rgba(255,255,255,.16);
      }

      .art-avatar-placeholder span {
        color: #f0d99f;
        font-size: 37px;
        text-shadow: 0 0 20px rgba(240,217,159,.6);
      }

      .art-corner {
        position: absolute;
        z-index: 3;
        color: #f5dfa4;
        font-size: 14px;
        text-shadow: 0 0 12px currentColor;
      }

      .corner-top-left { top: -5px; left: 26px; }
      .corner-top-right { top: -5px; right: 26px; }
      .corner-bottom-left { bottom: -5px; left: 26px; }
      .corner-bottom-right { bottom: -5px; right: 26px; }

      .art-decoration {
        position: absolute;
        z-index: 3;
        color: #f2dca6;
        text-shadow: 0 0 12px currentColor;
        animation: decoration-float 3s ease-in-out infinite;
      }

      .art-decoration-one { top: 24px; left: 20%; }
      .art-decoration-two { bottom: 25px; right: 20%; animation-delay: .6s; }
      .art-decoration-three { top: 42px; right: 28%; animation-delay: 1s; }
      .art-decoration-four { bottom: 34px; left: 27%; animation-delay: 1.5s; }

      /* Title artwork */

      .title-artwork {
        align-content: center;
        gap: 10px;
        background:
          radial-gradient(ellipse at center, rgba(198,165,104,.17), transparent 65%),
          #100d15;
      }

      .title-art-emblem {
        position: relative;
        z-index: 2;
        display: grid;
        place-items: center;
      }

      .title-emblem-ring {
        width: 65px;
        height: 65px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        border: 1px solid rgba(232,213,165,.6);
        outline: 1px solid rgba(232,213,165,.2);
        outline-offset: 5px;
        color: #f1d99e;
        font-size: 28px;
        background: radial-gradient(circle, rgba(198,165,104,.22), rgba(15,12,19,.8));
        box-shadow: 0 0 25px rgba(198,165,104,.2), inset 0 0 20px rgba(198,165,104,.12);
        animation: emblem-pulse 3s ease-in-out infinite;
      }

      .title-art-name {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 11px;
        max-width: 90%;
      }

      .title-art-name strong {
        color: #f1dfb7;
        font-size: 12px;
        letter-spacing: 1.7px;
        text-transform: uppercase;
        text-align: center;
      }

      .title-art-line {
        width: 25px;
        height: 1px;
        background: linear-gradient(90deg, transparent, #c6a568);
      }

      .title-art-line:last-child {
        transform: rotate(180deg);
      }

      .title-art-subtitle {
        position: relative;
        z-index: 2;
        color: #99866a;
        font-size: 8px;
        letter-spacing: 3px;
      }

      .title-art-stars span {
        position: absolute;
        z-index: 2;
        color: #f3dda7;
        animation: decoration-float 3s ease-in-out infinite;
      }

      .title-art-stars span:nth-child(1) { top: 23px; left: 18%; }
      .title-art-stars span:nth-child(2) { top: 50px; right: 20%; animation-delay: .5s; }
      .title-art-stars span:nth-child(3) { bottom: 30px; left: 23%; animation-delay: 1s; }
      .title-art-stars span:nth-child(4) { top: 30px; right: 33%; }
      .title-art-stars span:nth-child(5) { bottom: 27px; right: 25%; animation-delay: 1.2s; }
      .title-art-stars span:nth-child(6) { top: 65px; left: 30%; animation-delay: .8s; }

      .title-art-shine {
        position: absolute;
        inset: -50%;
        background: linear-gradient(115deg, transparent 43%, rgba(255,255,255,.12) 50%, transparent 57%);
        transform: translateX(-80%);
        animation: artwork-shine 6s ease-in-out infinite;
        pointer-events: none;
      }

      /* Common */

      .art-common .art-frame {
        background: conic-gradient(from 0deg, #e5d5b4, #87765e, #f4e6c9, #8d795c, #e5d5b4);
        box-shadow: 0 0 20px rgba(190,170,145,.2);
      }

      .art-common .art-glow {
        background: rgba(190,170,145,.1);
      }

      .art-common .title-emblem-ring {
        border-color: rgba(210,190,155,.6);
        color: #d8c49c;
      }

      /* Rare - icy blue */

      .art-rare {
        background:
          radial-gradient(ellipse at center, rgba(80,160,220,.2), transparent 68%),
          #0b111b;
      }

      .art-rare .art-glow {
        background: rgba(75,160,230,.2);
      }

      .art-rare .art-orbit {
        border-color: rgba(110,190,245,.4);
        box-shadow: 0 0 18px rgba(110,190,245,.12);
      }

      .art-rare .art-frame {
        background: conic-gradient(from 0deg, #e7f8ff, #4d86c3, #c8efff, #4876a6, #e7f8ff);
        box-shadow: 0 0 30px rgba(110,174,230,.4);
      }

      .art-rare .art-frame-middle {
        background: linear-gradient(135deg, #d5f0ff, #3f6f9e, #a4d5fa);
      }

      .art-rare .art-avatar-placeholder {
        background: radial-gradient(circle at 35% 25%, #304e70, #101722 70%);
      }

      .art-rare .art-avatar-placeholder span,
      .art-rare .art-decoration,
      .art-rare .art-corner,
      .art-rare .title-art-stars span {
        color: #c8edff;
        text-shadow: 0 0 13px #72bce9;
      }

      .art-rare .title-emblem-ring {
        color: #c8edff;
        border-color: rgba(130,200,245,.7);
        box-shadow: 0 0 25px rgba(90,170,230,.2);
      }

      .art-rare .title-art-name strong {
        color: #d8f1ff;
      }

      .art-rare .title-art-subtitle {
        color: #80a9c5;
      }

      /* Epic - amethyst */

      .art-epic {
        background:
          radial-gradient(ellipse at center, rgba(118,82,168,.3), transparent 68%),
          #100b19;
      }

      .art-epic .art-glow {
        background: rgba(140,80,210,.22);
      }

      .art-epic .art-orbit {
        border-color: rgba(180,130,245,.48);
        box-shadow: 0 0 25px rgba(166,117,225,.18);
      }

      .art-epic .art-frame {
        background: conic-gradient(from 0deg, #efd9ff, #7045a9, #d9b8ff, #4b286f, #efd9ff);
        box-shadow: 0 0 35px rgba(166,117,225,.48);
      }

      .art-epic .art-frame-middle {
        background: linear-gradient(135deg, #e4caff, #7045a9, #b68ce8);
      }

      .art-epic .art-avatar-placeholder {
        background: radial-gradient(circle at 35% 25%, #553b76, #17101f 70%);
      }

      .art-epic .art-avatar-placeholder span,
      .art-epic .art-decoration,
      .art-epic .art-corner,
      .art-epic .title-art-stars span {
        color: #e1c2ff;
        text-shadow: 0 0 15px #a875e1;
      }

      .art-epic .title-emblem-ring {
        color: #e1c2ff;
        border-color: rgba(190,145,245,.7);
        box-shadow: 0 0 30px rgba(166,117,225,.3);
      }

      .art-epic .title-art-name strong {
        color: #e7d4ff;
      }

      .art-epic .title-art-subtitle {
        color: #a58ac4;
      }

      .art-epic .art-rays i {
        background: linear-gradient(to bottom, transparent, rgba(180,130,245,.3), transparent);
      }

      /* Legendary - celestial gold */

      .art-legendary {
        background:
          radial-gradient(ellipse at center, rgba(198,165,104,.3), transparent 65%),
          #15100d;
      }

      .art-legendary .art-glow {
        background: rgba(245,194,90,.25);
        width: 210px;
        height: 210px;
      }

      .art-legendary .art-orbit {
        width: 165px;
        height: 165px;
        border-color: rgba(241,210,137,.7);
        box-shadow: 0 0 25px rgba(241,210,137,.25), inset 0 0 25px rgba(241,210,137,.1);
      }

      .art-legendary .art-orbit-two {
        width: 185px;
        height: 90px;
      }

      .art-legendary .art-frame {
        width: 120px;
        height: 120px;
        background: conic-gradient(from 0deg, #fff1bd, #8b632c, #f8e7ae, #9d7137, #fff1bd);
        box-shadow: 0 0 40px rgba(232,194,108,.58), inset 0 0 12px rgba(255,255,255,.55);
        animation: legendary-frame 4s ease-in-out infinite;
      }

      .art-legendary .art-frame-middle {
        background: linear-gradient(135deg, #fff1bd, #88602c, #f6e2a4);
      }

      .art-legendary .art-avatar-placeholder {
        background: radial-gradient(circle at 35% 25%, #6d4e2d, #1b130c 70%);
      }

      .art-legendary .art-avatar-placeholder span,
      .art-legendary .art-decoration,
      .art-legendary .art-corner,
      .art-legendary .title-art-stars span {
        color: #fff0b9;
        text-shadow: 0 0 18px #f4d27c;
      }

      .art-legendary .title-emblem-ring {
        width: 72px;
        height: 72px;
        color: #fff0b9;
        border-color: rgba(255,225,155,.85);
        box-shadow: 0 0 35px rgba(232,194,108,.4), inset 0 0 20px rgba(232,194,108,.2);
      }

      .art-legendary .title-art-name strong {
        color: #fff0c5;
        text-shadow: 0 0 15px rgba(232,194,108,.35);
      }

      .art-legendary .title-art-subtitle {
        color: #d2ae6b;
      }

      .legendary-halo {
        position: absolute;
        width: 185px;
        height: 185px;
        border: 1px solid rgba(255,224,153,.5);
        border-radius: 50%;
        box-shadow: 0 0 35px rgba(255,213,120,.13), inset 0 0 35px rgba(255,213,120,.1);
        animation: art-rotate 25s linear infinite;
      }

      .legendary-flare {
        position: absolute;
        z-index: 4;
        color: #fff0b9;
        text-shadow: 0 0 15px #f4d27c;
        animation: legendary-flare 3s ease-in-out infinite;
      }

      .flare-one { top: 22px; left: 23%; }
      .flare-two { bottom: 25px; right: 22%; animation-delay: .8s; }
      .flare-three { top: 38px; right: 25%; animation-delay: 1.5s; }
      .flare-four { bottom: 35px; left: 25%; animation-delay: 2s; }

      /* Obsidian - black and silver */

      .art-obsidian-crest {
        background:
          radial-gradient(ellipse at center, rgba(140,155,180,.2), transparent 65%),
          #090b11;
      }

      .art-obsidian-crest .art-glow {
        background: rgba(150,170,200,.2);
      }

      .art-obsidian-crest .art-frame {
        background: conic-gradient(from 0deg, #f1f3f7, #3d4655, #c5d0df, #171c26, #f1f3f7);
        box-shadow: 0 0 32px rgba(160,180,210,.4);
      }

      .art-obsidian-crest .art-frame-middle {
        background: linear-gradient(135deg, #dce3ec, #343b48, #9caabd);
      }

      .art-obsidian-crest .art-avatar-placeholder {
        background: radial-gradient(circle at 35% 25%, #394454, #090b11 70%);
      }

      .art-obsidian-crest .art-avatar-placeholder span,
      .art-obsidian-crest .art-decoration,
      .art-obsidian-crest .art-corner {
        color: #e2e8f0;
        text-shadow: 0 0 14px #b6c4d9;
      }

      .art-obsidian-crest .art-orbit {
        border-color: rgba(185,200,220,.4);
      }

      /* Royal insignia - purple crystal */

      .art-royal-insignia {
        background:
          radial-gradient(ellipse at center, rgba(145,80,200,.3), transparent 65%),
          #100a18;
      }

      .art-royal-insignia .art-frame {
        background: conic-gradient(from 0deg, #f7dfff, #7945ae, #e9c5ff, #3e205e, #f7dfff);
        box-shadow: 0 0 38px rgba(160,90,220,.5);
      }

      .art-royal-insignia .art-frame-middle {
        background: linear-gradient(135deg, #efd4ff, #7045a9, #b68ce8);
      }

      .art-royal-insignia .art-avatar-placeholder {
        background: radial-gradient(circle at 35% 25%, #593b77, #120b1b 70%);
      }

      .art-royal-insignia .art-avatar-placeholder span,
      .art-royal-insignia .art-decoration,
      .art-royal-insignia .art-corner {
        color: #f0d6ff;
        text-shadow: 0 0 16px #b77ae9;
      }

      /* Gilded entry - antique gold */

      .art-gilded-entry .art-frame {
        background: conic-gradient(from 0deg, #fff0b6, #a77a35, #f8d98b, #63451f, #fff0b6);
        box-shadow: 0 0 28px rgba(198,165,104,.42);
      }

      .art-gilded-entry .art-frame-middle {
        background: linear-gradient(135deg, #f5df9e, #8d642e, #d7b66b);
      }

      /* Eternal Vault - cosmic */

      .art-eternal-vault {
        background:
          radial-gradient(ellipse at center, rgba(198,165,104,.3), transparent 65%),
          radial-gradient(ellipse at 80% 20%, rgba(118,82,168,.2), transparent 40%),
          #0d0b14;
      }

      .art-eternal-vault .art-frame {
        background: conic-gradient(from 0deg, #fff1bd, #8b632c, #f8e7ae, #7652a8, #fff1bd);
        box-shadow: 0 0 45px rgba(232,194,108,.5), 0 0 65px rgba(118,82,168,.2);
      }

      .art-eternal-vault .art-frame-middle {
        background: linear-gradient(135deg, #fff1bd, #8b632c, #c6a568);
      }

      .art-eternal-vault .art-avatar-placeholder {
        background: radial-gradient(circle at 35% 25%, #604b6f, #100c17 70%);
      }

      .art-eternal-vault .art-avatar-placeholder span {
        color: #fff0b9;
        text-shadow: 0 0 20px #f4d27c;
      }

      /* Locked rewards */

      .art-locked .art-frame,
      .art-locked .title-art-emblem,
      .art-locked .title-art-name,
      .art-locked .title-art-subtitle {
        filter: grayscale(1);
        opacity: .38;
      }

      .art-lock {
        position: absolute;
        inset: 0;
        z-index: 8;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 7px;
        background: rgba(5,4,8,.42);
        backdrop-filter: blur(2px);
        color: rgba(255,255,255,.8);
      }

      .art-lock span {
        display: grid;
        place-items: center;
        width: 35px;
        height: 35px;
        border: 1px solid rgba(255,255,255,.25);
        border-radius: 50%;
        background: rgba(0,0,0,.35);
        font-size: 18px;
      }

      .art-lock small {
        font-size: 7px;
        letter-spacing: 1.5px;
        font-weight: 800;
      }

      .reward-card-content {
        padding: 18px 17px 17px;
      }

      .reward-name-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .reward-card-content h3 {
        margin: 0;
        font-size: 16px;
        letter-spacing: .3px;
      }

      .equipped-check {
        display: grid;
        place-items: center;
        width: 21px;
        height: 21px;
        flex-shrink: 0;
        border-radius: 50%;
        color: #8bc69c;
        background: rgba(139,198,156,.12);
        border: 1px solid rgba(139,198,156,.35);
        font-size: 11px;
      }

      .reward-card-content p {
        min-height: 38px;
        color: #89818e;
        font-size: 11px;
        line-height: 1.7;
        margin: 8px 0 14px;
      }

      .reward-card-status {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        min-height: 15px;
        margin-bottom: 13px;
        font-size: 8px;
        letter-spacing: 1.3px;
        font-weight: 900;
      }

      .status-unlocked,
      .status-locked {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }

      .status-unlocked { color: #8bc69c; }
      .status-locked { color: #756d79; }
      .status-equipped { color: var(--vault-light-gold); }

      .status-unlocked i,
      .status-locked i {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: currentColor;
      }

      .reward-equip-button {
        width: 100%;
        border: 1px solid rgba(198,165,104,.48);
        border-radius: 5px;
        padding: 11px;
        background: rgba(198,165,104,.09);
        color: var(--vault-light-gold);
        font-size: 9px;
        font-weight: 900;
        letter-spacing: 1.5px;
        cursor: pointer;
        transition: .2s ease;
      }

      .reward-equip-button:not(:disabled):hover {
        background: rgba(198,165,104,.2);
        border-color: var(--vault-light-gold);
        box-shadow: 0 0 18px rgba(198,165,104,.12);
      }

      .reward-equip-button:disabled {
        opacity: .35;
        cursor: not-allowed;
      }

      .reward-equip-button.button-equipped {
        color: #8bc69c;
        border-color: rgba(139,198,156,.4);
        background: rgba(139,198,156,.07);
      }

      .rewards-empty {
        display: grid;
        justify-items: center;
        gap: 9px;
        padding: 38px;
        text-align: center;
        color: #817987;
        border: 1px dashed #342b3b;
        border-radius: 10px;
        font-size: 13px;
      }

      .rewards-empty > span {
        color: var(--vault-gold);
        font-size: 25px;
      }

      .rewards-empty strong {
        color: #c7bdca;
      }

      .rewards-empty p {
        margin: 0;
        font-size: 11px;
      }

      .rewards-signin {
        text-align: center;
        max-width: 480px;
        margin: 90px auto;
        padding: 45px 25px;
        border: 1px solid rgba(198,165,104,.2);
        border-radius: 14px;
        background: #100d16;
      }

      .signin-symbol {
        color: var(--vault-gold);
        font-size: 45px;
        margin-bottom: 12px;
        text-shadow: 0 0 25px rgba(198,165,104,.4);
        animation: emblem-pulse 3s infinite;
      }

      .rewards-signin h2 {
        font-size: 25px;
      }

      .rewards-signin p {
        color: #99929e;
        font-size: 13px;
      }

      .rewards-signin a {
        display: inline-block;
        margin-top: 20px;
        padding: 12px 25px;
        border: 1px solid var(--vault-gold);
        color: var(--vault-light-gold);
        text-decoration: none;
        font-size: 10px;
        letter-spacing: 2px;
        border-radius: 5px;
        transition: .2s ease;
      }

      .rewards-signin a:hover {
        background: rgba(198,165,104,.12);
        box-shadow: 0 0 20px rgba(198,165,104,.15);
      }

      .rewards-loading {
        min-height: 70vh;
        display: grid;
        align-content: center;
        justify-items: center;
        color: var(--vault-light-gold);
      }

      .loading-rune {
        font-size: 48px;
        animation: emblem-pulse 2s infinite;
      }

      .rewards-loading p {
        color: #99929e;
        letter-spacing: 3px;
        font-size: 10px;
      }

      .loading-line {
        width: 100px;
        height: 2px;
        background: linear-gradient(90deg, transparent, #c6a568, transparent);
        animation: loading-sweep 1.5s ease-in-out infinite;
      }

      .rewards-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 15px;
        margin-top: 70px;
        padding-top: 20px;
        border-top: 1px solid rgba(198,165,104,.15);
        color: #625a68;
        font-size: 8px;
        letter-spacing: 2px;
      }

      .rewards-footer > div {
        display: flex;
        align-items: center;
        gap: 9px;
      }

      .footer-symbol {
        color: var(--vault-gold);
        font-size: 15px;
      }

      .rewards-footer strong {
        color: #a99a82;
        font-size: 9px;
      }

      @keyframes art-rotate {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      @keyframes art-rotate-reverse {
        from { transform: rotate(360deg); }
        to { transform: rotate(0deg); }
      }

      @keyframes frame-float {
        0%, 100% { transform: translateY(0) scale(1); }
        50% { transform: translateY(-4px) scale(1.025); }
      }

      @keyframes legendary-frame {
        0%, 100% {
          transform: scale(1);
          filter: brightness(1);
          box-shadow: 0 0 30px rgba(232,194,108,.45);
        }
        50% {
          transform: scale(1.045);
          filter: brightness(1.25);
          box-shadow: 0 0 48px rgba(255,218,125,.7);
        }
      }

      @keyframes art-breathe {
        0%, 100% { opacity: .55; transform: scale(.9); }
        50% { opacity: 1; transform: scale(1.15); }
      }

      @keyframes decoration-float {
        0%, 100% { opacity: .45; transform: translateY(3px) scale(.85); }
        50% { opacity: 1; transform: translateY(-5px) scale(1.2); }
      }

      @keyframes legendary-flare {
        0%, 100% { opacity: .4; transform: scale(.75) rotate(0deg); }
        50% { opacity: 1; transform: scale(1.35) rotate(25deg); }
      }

      @keyframes emblem-pulse {
        0%, 100% { transform: scale(1); filter: brightness(1); }
        50% { transform: scale(1.06); filter: brightness(1.3); }
      }

      @keyframes artwork-shine {
        0%, 35% { transform: translateX(-80%); }
        65%, 100% { transform: translateX(80%); }
      }

      @keyframes title-glimmer {
        0%, 100% { box-shadow: 0 0 0 rgba(198,165,104,0); }
        50% { box-shadow: 0 0 17px rgba(198,165,104,.12); }
      }

      @keyframes preview-frame-glow {
        0%, 100% { filter: brightness(1); }
        50% { filter: brightness(1.2); }
      }

      @keyframes preview-ring {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      @keyframes live-pulse {
        0%, 100% { opacity: 1; box-shadow: 0 0 8px #8bc69c; }
        50% { opacity: .45; box-shadow: 0 0 2px #8bc69c; }
      }

      @keyframes loading-sweep {
        0% { transform: scaleX(.35); opacity: .35; }
        50% { transform: scaleX(1); opacity: 1; }
        100% { transform: scaleX(.35); opacity: .35; }
      }

      @media (max-width: 850px) {
        .rewards-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .rewards-header {
          align-items: flex-start;
        }

        .rewards-header-count {
          width: 210px;
        }
      }

      @media (max-width: 650px) {
        .rewards-page {
          padding: 35px 15px;
        }

        .rewards-header {
          flex-direction: column;
        }

        .rewards-header-count {
          width: 100%;
        }

        .collection-overview {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 18px;
        }

        .overview-divider {
          display: none;
        }

        .rewards-controls {
          align-items: flex-start;
          flex-direction: column;
        }

        .preview-content {
          flex-wrap: wrap;
        }

        .preview-profile-link {
          margin-left: 112px;
        }

        .rewards-grid {
          grid-template-columns: 1fr;
        }

        .frame-artwork,
        .title-artwork {
          height: 200px;
        }

        .rewards-footer,
        .preview-bottom-line {
          flex-direction: column;
          align-items: flex-start;
        }

        .reward-section-heading {
          align-items: flex-start;
        }
      }

      @media (max-width: 390px) {
        .preview-profile-link {
          margin-left: 0;
        }

        .preview-avatar-frame {
          width: 78px;
          height: 78px;
        }

        .reward-card-top {
          padding-left: 12px;
          padding-right: 12px;
        }

        .reward-card-content {
          padding-left: 13px;
          padding-right: 13px;
        }
      }

      .achievement-vault-section {
        margin: 0 0 42px;
        padding: 27px;
        border: 1px solid rgba(198,165,104,.2);
        border-radius: 14px;
        background: linear-gradient(145deg, rgba(24,18,31,.94), rgba(12,10,17,.96));
        box-shadow: 0 18px 55px rgba(0,0,0,.2);
      }
      .achievement-vault-heading { display:flex; justify-content:space-between; align-items:flex-end; gap:18px; margin-bottom:22px; }
      .achievement-vault-heading h2 { margin:8px 0 5px; font-family:Georgia,serif; font-size:25px; letter-spacing:2px; color:#f1e7d5; }
      .achievement-vault-heading p { margin:0; color:#918798; font-size:12px; }
      .achievement-vault-count { white-space:nowrap; color:#a99daf; font-size:10px; letter-spacing:1px; }
      .achievement-vault-count strong { color:#e8d5a5; font: bold 28px Georgia,serif; margin-right:5px; }
      .achievement-filter-row { display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap; margin-bottom:18px; }
      .achievement-category-buttons { display:flex; gap:7px; flex-wrap:wrap; }
      .achievement-category-buttons button { padding:9px 12px; border:1px solid rgba(198,165,104,.18); border-radius:5px; background:#100d16; color:#9b91a6; font-size:10px; cursor:pointer; }
      .achievement-category-buttons button.active { color:#f0dcae; border-color:rgba(198,165,104,.55); background:rgba(198,165,104,.12); }
      .achievement-live-stats { display:flex; gap:15px; color:#77707d; font-size:8px; letter-spacing:1px; }
      .achievement-live-stats strong { color:#d5bd8c; font-size:13px; margin-right:4px; }
      .achievement-vault-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:13px; }
      .achievement-vault-card { min-width:0; position:relative; padding:16px; overflow:hidden; border:1px solid rgba(198,165,104,.17); border-radius:9px; background:linear-gradient(145deg,rgba(28,22,35,.9),rgba(13,11,18,.96)); }
      .achievement-vault-card::before { content:""; position:absolute; inset:0 12% auto; height:1px; background:linear-gradient(90deg,transparent,rgba(232,213,165,.35),transparent); }
      .achievement-vault-card.is-locked { opacity:.78; }
      .achievement-vault-card.rarity-rare { border-color:rgba(101,169,237,.25); }
      .achievement-vault-card.rarity-epic { border-color:rgba(177,138,239,.28); }
      .achievement-vault-card.rarity-legendary { border-color:rgba(229,191,114,.34); box-shadow:inset 0 0 24px rgba(198,165,104,.035); }
      .achievement-vault-card-top { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
      .achievement-vault-icon { display:grid; place-items:center; width:38px; height:38px; border-radius:8px; background:rgba(198,165,104,.1); font-size:20px; }
      .achievement-vault-rarity { color:#c6a568; font-size:8px; letter-spacing:1px; text-transform:uppercase; }
      .achievement-vault-status { margin-left:auto; font-size:7px; letter-spacing:1px; }
      .achievement-vault-status.done { color:#9bd5a5; } .achievement-vault-status.pending { color:#8d8494; }
      .achievement-vault-card h3 { margin:13px 0 6px; color:#eee5d8; font:600 14px Georgia,serif; }
      .achievement-vault-description { min-height:32px; margin:0; color:#918798; font-size:10px; line-height:1.55; }
      .achievement-vault-date { margin:13px 0 0; color:#9bd5a5; font-size:9px; }
      .achievement-vault-progress { margin-top:14px; }
      .achievement-vault-progress > div:first-child { display:flex; justify-content:space-between; color:#8e8495; font-size:8px; letter-spacing:.8px; margin-bottom:7px; }
      .achievement-vault-progress strong { color:#d9c79e; font-size:9px; }
      .achievement-vault-track { height:4px; overflow:hidden; border-radius:10px; background:#292330; }
      .achievement-vault-track i { display:block; height:100%; border-radius:10px; background:linear-gradient(90deg,#7652a8,#c6a568); box-shadow:0 0 9px rgba(198,165,104,.35); }
      .achievement-vault-rewards { display:flex; flex-direction:column; gap:5px; margin-top:14px; padding-top:11px; border-top:1px solid rgba(198,165,104,.1); }
      .achievement-rewards-label { color:#776d80; font-size:7px; letter-spacing:1.4px; }
      .achievement-reward-chip { display:flex; align-items:center; gap:5px; color:#cfc0a1; font-size:9px; }
      .achievement-reward-chip small { margin-left:auto; color:#8c8290; font-size:6px; letter-spacing:.8px; }
      .achievement-reward-chip.earned { color:#e8d5a5; }
      .achievement-no-reward { color:#766d7b; font-size:8px; }
      @media (max-width: 900px) { .achievement-vault-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
      @media (max-width: 600px) { .achievement-vault-section { padding:17px; } .achievement-vault-heading { align-items:flex-start; flex-direction:column; } .achievement-vault-grid { grid-template-columns:1fr; } .achievement-live-stats { width:100%; justify-content:space-between; } }


      /* Six visual identities shared across the reward collection. */
      .family-gilded { --family-a:#fff0b5; --family-b:#9b7134; --family-c:#f5d98e; --family-glow:rgba(218,175,91,.38); }
      .family-obsidian { --family-a:#e4e8f0; --family-b:#343744; --family-c:#aeb6c5; --family-glow:rgba(166,184,211,.34); }
      .family-amethyst { --family-a:#e6c6ff; --family-b:#7045a2; --family-c:#c49aef; --family-glow:rgba(166,112,224,.4); }
      .family-emerald { --family-a:#d9ffd9; --family-b:#176b4a; --family-c:#83d6a5; --family-glow:rgba(64,190,126,.36); }
      .family-frost { --family-a:#e5f7ff; --family-b:#477eaa; --family-c:#a8e4f5; --family-glow:rgba(104,194,235,.38); }
      .family-celestial { --family-a:#fff1bd; --family-b:#7652a8; --family-c:#f7d77e; --family-glow:rgba(238,193,93,.48); }
      .frame-artwork[class*="family-"] .art-frame { background:conic-gradient(from 0deg,var(--family-a),var(--family-b),var(--family-c),var(--family-b),var(--family-a)); box-shadow:0 0 28px var(--family-glow),inset 0 0 8px rgba(255,255,255,.35); }
      .frame-artwork[class*="family-"] .art-frame-middle { background:linear-gradient(135deg,var(--family-a),var(--family-b),var(--family-c)); }
      .frame-artwork[class*="family-"] .art-glow { background:var(--family-glow); }
      .frame-artwork[class*="family-"] .art-orbit { border-color:color-mix(in srgb,var(--family-c) 45%,transparent); }
      .frame-artwork[class*="family-"] .art-corner,.frame-artwork[class*="family-"] .art-decoration { color:var(--family-a); }
      .title-artwork[class*="family-"] .title-emblem-ring { border-color:var(--family-c); color:var(--family-a); background:radial-gradient(circle,var(--family-glow),rgba(15,12,19,.88)); box-shadow:0 0 28px var(--family-glow),inset 0 0 18px var(--family-glow); }
      .title-artwork[class*="family-"] .title-art-name strong,.title-artwork[class*="family-"] .title-art-stars span { color:var(--family-a); }
      .title-artwork[class*="family-"] .title-art-line { background:linear-gradient(90deg,transparent,var(--family-c)); }
      .title-artwork[class*="family-"] .art-glow { background:var(--family-glow); }
      .preview-avatar-frame[class*="family-"] { background:conic-gradient(from 0deg,var(--family-a),var(--family-b),var(--family-c),var(--family-b),var(--family-a)); box-shadow:0 0 28px var(--family-glow); }
      .preview-title.family-gilded { --family-a:#fff0b5; --family-b:#9b7134; --family-c:#f5d98e; --family-glow:rgba(218,175,91,.38); color:#f5dfaa; border-color:rgba(218,175,91,.4); }
      .preview-title.family-obsidian { --family-a:#e4e8f0; --family-b:#343744; --family-c:#aeb6c5; --family-glow:rgba(166,184,211,.34); color:#d5deed; border-color:rgba(166,184,211,.4); }
      .preview-title.family-amethyst { --family-a:#e6c6ff; --family-b:#7045a2; --family-c:#c49aef; --family-glow:rgba(166,112,224,.4); color:#dfc4ff; border-color:rgba(166,112,224,.4); }
      .preview-title.family-emerald { --family-a:#d9ffd9; --family-b:#176b4a; --family-c:#83d6a5; --family-glow:rgba(64,190,126,.36); color:#b6f0ca; border-color:rgba(64,190,126,.4); }
      .preview-title.family-frost { --family-a:#e5f7ff; --family-b:#477eaa; --family-c:#a8e4f5; --family-glow:rgba(104,194,235,.38); color:#c8f1ff; border-color:rgba(104,194,235,.4); }
      .preview-title.family-celestial { --family-a:#fff1bd; --family-b:#7652a8; --family-c:#f7d77e; --family-glow:rgba(238,193,93,.48); color:#ffe9ae; border-color:rgba(238,193,93,.45); }

      /* Premium frame upgrade: thicker metal, layered bevels and gemstone details. */
      .frame-artwork .art-frame {
        width: 140px;
        height: 140px;
        padding: 7px;
        box-shadow:
          0 0 34px var(--family-glow, rgba(198,165,104,.42)),
          0 0 12px rgba(255,255,255,.13),
          inset 0 0 0 2px rgba(255,255,255,.42),
          inset 0 0 12px rgba(0,0,0,.72);
      }

      .frame-artwork .art-frame::before {
        inset: -10px;
        border: 2px solid color-mix(in srgb, var(--family-c, #e8d5a5) 72%, transparent);
        border-style: double;
        box-shadow: 0 0 14px var(--family-glow, rgba(198,165,104,.3));
      }

      .frame-artwork .art-frame::after {
        content: "";
        position: absolute;
        inset: -16px;
        border: 1px solid color-mix(in srgb, var(--family-a, #fff0b5) 48%, transparent);
        border-radius: 50%;
        box-shadow: 0 0 18px var(--family-glow, rgba(198,165,104,.25));
        pointer-events: none;
      }

      .frame-artwork .art-frame-outer {
        padding: 5px;
        background: linear-gradient(145deg, rgba(255,255,255,.92), rgba(20,15,25,.88) 42%, rgba(255,255,255,.42));
        box-shadow: inset 0 0 0 1px rgba(255,255,255,.55), 0 1px 5px rgba(0,0,0,.7);
      }

      .frame-artwork .art-frame-middle {
        padding: 5px;
        box-shadow: inset 0 0 0 1px rgba(255,255,255,.38), inset 0 0 9px rgba(0,0,0,.5);
      }

      .frame-artwork .art-frame-inner {
        padding: 5px;
        background: linear-gradient(145deg, rgba(255,255,255,.2), #08070c 38%, #21182a);
        box-shadow: inset 0 0 0 1px rgba(255,255,255,.2), 0 0 0 1px rgba(0,0,0,.8);
      }

      .frame-artwork .art-avatar-placeholder {
        border: 2px solid color-mix(in srgb, var(--family-a, #fff0b5) 48%, rgba(255,255,255,.18));
        box-shadow: inset 0 0 18px rgba(0,0,0,.65), 0 0 10px var(--family-glow, rgba(198,165,104,.22));
      }

      .frame-artwork .art-avatar-placeholder span {
        font-size: 43px;
        filter: drop-shadow(0 2px 3px rgba(0,0,0,.75));
      }

      .frame-artwork .art-corner {
        font-size: 18px;
        filter: drop-shadow(0 0 5px var(--family-glow, rgba(198,165,104,.6)));
      }

      .frame-artwork .corner-top-left { top: -8px; left: 31px; }
      .frame-artwork .corner-top-right { top: -8px; right: 31px; }
      .frame-artwork .corner-bottom-left { bottom: -8px; left: 31px; }
      .frame-artwork .corner-bottom-right { bottom: -8px; right: 31px; }

      .frame-artwork .art-gem {
        position: absolute;
        z-index: 5;
        color: var(--family-a, #fff0b5);
        font-size: 11px;
        line-height: 1;
        text-shadow: 0 0 7px var(--family-glow, rgba(198,165,104,.65)), 0 1px 2px #000;
        -webkit-text-stroke: .35px rgba(255,255,255,.5);
      }

      .frame-artwork .art-gem-top { top: -15px; left: 50%; transform: translateX(-50%); font-size: 14px; }
      .frame-artwork .art-gem-right { right: -15px; top: 50%; transform: translateY(-50%); }
      .frame-artwork .art-gem-bottom { bottom: -15px; left: 50%; transform: translateX(-50%); font-size: 14px; }
      .frame-artwork .art-gem-left { left: -15px; top: 50%; transform: translateY(-50%); }

      .frame-artwork .art-decoration { font-size: 17px; }
      .frame-artwork .art-decoration-one { top: 15px; left: 17%; }
      .frame-artwork .art-decoration-two { bottom: 15px; right: 17%; }
      .frame-artwork .art-decoration-three { top: 33px; right: 22%; }
      .frame-artwork .art-decoration-four { bottom: 24px; left: 22%; }

      .frame-artwork.art-legendary .art-frame {
        width: 148px;
        height: 148px;
        box-shadow:
          0 0 42px var(--family-glow, rgba(238,193,93,.55)),
          0 0 78px color-mix(in srgb, var(--family-glow, rgba(238,193,93,.4)) 58%, transparent),
          inset 0 0 0 2px rgba(255,255,255,.62),
          inset 0 0 15px rgba(0,0,0,.7);
      }

      .frame-artwork.art-legendary .art-frame::before { inset: -12px; border-width: 2px; }
      .frame-artwork.art-legendary .art-frame::after { inset: -20px; border-width: 2px; }

      .preview-avatar-frame {
        width: 112px;
        height: 112px;
        padding: 8px;
        box-shadow: 0 0 30px var(--family-glow, rgba(198,165,104,.4)), inset 0 0 0 2px rgba(255,255,255,.32);
      }

      .preview-avatar-frame::before {
        inset: -8px;
        border: 2px double color-mix(in srgb, var(--family-c, #e8d5a5) 70%, transparent);
        box-shadow: 0 0 15px var(--family-glow, rgba(198,165,104,.28));
      }

      .preview-avatar-frame::after {
        content: "";
        position: absolute;
        inset: -13px;
        border: 1px solid color-mix(in srgb, var(--family-a, #fff0b5) 48%, transparent);
        border-radius: 50%;
        pointer-events: none;
        box-shadow: 0 0 14px var(--family-glow, rgba(198,165,104,.22));
      }

      .preview-frame-decoration { inset: -18px; font-size: 14px; }
      .preview-frame-decoration span:nth-child(5) { top: -2px; left: 50%; transform: translateX(-50%); font-size: 12px; }
      .preview-frame-decoration span:nth-child(6) { right: -2px; top: 50%; transform: translateY(-50%); font-size: 12px; }
      .preview-frame-decoration span:nth-child(7) { bottom: -2px; left: 50%; transform: translateX(-50%); font-size: 12px; }
      .preview-frame-decoration span:nth-child(8) { left: -2px; top: 50%; transform: translateY(-50%); font-size: 12px; }

      @media (max-width: 650px) {
        .frame-artwork .art-frame { width: 132px; height: 132px; }
        .frame-artwork.art-legendary .art-frame { width: 138px; height: 138px; }
      }

      @media (max-width: 390px) {
        .preview-avatar-frame { width: 88px; height: 88px; }
      }

      /* Profile preview: achievements */
      .preview-achievements {
        margin-top: 14px;
        padding-top: 12px;
        border-top: 1px solid rgba(198,165,104,.12);
        display: flex;
        flex-direction: column;
        gap: 9px;
        max-width: 420px;
      }
      .preview-achievements-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
      }
      .preview-achievements-label {
        color: #a99daf;
        font-size: 9px;
        letter-spacing: 1.6px;
        font-weight: 800;
      }
      .preview-achievements-count {
        color: #77717d;
        font-size: 11px;
      }
      .preview-achievements-count strong {
        color: var(--vault-light-gold);
        font-size: 15px;
      }
      .preview-achievements-track {
        height: 4px;
        border-radius: 10px;
        background: #292330;
        overflow: hidden;
      }
      .preview-achievements-track i {
        display: block;
        height: 100%;
        border-radius: 10px;
        background: linear-gradient(90deg, #7652a8, #c6a568, #f1d99e);
        box-shadow: 0 0 10px rgba(198,165,104,.4);
        transition: width .7s ease;
      }
      .preview-achievement-badges {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .preview-achievement-badge {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        font-size: 16px;
        border-radius: 8px;
        background: rgba(198,165,104,.1);
        border: 1px solid rgba(198,165,104,.3);
        cursor: default;
      }
      .preview-achievement-badge.badge-rare {
        border-color: rgba(101,169,237,.5);
        background: rgba(101,169,237,.1);
      }
      .preview-achievement-badge.badge-epic {
        border-color: rgba(177,138,239,.55);
        background: rgba(177,138,239,.1);
      }
      .preview-achievement-badge.badge-legendary {
        border-color: rgba(229,191,114,.7);
        background: rgba(229,191,114,.14);
        box-shadow: 0 0 12px rgba(229,191,114,.25);
      }
      .preview-next-achievement {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 10px;
        color: #8e8495;
      }
      .preview-next-achievement span {
        font-size: 8px;
        letter-spacing: 1.3px;
        color: #776d80;
      }
      .preview-next-achievement strong {
        color: #d9c79e;
        font-weight: 600;
      }
      .preview-next-achievement small {
        margin-left: auto;
        color: #a99daf;
      }

      @media (prefers-reduced-motion: reduce) {
        .rewards-page *,
        .rewards-page *::before,
        .rewards-page *::after {
          animation-duration: .01ms !important;
          animation-iteration-count: 1 !important;
          scroll-behavior: auto !important;
          transition-duration: .01ms !important;
        }
      }
    `}</style>
  );
}