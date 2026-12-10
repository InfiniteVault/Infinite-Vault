
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSession } from "../lib/useSession";
import { supabase } from "../lib/supabase";

type ProfileData = {
  username: string;
  display_name: string;
  avatar_url: string;
  banner_url: string;
  bio: string;
  is_public: boolean;
  equipped_title: string | null;
  equipped_avatar_frame: string | null;
};

type Achievement = {
  id: number;
  slug: string;
  name: string;
  description: string;
  icon: string;
  rarity: "Common" | "Rare" | "Epic" | "Legendary";
  requirement_type: "games_added" | "games_completed";
  requirement_value: number;
};

type UnlockedAchievement = {
  achievement_id: number;
  unlocked_at: string;
};

type FrameTheme = {
  border: string;
  background: string;
  glow: string;
  accent: string;
};

const emptyProfile: ProfileData = {
  username: "",
  display_name: "",
  avatar_url: "",
  banner_url: "",
  bio: "",
  is_public: true,
  equipped_title: null,
  equipped_avatar_frame: null,
};

const CROP_SIZE = 280;

const frameThemes: Record<string, FrameTheme> = {
  gilded_entry: {
    border: "linear-gradient(135deg, #fff0b5, #9b7134 35%, #f5d98e 65%, #704b20)",
    background: "#21170b",
    glow: "0 0 18px rgba(218,175,91,.38), inset 0 0 9px rgba(255,224,153,.22)",
    accent: "#e8c77d",
  },
  obsidian_crest: {
    border: "linear-gradient(135deg, #e4e8f0, #343744 35%, #aeb6c5 65%, #171a22)",
    background: "#11141b",
    glow: "0 0 18px rgba(166,184,211,.3), inset 0 0 9px rgba(220,230,245,.18)",
    accent: "#c5d0e0",
  },
  royal_insignia: {
    border: "linear-gradient(135deg, #e6c6ff, #7045a2 35%, #c49aef 65%, #3b245d)",
    background: "#1c1029",
    glow: "0 0 20px rgba(166,112,224,.38), inset 0 0 9px rgba(220,185,255,.2)",
    accent: "#c7a1f2",
  },
  eternal_vault: {
    border: "linear-gradient(135deg, #fff1bd, #8b632b 25%, #f7d77e 50%, #6b4c23 75%, #f8e6ae)",
    background: "#241a0c",
    glow: "0 0 25px rgba(238,193,93,.52), inset 0 0 12px rgba(255,229,157,.28)",
    accent: "#f0d18a",
  },
};

function getFrameTheme(frame: string | null): FrameTheme {
  if (!frame) {
    return {
      border: "linear-gradient(135deg, rgba(198,165,104,.8), rgba(75,55,91,.8))",
      background: "#100d14",
      glow: "0 0 12px rgba(198,165,104,.12)",
      accent: "#c6a568",
    };
  }

  return (
    frameThemes[frame] ?? {
      border: "linear-gradient(135deg, #e8d5a5, #7652a8, #c6a568)",
      background: "#17111f",
      glow: "0 0 18px rgba(198,165,104,.3)",
      accent: "#d8ba82",
    }
  );
}

