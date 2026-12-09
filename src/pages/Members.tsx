
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Member = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  achievementCount: number;
};

export default function Members() {
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadMembers() {
      const search = query.trim();

      setLoading(true);
      setError("");

      let request = supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .eq("is_public", true)
        .order("created_at", { ascending: false })
        .limit(search.length >= 2 ? 50 : 100);

      if (search.length >= 2) {
        request = request.ilike("username", `%${search}%`);
      }

      const { data: profiles, error: profileError } = await request;

      if (cancelled) return;

      if (profileError) {
        setError("Unable to load members.");
        setMembers([]);
        setLoading(false);
        return;
      }

      if (!profiles || profiles.length === 0) {
        setMembers([]);
        setLoading(false);
        return;
      }

      const memberIds = profiles.map((profile) => profile.id);

      const { data: achievements, error: achievementError } =
        await supabase
          .from("user_achievements")
          .select("user_id")
          .in("user_id", memberIds);

      if (cancelled) return;

      if (achievementError) {
        setError("Unable to load member achievements.");
        setMembers([]);
        setLoading(false);
        return;
      }

      const counts: Record<string, number> = {};

      (achievements ?? []).forEach((achievement) => {
        counts[achievement.user_id] =
          (counts[achievement.user_id] ?? 0) + 1;
      });

      const formattedMembers: Member[] = profiles.map((profile) => ({
        ...profile,
        achievementCount: counts[profile.id] ?? 0,
      }));

      formattedMembers.sort(
        (a, b) => b.achievementCount - a.achievementCount
      );

      setMembers(formattedMembers);
      setLoading(false);
    }

    const timer = setTimeout(loadMembers, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  function getLevel(count: number) {
    return Math.floor(count / 3) + 1;
  }

  function getLevelProgress(count: number) {
    return ((count % 3) / 3) * 100;
  }

  return (
    <div style={containerStyle}>
      <p style={eyebrowStyle}>INFINITE VAULT / COMMUNITY</p>

      <h1 style={titleStyle}>Discover Members</h1>

      <p style={descriptionStyle}>
        Find players, explore their profiles and discover the community.
      </p>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by username..."
        style={searchStyle}
      />

      <section style={leaderboardStyle}>
        <div style={headerStyle}>
          <div>
            <p style={eyebrowStyle}>THE COMMUNITY</p>
            <h2 style={sectionTitleStyle}>Member Leaderboard</h2>
          </div>

          <span style={trophyStyle}>🏆</span>
        </div>

        <p style={mutedStyle}>
          Members ranked by their unlocked achievements.
        </p>

        {loading && (
          <p style={mutedStyle}>Loading members...</p>
        )}

        {error && (
          <p style={{ color: "#f08c8c" }}>{error}</p>
        )}

        {!loading && !error && members.length === 0 && (
          <p style={mutedStyle}>
            {query.trim().length >= 2
              ? "No public members found."
              : "No members available yet."}
          </p>
        )}

        {!loading && members.length > 0 && (
          <div style={gridStyle}>
            {members.map((member, index) => {
              const level = getLevel(member.achievementCount);
              const progress = getLevelProgress(
                member.achievementCount
              );

              return (
                <Link
                  key={member.id}
                  to={`/profile/${encodeURIComponent(member.username)}`}
                  style={memberCardStyle}
                >
                  <div style={rankStyle}>
                    {index === 0
                      ? "🥇"
                      : index === 1
                      ? "🥈"
                      : index === 2
                      ? "🥉"
                      : `#${index + 1}`}
                  </div>

                  {member.avatar_url ? (
                    <img
                      src={member.avatar_url}
                      alt=""
                      style={avatarStyle}
                    />
                  ) : (
                    <div style={avatarFallbackStyle}>
                      {(member.display_name || member.username)
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  )}

                  <div style={memberInfoStyle}>
                    <strong style={memberNameStyle}>
                      {member.display_name || member.username}
                    </strong>

                    <p style={usernameStyle}>
                      @{member.username}
                    </p>

                    <div style={levelRowStyle}>
                      <span style={levelStyle}>
                        LEVEL {level}
                      </span>

                      <span style={achievementStyle}>
                        🏆 {member.achievementCount} achievements
                      </span>
                    </div>

                    <div style={progressTrackStyle}>
                      <div
                        style={{
                          ...progressFillStyle,
                          width: `${progress}%`,
                        }}
                      />
                    </div>
                  </div>

                  <span style={arrowStyle}>↗</span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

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

const descriptionStyle: React.CSSProperties = {
  color: "#9b91a6",
  marginBottom: 28,
};

const searchStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "15px 18px",
  background: "#100d14",
  border: "1px solid rgba(198,165,104,0.3)",
  borderRadius: 8,
  color: "#eee8f5",
  fontSize: 15,
  outline: "none",
};

const leaderboardStyle: React.CSSProperties = {
  marginTop: 35,
  padding: 24,
  background: "#100d14",
  border: "1px solid rgba(198,165,104,0.2)",
  borderRadius: 12,
};

const headerStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
};

const sectionTitleStyle: React.CSSProperties = {
  fontFamily: "Cinzel, serif",
  fontSize: 23,
  fontWeight: 500,
  margin: "8px 0",
};

const trophyStyle: React.CSSProperties = {
  fontSize: 35,
};

const mutedStyle: React.CSSProperties = {
  color: "#9b91a6",
  marginTop: 15,
  fontSize: 13,
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: 14,
  marginTop: 25,
};

const memberCardStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: 15,
  background: "#17121e",
  border: "1px solid rgba(198,165,104,0.16)",
  borderRadius: 9,
  textDecoration: "none",
  minWidth: 0,
};

const rankStyle: React.CSSProperties = {
  minWidth: 27,
  textAlign: "center",
  color: "#c6a568",
  fontSize: 13,
  fontWeight: 700,
};

const avatarStyle: React.CSSProperties = {
  width: 48,
  height: 48,
  borderRadius: "50%",
  objectFit: "cover",
  flexShrink: 0,
};

const avatarFallbackStyle: React.CSSProperties = {
  ...avatarStyle,
  background: "#241a30",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#c6a568",
  fontSize: 19,
};

const memberInfoStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
};

const memberNameStyle: React.CSSProperties = {
  color: "#eee8f5",
  fontSize: 14,
};

const usernameStyle: React.CSSProperties = {
  color: "#c6a568",
  margin: "4px 0 8px",
  fontSize: 12,
};

const levelRowStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 6,
};

const levelStyle: React.CSSProperties = {
  color: "#c6a568",
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: 1,
};

const achievementStyle: React.CSSProperties = {
  color: "#9b91a6",
  fontSize: 10,
};

const progressTrackStyle: React.CSSProperties = {
  height: 4,
  background: "#30253a",
  borderRadius: 10,
  overflow: "hidden",
  marginTop: 9,
};

const progressFillStyle: React.CSSProperties = {
  height: "100%",
  background: "#8b5cf6",
  borderRadius: 10,
};

const arrowStyle: React.CSSProperties = {
  color: "#c6a568",
  fontSize: 17,
};
