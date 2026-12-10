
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

type CategoryFilter = "all" | "title" | "avatar_frame";
type RarityFilter = "all" | Rarity;

const rarityLabels: Record<Rarity, string> = {
  Common: "Common",
  Rare: "Rare",
  Epic: "Epic",
  Legendary: "Legendary",
};

const rarityDescriptions: Record<Rarity, string> = {
  Common: "A first step into your collection.",
  Rare: "A mark of dedication.",
  Epic: "An achievement worth remembering.",
  Legendary: "Reserved for the exceptional.",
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

function RarityIcon({ rarity }: { rarity: Rarity }) {
  if (rarity === "Legendary") {
    return <span className="reward-rarity-symbol">✦</span>;
  }

  if (rarity === "Epic") {
    return <span className="reward-rarity-symbol">◆</span>;
  }

  if (rarity === "Rare") {
    return <span className="reward-rarity-symbol">✧</span>;
  }

  return <span className="reward-rarity-symbol">◇</span>;
}

function RewardVisual({
  reward,
  locked = false,
}: {
  reward: Reward;
  locked?: boolean;
}) {
  const isFrame = reward.reward_type === "avatar_frame";

  return (
    <div
      className={[
        "reward-visual",
        `reward-${rewardClass(reward.slug)}`,
        `rarity-${reward.rarity.toLowerCase()}`,
        isFrame ? "visual-frame" : "visual-title",
        locked ? "visual-locked" : "",
      ].join(" ")}
    >
      <div className="reward-visual-orbit" />
      <div className="reward-visual-inner">
        {isFrame ? (
          <div className="reward-avatar-demo">
            <div className="reward-avatar-demo-face">
              <span>V</span>
            </div>
          </div>
        ) : (
          <div className="reward-title-demo">
            <span className="reward-title-star">✦</span>
            <span>{reward.name}</span>
            <span className="reward-title-star">✦</span>
          </div>
        )}
      </div>
      <div className="reward-visual-shine" />
      {reward.rarity === "Legendary" && (
        <>
          <span className="reward-particle particle-one">✦</span>
          <span className="reward-particle particle-two">✧</span>
          <span className="reward-particle particle-three">✦</span>
        </>
      )}
      {locked && <div className="reward-lock-overlay">?</div>}
    </div>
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
  return (
    <article
      className={[
        "reward-card",
        `card-${rewardClass(reward.slug)}`,
        `card-rarity-${reward.rarity.toLowerCase()}`,
        unlocked ? "is-unlocked" : "is-locked",
        equipped ? "is-equipped" : "",
      ].join(" ")}
    >
      <div className="reward-card-top">
        <span className={`reward-rarity rarity-text-${reward.rarity.toLowerCase()}`}>
          <RarityIcon rarity={reward.rarity} />
          {rarityLabels[reward.rarity]}
        </span>

        <span className="reward-type">
          {reward.reward_type === "title" ? "TITLE" : "AVATAR FRAME"}
        </span>
      </div>

      <RewardVisual reward={reward} locked={!unlocked} />

      <div className="reward-card-content">
        <h3>{reward.name}</h3>
        <p>{reward.description || rarityDescriptions[reward.rarity]}</p>

        <div className="reward-card-status">
          {unlocked ? (
            <span className="status-unlocked">● UNLOCKED</span>
          ) : (
            <span className="status-locked">● LOCKED</span>
          )}
          {equipped && <span className="status-equipped">EQUIPPED</span>}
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
            ? "PLEASE WAIT..."
            : equipped
              ? "UNEQUIP"
              : unlocked
                ? "EQUIP REWARD"
                : "NOT UNLOCKED"}
        </button>
      </div>
    </article>
  );
}

export default function Rewards() {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [unlockedRewards, setUnlockedRewards] = useState<UnlockedReward[]>([]);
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

      setRewards((rewardData || []) as Reward[]);
      setUnlockedRewards((unlockedData || []) as UnlockedReward[]);
      setProfile(profileData as Profile | null);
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
          <div className="rewards-loading-symbol">✦</div>
          <p>Opening your vault...</p>
        </div>
        <RewardsStyles />
      </main>
    );
  }

  return (
    <main className="rewards-page">
      <div className="rewards-background-glow" />

      <div className="rewards-container">
        <header className="rewards-header">
          <div className="rewards-heading">
            <span className="rewards-eyebrow">THE INFINITE VAULT</span>
            <h1>
              YOUR <span>REWARDS</span>
            </h1>
            <p>
              Every achievement leaves a mark. Collect your rewards and
              build your identity.
            </p>
          </div>

          <div className="rewards-header-count">
            <span>YOUR COLLECTION</span>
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
            <span className="rewards-progress-caption">REWARDS UNLOCKED</span>
          </div>
        </header>

        {message && (
          <div className="rewards-message" role="status">
            {message}
          </div>
        )}

        {!userId ? (
          <section className="rewards-signin">
            <div className="signin-symbol">✦</div>
            <h2>Your vault is waiting.</h2>
            <p>Sign in to view your collection and equip your rewards.</p>
            <Link to="/login">SIGN IN</Link>
          </section>
        ) : (
          <>
            <section className="rewards-profile-preview">
              <div className="preview-heading">
                <div>
                  <span className="rewards-eyebrow">YOUR IDENTITY</span>
                  <h2>PROFILE PREVIEW</h2>
                </div>
                <span className="preview-live">LIVE PREVIEW</span>
              </div>

              <div className="preview-content">
                <div
                  className={[
                    "preview-avatar-frame",
                    equippedFrame
                      ? `reward-${rewardClass(equippedFrame.slug)}`
                      : "frame-default",
                    equippedFrame
                      ? `rarity-${equippedFrame.rarity.toLowerCase()}`
                      : "",
                  ].join(" ")}
                >
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt={displayName} />
                  ) : (
                    <span>{getInitials(displayName) || "V"}</span>
                  )}
                </div>

                <div className="preview-identity">
                  <h3>{displayName}</h3>
                  <span className="preview-username">
                    @{profile?.username || "vault-member"}
                  </span>
                  <div className="preview-equipped">
                    {equippedTitle ? (
                      <span className="preview-title">
                        ✦ {equippedTitle.name}
                      </span>
                    ) : (
                      <span className="preview-empty">
                        No title equipped
                      </span>
                    )}
                    {equippedFrame && (
                      <span className="preview-frame-name">
                        {equippedFrame.name}
                      </span>
                    )}
                  </div>
                </div>

                <Link to="/profile" className="preview-profile-link">
                  VIEW PROFILE
                </Link>
              </div>
            </section>

            <section className="rewards-controls">
              <div className="filter-group">
                <span>REWARD TYPE</span>
                <div className="filter-buttons">
                  {[
                    ["all", "All rewards"],
                    ["title", "Titles"],
                    ["avatar_frame", "Avatar frames"],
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

              <div className="filter-group">
                <span>RARITY</span>
                <select
                  value={rarity}
                  onChange={(event) =>
                    setRarity(event.target.value as RarityFilter)
                  }
                >
                  <option value="all">All rarities</option>
                  <option value="Common">Common</option>
                  <option value="Rare">Rare</option>
                  <option value="Epic">Epic</option>
                  <option value="Legendary">Legendary</option>
                </select>
              </div>
            </section>

            {(category === "all" || category === "title") && (
              <section className="reward-section">
                <div className="reward-section-heading">
                  <div>
                    <span className="rewards-eyebrow">YOUR ACHIEVEMENTS</span>
                    <h2>MY TITLES</h2>
                    <p>Titles that represent your journey.</p>
                  </div>
                  <span className="section-count">
                    {titleRewards.filter((item) => unlockedIds.has(item.id)).length}
                    {" / "}
                    {titleRewards.length}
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
                    No titles found for this filter.
                  </div>
                )}
              </section>
            )}

            {(category === "all" || category === "avatar_frame") && (
              <section className="reward-section">
                <div className="reward-section-heading">
                  <div>
                    <span className="rewards-eyebrow">YOUR APPEARANCE</span>
                    <h2>AVATAR FRAMES</h2>
                    <p>Give your profile a distinctive look.</p>
                  </div>
                  <span className="section-count">
                    {frameRewards.filter((item) => unlockedIds.has(item.id)).length}
                    {" / "}
                    {frameRewards.length}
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
                    No avatar frames found for this filter.
                  </div>
                )}
              </section>
            )}
          </>
        )}

        <footer className="rewards-footer">
          <span>THE INFINITE VAULT</span>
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
        padding: 64px 28px 40px;
        background:
          radial-gradient(ellipse at 50% 0%, rgba(118,82,168,.13), transparent 38%),
          var(--vault-bg);
        color: #f3eee6;
      }

      .rewards-background-glow {
        position: absolute;
        width: 650px;
        height: 650px;
        top: 100px;
        left: 50%;
        transform: translateX(-50%);
        border-radius: 50%;
        background: rgba(198,165,104,.035);
        filter: blur(100px);
        pointer-events: none;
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
        color: var(--vault-gold);
        font-size: 10px;
        letter-spacing: 3px;
        font-weight: 800;
      }

      .rewards-heading h1 {
        font-size: clamp(36px, 6vw, 64px);
        line-height: 1;
        letter-spacing: 3px;
        margin: 17px 0;
        font-weight: 900;
      }

      .rewards-heading h1 span {
        color: var(--vault-gold);
      }

      .rewards-heading p,
      .reward-section-heading p {
        color: #99929e;
        font-size: 14px;
        line-height: 1.7;
      }

      .rewards-header-count {
        width: 230px;
        flex-shrink: 0;
        padding: 20px;
        background: linear-gradient(145deg, #17121d, #0d0b12);
        border: 1px solid rgba(198,165,104,.24);
        border-radius: 12px;
      }

      .rewards-header-count > span:first-child,
      .rewards-progress-caption {
        color: #a69aa8;
        font-size: 9px;
        letter-spacing: 2px;
        font-weight: 700;
      }

      .rewards-header-count strong {
        display: block;
        margin: 8px 0 14px;
        font-size: 34px;
        color: var(--vault-light-gold);
      }

      .rewards-header-count small {
        color: #77717d;
        font-size: 16px;
      }

      .rewards-progress-track {
        height: 4px;
        background: #28212d;
        border-radius: 10px;
        overflow: hidden;
        margin-bottom: 10px;
      }

      .rewards-progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #8e6a3b, #f1d99e);
        box-shadow: 0 0 12px rgba(232,213,165,.5);
        transition: width .6s ease;
      }

      .rewards-message {
        margin-top: 20px;
        padding: 13px 16px;
        border: 1px solid rgba(198,165,104,.3);
        background: rgba(198,165,104,.07);
        color: var(--vault-light-gold);
        border-radius: 8px;
        font-size: 13px;
      }

      .rewards-profile-preview {
        margin-top: 30px;
        padding: 24px;
        border-radius: 14px;
        border: 1px solid rgba(198,165,104,.2);
        background: linear-gradient(120deg, rgba(24,19,29,.97), rgba(13,11,17,.97));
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
        color: #8bc69c;
        font-size: 9px;
        letter-spacing: 2px;
        font-weight: 800;
      }

      .preview-content {
        display: flex;
        align-items: center;
        gap: 20px;
        margin-top: 25px;
      }

      .preview-avatar-frame {
        width: 76px;
        height: 76px;
        flex-shrink: 0;
        display: grid;
        place-items: center;
        border-radius: 50%;
        padding: 4px;
        background: linear-gradient(135deg, #d5b879, #72502d, #f2dda5);
        box-shadow: 0 0 20px rgba(198,165,104,.25);
        position: relative;
      }

      .preview-avatar-frame img,
      .preview-avatar-frame > span {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        display: grid;
        place-items: center;
        background: #17121d;
        color: #e8d5a5;
        font-size: 22px;
        font-weight: 800;
      }

      .preview-avatar-frame.frame-default {
        background: #39313e;
        box-shadow: none;
      }

      .preview-identity {
        min-width: 0;
        flex: 1;
      }

      .preview-identity h3 {
        margin: 0 0 4px;
        font-size: 18px;
      }

      .preview-username {
        color: #88818d;
        font-size: 12px;
      }

      .preview-equipped {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
      }

      .preview-title,
      .preview-frame-name {
        font-size: 10px;
        letter-spacing: .5px;
        color: var(--vault-light-gold);
        background: rgba(198,165,104,.1);
        border: 1px solid rgba(198,165,104,.2);
        border-radius: 30px;
        padding: 5px 9px;
      }

      .preview-empty {
        color: #716b77;
        font-size: 11px;
      }

      .preview-profile-link {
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
      }

      .rewards-controls {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 20px;
        margin: 38px 0;
      }

      .filter-group > span {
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
      }

      .filter-group select {
        min-width: 145px;
      }

      .reward-section {
        margin: 48px 0;
      }

      .reward-section-heading {
        margin-bottom: 22px;
      }

      .section-count {
        color: var(--vault-gold);
        font-size: 12px;
        letter-spacing: 2px;
      }

      .rewards-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 18px;
      }

      .reward-card {
        position: relative;
        min-width: 0;
        overflow: hidden;
        border-radius: 12px;
        border: 1px solid rgba(164,145,120,.16);
        background: linear-gradient(155deg, #17121c, #0e0c13 75%);
        transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
      }

      .reward-card:hover {
        transform: translateY(-5px);
        border-color: rgba(198,165,104,.5);
        box-shadow: 0 15px 35px rgba(0,0,0,.3);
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
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 1px;
      }

      .reward-rarity-symbol {
        font-size: 14px;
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

      .reward-visual {
        height: 175px;
        position: relative;
        display: grid;
        place-items: center;
        margin: 12px 12px 0;
        overflow: hidden;
        border-radius: 9px;
        background:
          radial-gradient(ellipse at center, rgba(198,165,104,.13), transparent 65%),
          #100d15;
      }

      .reward-visual-inner {
        position: relative;
        z-index: 2;
      }

      .reward-visual-orbit {
        position: absolute;
        width: 150px;
        height: 150px;
        border-radius: 50%;
        border: 1px solid rgba(198,165,104,.2);
        box-shadow: 0 0 30px rgba(198,165,104,.08);
        animation: reward-orbit 12s linear infinite;
      }

      .reward-visual-shine {
        position: absolute;
        inset: -50%;
        background: linear-gradient(115deg, transparent 42%, rgba(255,255,255,.13) 50%, transparent 58%);
        transform: translateX(-80%);
        animation: reward-shine 6s ease-in-out infinite;
        pointer-events: none;
      }

      .reward-avatar-demo {
        width: 92px;
        height: 92px;
        padding: 5px;
        border-radius: 50%;
        background: linear-gradient(135deg, #e8d5a5, #80602f, #f7e9bc);
        box-shadow: 0 0 28px rgba(198,165,104,.35);
        position: relative;
      }

      .reward-avatar-demo-face {
        width: 100%;
        height: 100%;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 25%, #45394a, #17121e 65%);
        border: 2px solid rgba(255,255,255,.12);
      }

      .reward-avatar-demo-face span {
        font-size: 29px;
        color: #e8d5a5;
        font-weight: 900;
      }

      .reward-title-demo {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 15px 17px;
        color: #e8d5a5;
        font-size: 13px;
        font-weight: 900;
        letter-spacing: 1.5px;
        text-transform: uppercase;
        border: 1px solid rgba(198,165,104,.35);
        border-radius: 6px;
        background: rgba(198,165,104,.07);
        box-shadow: 0 0 25px rgba(198,165,104,.12);
      }

      .reward-title-star {
        color: #f2dca6;
      }

      .rarity-common .reward-visual-orbit {
        border-color: rgba(190,170,145,.2);
      }

      .rarity-rare .reward-visual-orbit {
        border-color: rgba(110,174,230,.45);
        box-shadow: 0 0 25px rgba(110,174,230,.16);
      }

      .rarity-rare .reward-avatar-demo {
        background: linear-gradient(135deg, #d5f0ff, #4d86c3, #a4d5fa);
        box-shadow: 0 0 28px rgba(110,174,230,.4);
      }

      .rarity-epic .reward-visual-orbit {
        border-color: rgba(166,117,225,.55);
        box-shadow: 0 0 35px rgba(166,117,225,.2);
      }

      .rarity-epic .reward-avatar-demo {
        background: linear-gradient(135deg, #e4caff, #7045a9, #b68ce8);
        box-shadow: 0 0 30px rgba(166,117,225,.45);
      }

      .rarity-epic .reward-visual {
        background:
          radial-gradient(ellipse at center, rgba(118,82,168,.24), transparent 68%),
          #100d15;
      }

      .rarity-legendary .reward-visual-orbit {
        width: 160px;
        height: 160px;
        border: 1px solid rgba(241,210,137,.7);
        box-shadow: 0 0 25px rgba(241,210,137,.25), inset 0 0 25px rgba(241,210,137,.1);
        animation-duration: 7s;
      }

      .rarity-legendary .reward-avatar-demo {
        background: conic-gradient(from 0deg, #fff1bd, #8b632c, #f8e7ae, #9d7137, #fff1bd);
        box-shadow: 0 0 38px rgba(232,194,108,.55);
        animation: legendary-glow 3s ease-in-out infinite;
      }

      .rarity-legendary .reward-visual {
        background:
          radial-gradient(ellipse at center, rgba(198,165,104,.25), transparent 65%),
          #100d15;
      }

      .rarity-legendary .reward-title-demo {
        border-color: rgba(241,210,137,.65);
        box-shadow: 0 0 25px rgba(241,210,137,.24);
        animation: legendary-glow 3s ease-in-out infinite;
      }

      .reward-particle {
        position: absolute;
        z-index: 3;
        color: #f4d99b;
        animation: reward-particle 4s ease-in-out infinite;
      }

      .particle-one { top: 25px; left: 23%; }
      .particle-two { bottom: 30px; right: 22%; animation-delay: 1s; }
      .particle-three { top: 35px; right: 25%; animation-delay: 2s; }

      .reward-lock-overlay {
        position: absolute;
        inset: 0;
        z-index: 4;
        display: grid;
        place-items: center;
        color: rgba(255,255,255,.75);
        font-size: 26px;
        font-weight: 900;
        background: rgba(5,4,8,.53);
        backdrop-filter: blur(2px);
      }

      .visual-locked .reward-visual-inner {
        filter: grayscale(1);
        opacity: .4;
      }

      .reward-card-content {
        padding: 18px 17px 17px;
      }

      .reward-card-content h3 {
        margin: 0;
        font-size: 16px;
        letter-spacing: .3px;
      }

      .reward-card-content p {
        min-height: 38px;
        color: #89818e;
        font-size: 11px;
        line-height: 1.6;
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

      .status-unlocked { color: #8bc69c; }
      .status-locked { color: #756d79; }
      .status-equipped { color: var(--vault-light-gold); }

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
        padding: 35px;
        text-align: center;
        color: #817987;
        border: 1px dashed #342b3b;
        border-radius: 10px;
        font-size: 13px;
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
        font-size: 38px;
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
      }

      .rewards-loading {
        min-height: 70vh;
        display: grid;
        align-content: center;
        justify-items: center;
        color: var(--vault-light-gold);
      }

      .rewards-loading-symbol {
        font-size: 42px;
        animation: legendary-glow 2s infinite;
      }

      .rewards-loading p {
        color: #99929e;
        letter-spacing: 2px;
        font-size: 11px;
      }

      .rewards-footer {
        display: flex;
        justify-content: space-between;
        gap: 15px;
        margin-top: 70px;
        padding-top: 20px;
        border-top: 1px solid rgba(198,165,104,.15);
        color: #625a68;
        font-size: 8px;
        letter-spacing: 2px;
      }

      @keyframes reward-orbit {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      @keyframes reward-shine {
        0%, 35% { transform: translateX(-80%); }
        65%, 100% { transform: translateX(80%); }
      }

      @keyframes legendary-glow {
        0%, 100% { filter: brightness(1); }
        50% { filter: brightness(1.35); }
      }

      @keyframes reward-particle {
        0%, 100% { opacity: .35; transform: translateY(4px) scale(.8); }
        50% { opacity: 1; transform: translateY(-7px) scale(1.2); }
      }

      @media (max-width: 850px) {
        .rewards-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .rewards-header { align-items: flex-start; }
        .rewards-header-count { width: 190px; }
      }

      @media (max-width: 600px) {
        .rewards-page { padding: 35px 15px; }
        .rewards-header { flex-direction: column; }
        .rewards-header-count { width: 100%; }
        .rewards-controls { align-items: flex-start; flex-direction: column; }
        .preview-content { flex-wrap: wrap; }
        .preview-profile-link { margin-left: 95px; }
        .rewards-grid { grid-template-columns: 1fr; }
        .reward-visual { height: 190px; }
        .rewards-footer { flex-direction: column; }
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
</style>