export default function Profile() {
  const { session } = useSession();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<ProfileData>(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [unlocked, setUnlocked] = useState<UnlockedAchievement[]>([]);
  const [totalGames, setTotalGames] = useState(0);
  const [completedGames, setCompletedGames] = useState(0);
  const [achievementError, setAchievementError] = useState("");

  const [cropSrc, setCropSrc] = useState("");
  const [cropImage, setCropImage] = useState<HTMLImageElement | null>(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [cropping, setCropping] = useState(false);

  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);
  const cropArea = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setError("");

    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError(logoutError.message);
      setLoggingOut(false);
      return;
    }

    navigate("/");
  }

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      if (!session?.user) {
        setLoading(false);
        return;
      }

      setLoading(true);

      const [
        { data: profileData, error: profileError },
        { data: achievementData, error: achievementFetchError },
        { data: unlockedData, error: unlockedFetchError },
        { data: userGames, error: gamesFetchError },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .eq("id", session.user.id)
          .maybeSingle(),

        supabase
          .from("achievements")
          .select("*")
          .order("requirement_value"),

        supabase
          .from("user_achievements")
          .select("achievement_id, unlocked_at")
          .eq("user_id", session.user.id)
          .order("unlocked_at", { ascending: false }),

        supabase
          .from("user_games")
          .select("status")
          .eq("user_id", session.user.id),
      ]);

      if (cancelled) return;

      if (profileError) {
        setError(profileError.message);
      } else if (profileData) {
        setProfile({
          username: profileData.username ?? "",
          display_name: profileData.display_name ?? "",
          avatar_url: profileData.avatar_url ?? "",
          banner_url: profileData.banner_url ?? "",
          bio: profileData.bio ?? "",
          is_public: profileData.is_public ?? true,
          equipped_title: profileData.equipped_title ?? null,
          equipped_avatar_frame:
            profileData.equipped_avatar_frame ?? null,
        });
      }

      if (
        achievementFetchError ||
        unlockedFetchError ||
        gamesFetchError
      ) {
        setAchievementError("Unable to load your achievements.");
      } else {
        setAchievements((achievementData ?? []) as Achievement[]);
        setUnlocked((unlockedData ?? []) as UnlockedAchievement[]);

        const gameList = userGames ?? [];
        setTotalGames(gameList.length);
        setCompletedGames(
          gameList.filter((game) => game.status === "Terminé").length
        );
      }

      setLoading(false);
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    return () => {
      if (cropSrc) URL.revokeObjectURL(cropSrc);
    };
  }, [cropSrc]);

  function updateField<K extends keyof ProfileData>(
    field: K,
    value: ProfileData[K]
  ) {
    setProfile((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function closeCropper() {
    if (cropping) return;

    setCropSrc("");
    setCropImage(null);
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
    dragRef.current = null;

    if (avatarInput.current) {
      avatarInput.current.value = "";
    }
  }

  function handleAvatarSelection(file: File) {
    setError("");
    setSuccess("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG, WebP and GIF images are supported.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Your image must be smaller than 5 MB.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      setCropSrc(objectUrl);
      setCropImage(image);
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setError("Unable to open this image.");
    };

    image.src = objectUrl;
  }

  const baseScale = cropImage
    ? Math.max(
        CROP_SIZE / cropImage.naturalWidth,
        CROP_SIZE / cropImage.naturalHeight
      )
    : 1;

  const displayedWidth = cropImage
    ? cropImage.naturalWidth * baseScale * cropZoom
    : CROP_SIZE;

  const displayedHeight = cropImage
    ? cropImage.naturalHeight * baseScale * cropZoom
    : CROP_SIZE;

  function clampOffset(x: number, y: number, zoom = cropZoom) {
    if (!cropImage) return { x: 0, y: 0 };

    const width = cropImage.naturalWidth * baseScale * zoom;
    const height = cropImage.naturalHeight * baseScale * zoom;

    const maxX = Math.max(0, (width - CROP_SIZE) / 2);
    const maxY = Math.max(0, (height - CROP_SIZE) / 2);

    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }

  function handleCropPointerDown(
    event: React.PointerEvent<HTMLDivElement>
  ) {
    if (!cropArea.current || cropping) return;

    event.preventDefault();
    cropArea.current.setPointerCapture(event.pointerId);

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: cropOffset.x,
      offsetY: cropOffset.y,
    };
  }

  function handleCropPointerMove(
    event: React.PointerEvent<HTMLDivElement>
  ) {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) return;

    const x = drag.offsetX + event.clientX - drag.startX;
    const y = drag.offsetY + event.clientY - drag.startY;

    setCropOffset(clampOffset(x, y));
  }

  function handleCropPointerUp(
    event: React.PointerEvent<HTMLDivElement>
  ) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  }

  function handleZoomChange(value: number) {
    const nextZoom = Number(value.toFixed(2));
    setCropZoom(nextZoom);
    setCropOffset((current) =>
      clampOffset(current.x, current.y, nextZoom)
    );
  }

  async function confirmAvatarCrop() {
    if (!cropImage || !session?.user || cropping) return;

    setCropping(true);
    setError("");
    setSuccess("");

    try {
      const canvas = document.createElement("canvas");
      const outputSize = 512;

      canvas.width = outputSize;
      canvas.height = outputSize;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Unable to process this image.");
      }

      const imageWidth = displayedWidth;
      const imageHeight = displayedHeight;

      const imageX =
        (CROP_SIZE - imageWidth) / 2 + cropOffset.x;

      const imageY =
        (CROP_SIZE - imageHeight) / 2 + cropOffset.y;

      const scaleToOutput = outputSize / CROP_SIZE;

      context.drawImage(
        cropImage,
        imageX * scaleToOutput,
        imageY * scaleToOutput,
        imageWidth * scaleToOutput,
        imageHeight * scaleToOutput
      );

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error("Unable to create the cropped image."));
        }, "image/png");
      });

      const croppedFile = new File(
        [blob],
        `avatar-${Date.now()}.png`,
        { type: "image/png" }
      );

      setCropSrc("");
      setCropImage(null);
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });

      await uploadImage(croppedFile, "avatar");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Image cropping failed. Please try again."
      );
    } finally {
      setCropping(false);

      if (avatarInput.current) {
        avatarInput.current.value = "";
      }
    }
  }

  async function uploadImage(
    file: File,
    type: "avatar" | "banner"
  ) {
    if (!session?.user) return;

    setError("");
    setSuccess("");

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG, WebP and GIF images are supported.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Your image must be smaller than 5 MB.");
      return;
    }

    if (type === "avatar") {
      setUploadingAvatar(true);
    } else {
      setUploadingBanner(true);
    }

    try {
      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${session.user.id}/${type}-${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("profile-media")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("profile-media")
        .getPublicUrl(filePath);

      const imageUrl = publicUrlData.publicUrl;

      const updatedProfile = {
        ...profile,
        [type === "avatar" ? "avatar_url" : "banner_url"]: imageUrl,
      };

      const { error: updateError } = await supabase
        .from("profiles")
        .upsert(
          {
            id: session.user.id,
            username: updatedProfile.username.trim().toLowerCase(),
            display_name: updatedProfile.display_name.trim(),
            avatar_url: updatedProfile.avatar_url || null,
            banner_url: updatedProfile.banner_url || null,
            bio: updatedProfile.bio.trim(),
            is_public: updatedProfile.is_public,
            equipped_title: updatedProfile.equipped_title,
            equipped_avatar_frame:
              updatedProfile.equipped_avatar_frame,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

      if (updateError) throw updateError;

      setProfile(updatedProfile);
      setSuccess(
        type === "avatar"
          ? "Avatar uploaded successfully!"
          : "Banner uploaded successfully!"
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Image upload failed. Please try again."
      );
    } finally {
      setUploadingAvatar(false);
      setUploadingBanner(false);
    }
  }

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!session?.user) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const username = profile.username.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      setError(
        "Username must contain 3 to 20 characters: letters, numbers or underscores."
      );
      setSaving(false);
      return;
    }

    const { error } = await supabase.from("profiles").upsert(
      {
        id: session.user.id,
        username,
        display_name: profile.display_name.trim(),
        avatar_url: profile.avatar_url || null,
        banner_url: profile.banner_url || null,
        bio: profile.bio.trim(),
        is_public: profile.is_public,
        equipped_title: profile.equipped_title,
        equipped_avatar_frame: profile.equipped_avatar_frame,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    setSaving(false);

    if (error) {
      setError(
        error.code === "23505"
          ? "This username is already taken."
          : error.message
      );
      return;
    }

    setProfile((current) => ({ ...current, username }));
    setSuccess("Your profile has been updated successfully.");
  }

  if (loading) {
    return <section className="block">Loading your profile...</section>;
  }

  if (!session) {
    return (
      <section className="block">
        <h2>Sign in required</h2>
        <p>Please sign in to manage your profile.</p>
      </section>
    );
  }

  const initial =
    profile.display_name.trim().charAt(0).toUpperCase() ||
    profile.username.charAt(0).toUpperCase() ||
    "?";

  const equippedFrame = getFrameTheme(profile.equipped_avatar_frame);

  function getProgress(achievement: Achievement) {
    const current =
      achievement.requirement_type === "games_added"
        ? totalGames
        : completedGames;

    return Math.min(
      100,
      Math.round((current / achievement.requirement_value) * 100)
    );
  }

  function getCurrentValue(achievement: Achievement) {
    return achievement.requirement_type === "games_added"
      ? totalGames
      : completedGames;
  }

  return (
    <div style={containerStyle}>
      <div style={{ marginBottom: 30 }}>
        <p style={eyebrowStyle}>INFINITE VAULT / ACCOUNT</p>
        <h1 style={titleStyle}>My Profile</h1>
        <p style={{ color: "#9b91a6" }}>
          Customize your identity in the Infinite Vault community.
        </p>
      </div>

      <div style={previewCard}>
        <div
          style={{
            height: 190,
            background: profile.banner_url
              ? `linear-gradient(rgba(8,7,11,.15),rgba(8,7,11,.5)), url("${profile.banner_url}") center/cover`
              : "linear-gradient(120deg, #21152e, #100d14 60%, #382a20)",
          }}
        />

        <div style={identityRow}>
          <div
            style={{
              ...avatarFrameStyle,
              background: `${equippedFrame.background} padding-box, ${equippedFrame.border} border-box`,
              boxShadow: equippedFrame.glow,
            }}
          >
            <div style={avatarPreview}>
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

            <span
              style={{
                ...frameSparkStyle,
                color: equippedFrame.accent,
              }}
            >
              ✦
            </span>
          </div>

          <div style={{ paddingTop: 12, minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 21 }}>
              {profile.display_name || "Your display name"}
            </h2>

            <p style={{ color: "#b69b6b", margin: "5px 0 0" }}>
              @{profile.username || "username"}
            </p>

            {profile.equipped_title && (
              <div style={equippedTitleStyle}>
                <span style={{ color: equippedFrame.accent }}>✧</span>
                {profile.equipped_title}
                <span style={{ color: equippedFrame.accent }}>✧</span>
              </div>
            )}

            <Link to="/rewards" style={manageRewardsLinkStyle}>
              ✦ Manage my rewards
            </Link>
          </div>
        </div>
      </div>

      <section style={achievementSectionStyle}>
        <div style={achievementHeaderStyle}>
          <div>
            <p style={eyebrowStyle}>REWARDS & MILESTONES</p>
            <h2 style={sectionTitle}>My Achievements</h2>
            <p style={helperStyle}>
              Track your progress and collect every reward.
            </p>
          </div>

          <div style={achievementCounterStyle}>
            <strong>{unlocked.length}</strong>
            <span> / {achievements.length}</span>
          </div>
        </div>

        <div style={achievementStatsStyle}>
          <div>
            <strong style={statNumberStyle}>{totalGames}</strong>
            <span style={statLabelStyle}>Games added</span>
          </div>

          <div>
            <strong style={statNumberStyle}>{completedGames}</strong>
            <span style={statLabelStyle}>Games completed</span>
          </div>

          <div>
            <strong style={statNumberStyle}>
              {Math.max(0, achievements.length - unlocked.length)}
            </strong>
            <span style={statLabelStyle}>Still locked</span>
          </div>
        </div>

        {achievementError ? (
          <p style={{ color: "#f08c8c" }}>{achievementError}</p>
        ) : achievements.length === 0 ? (
          <p style={emptyStyle}>No achievements available yet.</p>
        ) : (
          <div style={achievementGridStyle}>
            {achievements.map((achievement) => {
              const unlockedAchievement = unlocked.find(
                (item) => item.achievement_id === achievement.id
              );

              const isUnlocked = Boolean(unlockedAchievement);
              const progress = getProgress(achievement);
              const rarityStyle = rarityStyles[achievement.rarity];

              return (
                <div
                  key={achievement.id}
                  style={{
                    ...achievementCardStyle,
                    opacity: isUnlocked ? 1 : 0.65,
                    borderColor: isUnlocked
                      ? rarityStyle.border
                      : "rgba(198,165,104,0.12)",
                  }}
                >
                  <div style={achievementTopStyle}>
                    <div
                      style={{
                        ...achievementIconStyle,
                        color: isUnlocked ? rarityStyle.color : "#77717f",
                        background: isUnlocked
                          ? rarityStyle.background
                          : "#19151e",
                      }}
                    >
                      {isUnlocked ? achievement.icon : "🔒"}
                    </div>

                    <span
                      style={{
                        ...rarityBadgeStyle,
                        color: rarityStyle.color,
                        borderColor: rarityStyle.border,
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
                    <p style={unlockedDateStyle}>
                      <span style={{ color: "#9bd5a5" }}>✓ Unlocked</span>
                      {" · "}
                      {new Date(
                        unlockedAchievement!.unlocked_at
                      ).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  ) : (
                    <div style={{ marginTop: 16 }}>
                      <div style={progressHeaderStyle}>
                        <span>Progress</span>
                        <span>
                          {Math.min(
                            getCurrentValue(achievement),
                            achievement.requirement_value
                          )}{" "}
                          / {achievement.requirement_value}
                        </span>
                      </div>

                      <div style={progressTrackStyle}>
                        <div
                          style={{
                            ...progressFillStyle,
                            width: `${progress}%`,
                            background: rarityStyle.color,
                          }}
                        />
                      </div>

                      <p style={lockedTextStyle}>Not unlocked yet</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <form onSubmit={saveProfile} style={formStyle}>
        <h2 style={sectionTitle}>Profile information</h2>

        <div style={uploadGrid}>
          <div style={uploadCard}>
            <div style={uploadImagePreview}>
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt="Avatar preview"
                  style={imageStyle}
                />
              ) : (
                <span style={{ fontSize: 32, color: "#c6a568" }}>＋</span>
              )}
            </div>

            <div>
              <strong>Profile avatar</strong>
              <p style={helperStyle}>JPG, PNG, WebP or GIF · Max 5 MB</p>
              <button
                type="button"
                className="btn"
                disabled={uploadingAvatar}
                onClick={() => avatarInput.current?.click()}
              >
                {uploadingAvatar ? "Uploading..." : "Upload avatar"}
              </button>
              <input
                ref={avatarInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAvatarSelection(file);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          <div style={uploadCard}>
            <div
              style={{
                ...uploadImagePreview,
                width: 120,
                height: 76,
                borderRadius: 7,
              }}
            >
              {profile.banner_url ? (
                <img
                  src={profile.banner_url}
                  alt="Banner preview"
                  style={imageStyle}
                />
              ) : (
                <span style={{ fontSize: 28, color: "#c6a568" }}>＋</span>
              )}
            </div>

            <div>
              <strong>Profile banner</strong>
              <p style={helperStyle}>JPG, PNG, WebP or GIF · Max 5 MB</p>
              <button
                type="button"
                className="btn"
                disabled={uploadingBanner}
                onClick={() => bannerInput.current?.click()}
              >
                {uploadingBanner ? "Uploading..." : "Upload banner"}
              </button>
              <input
                ref={bannerInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadImage(file, "banner");
                  e.target.value = "";
                }}
              />
            </div>
          </div>
        </div>

        <div>
          <label>Username</label>
          <input
            value={profile.username}
            onChange={(e) => updateField("username", e.target.value)}
            placeholder="Your username"
            maxLength={20}
            required
            style={fieldStyle}
          />
          <small style={helperStyle}>
            3–20 characters. Letters, numbers and underscores only.
          </small>
        </div>

        <div>
          <label>Display name</label>
          <input
            value={profile.display_name}
            onChange={(e) => updateField("display_name", e.target.value)}
            placeholder="Your display name"
            maxLength={40}
            style={fieldStyle}
          />
        </div>

        <div>
          <label>Biography</label>
          <textarea
            value={profile.bio}
            onChange={(e) => updateField("bio", e.target.value)}
            placeholder="Tell the community about yourself..."
            maxLength={300}
            rows={4}
            style={{ ...fieldStyle, resize: "vertical" }}
          />
          <small style={helperStyle}>
            {profile.bio.length}/300 characters
          </small>
        </div>

        <div style={privacyCard}>
          <div>
            <strong>Public profile</strong>
            <p style={helperStyle}>
              Allow other members to discover your profile.
            </p>
          </div>

          <input
            type="checkbox"
            checked={profile.is_public}
            onChange={(e) => updateField("is_public", e.target.checked)}
            style={{ width: 20, height: 20, accentColor: "#c6a568" }}
          />
        </div>

        {error && <p style={{ color: "#f08c8c" }}>{error}</p>}
        {success && <p style={{ color: "#9bd5a5" }}>{success}</p>}

        <button type="submit" className="btn" disabled={saving}>
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>

      <section style={logoutSectionStyle}>
        <div>
          <p style={eyebrowStyle}>ACCOUNT / SESSION</p>
          <h2 style={logoutTitleStyle}>Ready to leave?</h2>
          <p style={helperStyle}>
            Sign out of your Infinite Vault account on this device.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          style={logoutButtonStyle}
        >
          {loggingOut ? "Signing out..." : "Se déconnecter"}
        </button>
      </section>

      {cropSrc && cropImage && (
        <div
          style={cropOverlayStyle}
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !cropping
            ) {
              closeCropper();
            }
          }}
        >
          <div style={cropModalStyle}>
            <div style={cropAccentStyle} />

            <div style={cropModalContentStyle}>
              <div style={cropHeadingStyle}>
                <div>
                  <p style={eyebrowStyle}>INFINITE VAULT / AVATAR</p>
                  <h2 style={cropTitleStyle}>Adjust your photo</h2>
                  <p style={helperStyle}>
                    Drag the image to position it and zoom to adjust the crop.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeCropper}
                  disabled={cropping}
                  style={cropCloseStyle}
                  aria-label="Close cropper"
                >
                  ×
                </button>
              </div>

              <div
                ref={cropArea}
                style={cropViewportStyle}
                onPointerDown={handleCropPointerDown}
                onPointerMove={handleCropPointerMove}
                onPointerUp={handleCropPointerUp}
                onPointerCancel={handleCropPointerUp}
                onLostPointerCapture={handleCropPointerUp}
              >
                <img
                  src={cropSrc}
                  alt="Crop preview"
                  draggable={false}
                  style={{
                    position: "absolute",
                    width: displayedWidth,
                    height: displayedHeight,
                    maxWidth: "none",
                    maxHeight: "none",
                    left: "50%",
                    top: "50%",
                    transform: `translate(calc(-50% + ${cropOffset.x}px), calc(-50% + ${cropOffset.y}px))`,
                    pointerEvents: "none",
                    userSelect: "none",
                  }}
                />

                <div style={cropCircleGuideStyle} />
              </div>

              <p style={cropHintStyle}>
                <span>↔</span> Drag to reposition your photo
              </p>

              <div style={zoomControlStyle}>
                <span style={zoomLabelStyle}>−</span>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.01"
                  value={cropZoom}
                  onChange={(e) => handleZoomChange(Number(e.target.value))}
                  style={zoomSliderStyle}
                  aria-label="Zoom photo"
                />
                <span style={zoomLabelStyle}>＋</span>
                <span style={zoomValueStyle}>
                  {Math.round(cropZoom * 100)}%
                </span>
              </div>

              <div style={cropActionsStyle}>
                <button
                  type="button"
                  onClick={closeCropper}
                  disabled={cropping}
                  style={cropCancelButtonStyle}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={confirmAvatarCrop}
                  disabled={cropping}
                  style={cropConfirmButtonStyle}
                >
                  {cropping ? "Uploading..." : "Save Photo"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const rarityStyles: Record<
  Achievement["rarity"],
  { color: string; background: string; border: string }
> = {
  Common: {
    color: "#c4c0ca",
    background: "rgba(196,192,202,0.1)",
    border: "rgba(196,192,202,0.3)",
  },
  Rare: {
    color: "#65a9ed",
    background: "rgba(101,169,237,0.1)",
    border: "rgba(101,169,237,0.3)",
  },
  Epic: {
    color: "#b18aef",
    background: "rgba(177,138,239,0.1)",
    border: "rgba(177,138,239,0.3)",
  },
  Legendary: {
    color: "#e5bf72",
    background: "rgba(229,191,114,0.1)",
    border: "rgba(229,191,114,0.35)",
  },
};

const containerStyle: React.CSSProperties = {
  maxWidth: 1050,
  margin: "50px auto",
  padding: "0 22px 60px",
  color: "#eee8f5",
};

const eyebrowStyle: React.CSSProperties = {
  color: "#c6a568",
  letterSpacing: 4,
  fontSize: 11,
  fontWeight: 700,
};

const titleStyle: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: 34,
  fontWeight: 500,
  margin: "10px 0",
};

const previewCard: React.CSSProperties = {
  border: "1px solid rgba(198,165,104,0.25)",
  borderRadius: 12,
  overflow: "hidden",
  background: "#100d14",
  marginBottom: 30,
};

const identityRow: React.CSSProperties = {
  padding: "0 28px 25px",
  display: "flex",
  alignItems: "center",
  gap: 20,
  flexWrap: "wrap",
};

const avatarFrameStyle: React.CSSProperties = {
  position: "relative",
  width: 100,
  height: 100,
  borderRadius: "50%",
  padding: 5,
  marginTop: -48,
  flexShrink: 0,
  boxSizing: "border-box",
  border: "3px solid transparent",
  animation: "profileFrameBreath 4s ease-in-out infinite",
};

const avatarPreview: React.CSSProperties = {
  width: "100%",
  height: "100%",
  borderRadius: "50%",
  background: "#241a30",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
  color: "#ead7a6",
  fontSize: 30,
};

const frameSparkStyle: React.CSSProperties = {
  position: "absolute",
  top: 1,
  right: 5,
  fontSize: 17,
  textShadow: "0 0 10px currentColor",
  animation: "profileFrameSpark 2.8s ease-in-out infinite",
};

const equippedTitleStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  marginTop: 8,
  padding: "6px 12px",
  border: "1px solid rgba(198,165,104,.3)",
  borderRadius: 20,
  background: "linear-gradient(100deg, rgba(198,165,104,.12), rgba(118,82,168,.1))",
  color: "#e8d5a5",
  fontFamily: "Cinzel, serif",
  fontSize: 11,
  letterSpacing: 1,
  boxShadow: "0 0 15px rgba(198,165,104,.08)",
};

const manageRewardsLinkStyle: React.CSSProperties = {
  display: "block",
  width: "fit-content",
  marginTop: 10,
  color: "#c6a568",
  fontSize: 11,
  textDecoration: "none",
  letterSpacing: 0.5,
};

const imageStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

const achievementSectionStyle: React.CSSProperties = {
  marginBottom: 35,
};

const achievementHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 15,
  marginBottom: 18,
};

const achievementCounterStyle: React.CSSProperties = {
  color: "#c6a568",
  fontSize: 18,
  whiteSpace: "nowrap",
};

const achievementStatsStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
  gap: 12,
  padding: 18,
  marginBottom: 20,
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

const achievementGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
  gap: 15,
};

const achievementCardStyle: React.CSSProperties = {
  background: "#100d14",
  border: "1px solid rgba(198,165,104,0.2)",
  borderRadius: 10,
  padding: 18,
  minWidth: 0,
};

const achievementTopStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 10,
};

const achievementIconStyle: React.CSSProperties = {
  width: 48,
  height: 48,
  borderRadius: 10,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 24,
};

const rarityBadgeStyle: React.CSSProperties = {
  fontSize: 10,
  border: "1px solid",
  borderRadius: 20,
  padding: "5px 9px",
};

const achievementNameStyle: React.CSSProperties = {
  fontSize: 15,
  margin: "16px 0 7px",
  fontWeight: 600,
};

const achievementDescriptionStyle: React.CSSProperties = {
  color: "#9b91a6",
  fontSize: 12,
  lineHeight: 1.6,
  minHeight: 38,
  margin: 0,
};

const unlockedDateStyle: React.CSSProperties = {
  color: "#8f8499",
  fontSize: 11,
  marginTop: 16,
};

const progressHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  color: "#9b91a6",
  fontSize: 11,
  marginBottom: 7,
};

const progressTrackStyle: React.CSSProperties = {
  height: 5,
  borderRadius: 10,
  background: "#29232f",
  overflow: "hidden",
};

const progressFillStyle: React.CSSProperties = {
  height: "100%",
  borderRadius: 10,
  transition: "width 0.3s ease",
};

const lockedTextStyle: React.CSSProperties = {
  color: "#77717f",
  fontSize: 10,
  marginTop: 8,
};

const emptyStyle: React.CSSProperties = {
  color: "#8f8499",
  padding: 22,
  background: "#100d14",
  border: "1px solid rgba(198,165,104,0.15)",
  borderRadius: 8,
};

const formStyle: React.CSSProperties = {
  display: "grid",
  gap: 22,
  border: "1px solid rgba(198,165,104,0.2)",
  background: "#100d14",
  padding: 28,
  borderRadius: 12,
};

const sectionTitle: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: 20,
  fontWeight: 500,
  margin: 0,
};

const uploadGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
  gap: 14,
};

const uploadCard: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 16,
  padding: 16,
  border: "1px solid rgba(198,165,104,0.18)",
  borderRadius: 8,
  background: "#09070d",
  flexWrap: "wrap",
};

const uploadImagePreview: React.CSSProperties = {
  width: 76,
  height: 76,
  borderRadius: "50%",
  overflow: "hidden",
  background: "#21152e",
  border: "1px solid rgba(198,165,104,0.3)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
};

const helperStyle: React.CSSProperties = {
  color: "#8f8499",
  fontSize: 12,
  margin: "6px 0 10px",
};

const privacyCard: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 20,
  padding: 18,
  border: "1px solid rgba(198,165,104,0.18)",
  borderRadius: 8,
};

const fieldStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  marginTop: 9,
  padding: "13px 15px",
  borderRadius: 6,
  border: "1px solid rgba(198,165,104,0.25)",
  background: "#09070d",
  color: "#eee8f5",
  outline: "none",
  font: "inherit",
};

const logoutSectionStyle: React.CSSProperties = {
  marginTop: 35,
  padding: 28,
  display: "flex",
  flexDirection: "column",
  gap: 20,
  border: "1px solid rgba(220,90,90,0.3)",
  borderRadius: 12,
  background: "linear-gradient(135deg, rgba(55,20,25,0.35), #100d14 75%)",
};

const logoutTitleStyle: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: 21,
  fontWeight: 500,
  margin: "8px 0",
};

const logoutButtonStyle: React.CSSProperties = {
  width: "100%",
  padding: "17px 22px",
  borderRadius: 8,
  border: "1px solid rgba(235,105,105,0.55)",
  background: "linear-gradient(135deg, #8e3038, #64212a)",
  color: "#fff",
  fontSize: 15,
  fontWeight: 700,
  letterSpacing: 1,
  cursor: "pointer",
  transition: "all 0.2s ease",
};

const cropOverlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 2000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 18,
  background: "rgba(0,0,0,0.82)",
  backdropFilter: "blur(10px)",
};

const cropModalStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 460,
  maxHeight: "calc(100vh - 36px)",
  overflowY: "auto",
  borderRadius: 16,
  border: "1px solid rgba(139,92,246,0.35)",
  background: "#100d18",
  boxShadow: "0 25px 100px rgba(0,0,0,0.7)",
};

const cropAccentStyle: React.CSSProperties = {
  height: 2,
  background:
    "linear-gradient(90deg, transparent, #8b5cf6, #c6a568, transparent)",
};

const cropModalContentStyle: React.CSSProperties = {
  padding: "25px 25px 23px",
};

const cropHeadingStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 15,
  marginBottom: 22,
};

const cropTitleStyle: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: 23,
  fontWeight: 500,
  margin: "8px 0",
  color: "#eee8f5",
};

const cropCloseStyle: React.CSSProperties = {
  border: "none",
  background: "transparent",
  color: "#9b91a6",
  fontSize: 27,
  cursor: "pointer",
  lineHeight: 1,
};

const cropViewportStyle: React.CSSProperties = {
  position: "relative",
  width: CROP_SIZE,
  height: CROP_SIZE,
  maxWidth: "100%",
  margin: "0 auto",
  overflow: "hidden",
  borderRadius: 12,
  background: "#08070c",
  border: "1px solid rgba(198,165,104,0.4)",
  cursor: "grab",
  touchAction: "none",
  userSelect: "none",
};

const cropCircleGuideStyle: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  borderRadius: "50%",
  border: "1px solid rgba(255,255,255,0.35)",
  boxShadow: "0 0 0 200px rgba(0,0,0,0.28)",
  pointerEvents: "none",
};

const cropHintStyle: React.CSSProperties = {
  textAlign: "center",
  color: "#9b91a6",
  fontSize: 11,
  margin: "14px 0 22px",
};

const zoomControlStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  marginBottom: 25,
};

const zoomLabelStyle: React.CSSProperties = {
  color: "#c6a568",
  fontSize: 17,
};

const zoomSliderStyle: React.CSSProperties = {
  flex: 1,
  accentColor: "#9b72e8",
  cursor: "pointer",
};

const zoomValueStyle: React.CSSProperties = {
  minWidth: 42,
  textAlign: "right",
  color: "#b9afc2",
  fontSize: 11,
};

const cropActionsStyle: React.CSSProperties = {
  display: "flex",
  gap: 12,
};

const cropCancelButtonStyle: React.CSSProperties = {
  flex: 1,
  padding: "13px 15px",
  borderRadius: 9,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(255,255,255,0.04)",
  color: "#c8bfce",
  cursor: "pointer",
  fontWeight: 600,
};

const cropConfirmButtonStyle: React.CSSProperties = {
  flex: 1,
  padding: "13px 15px",
  borderRadius: 9,
  border: "1px solid rgba(139,92,246,0.5)",
  background: "linear-gradient(135deg, #7040bd, #512b91)",
  color: "#fff",
  cursor: "pointer",
  fontWeight: 600,
};

const profileAnimationStyles = `
@keyframes profileFrameBreath {
  0%, 100% { filter: brightness(1); transform: scale(1); }
  50% { filter: brightness(1.16); transform: scale(1.018); }
}
@keyframes profileFrameSpark {
  0%, 100% { opacity: .55; transform: rotate(0deg) scale(.9); }
  50% { opacity: 1; transform: rotate(25deg) scale(1.18); }
}
@media (prefers-reduced-motion: reduce) {
  .profile-frame-motion { animation: none !important; }
}
`;

if (
  typeof document !== "undefined" &&
  !document.getElementById("profile-reward-animations")
) {
  const style = document.createElement("style");
  style.id = "profile-reward-animations";
  style.textContent = profileAnimationStyles;
  document.head.appendChild(style);
}
