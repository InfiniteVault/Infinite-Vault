
import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import Logo from "./Logo";
import Login from "../pages/Login";

const links = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/bibliotheque", label: "Library", icon: "library" },
  { to: "/activity", label: "Activity", icon: "activity" },
  { to: "/statistiques", label: "Statistics", icon: "statistics" },
  { to: "/amis", label: "Friends", icon: "friends" },
  { to: "/rewards", label: "Rewards", icon: "rewards" },
];

type Notification = {
  id: number;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  friendship_id?: number | null;
};

type IconName =
  | "home"
  | "library"
  | "activity"
  | "statistics"
  | "friends"
  | "rewards"
  | "profile";

type FriendRequestStatus = "accepted" | "declined";

function NavIcon({ name }: { name: IconName }) {
  const common = {
    width: 21,
    height: 21,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="m3 10 9-7 9 7" />
          <path d="M5 9v11h14V9" />
          <path d="M9 20v-6h6v6" />
        </svg>
      );

    case "library":
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
          <path d="M8 7h8M8 11h8" />
        </svg>
      );

    case "activity":
      return (
        <svg {...common}>
          <path d="M3 12h4l3-8 4 16 3-8h4" />
        </svg>
      );

    case "statistics":
      return (
        <svg {...common}>
          <path d="M4 19V5" />
          <path d="M4 19h17" />
          <rect x="7" y="11" width="3" height="6" rx=".5" />
          <rect x="13" y="7" width="3" height="10" rx=".5" />
          <rect x="19" y="3" width="2" height="14" rx=".5" />
        </svg>
      );

    case "friends":
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );

    case "rewards":
      return (
        <svg {...common}>
          <path d="M8 21h8" />
          <path d="M12 17v4" />
          <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
          <path d="M7 6H4v2a4 4 0 0 0 4 4" />
          <path d="M17 6h3v2a4 4 0 0 1-4 4" />
          <path d="m12 6 1 2 2 .3-1.5 1.5.4 2.2-1.9-1-1.9 1 .4-2.2L9 8.3l2-.3 1-2Z" />
        </svg>
      );

    case "profile":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M5 21a7 7 0 0 1 14 0" />
        </svg>
      );
  }
}

function LuxuryBell() {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M18 8.5C18 5.19 15.76 3 12 3C8.24 3 6 5.19 6 8.5C6 15 3.5 16 3.5 17H20.5C20.5 16 18 15 18 8.5Z"
        stroke="url(#bellGold)"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 20C10.05 20.85 10.96 21.3 12 21.3C13.04 21.3 13.95 20.85 14.5 20"
        stroke="#C6A568"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M12 3V2"
        stroke="#C6A568"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient
          id="bellGold"
          x1="3.5"
          y1="3"
          x2="20.5"
          y2="20"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#F0D9A5" />
          <stop offset=".5" stopColor="#C6A568" />
          <stop offset="1" stopColor="#8B6B3F" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export default function Navbar() {
  const navigate = useNavigate();

  const [userId, setUserId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [profilePanelOpen, setProfilePanelOpen] = useState(false);
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [achievementToast, setAchievementToast] =
    useState<Notification | null>(null);

  const [respondingIds, setRespondingIds] = useState<number[]>([]);
  const [requestResults, setRequestResults] = useState<
    Record<number, FriendRequestStatus>
  >({});
  const [requestErrors, setRequestErrors] = useState<
    Record<number, string>
  >({});

  const seenIds = useRef<Set<number> | null>(null);

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  useEffect(() => {
    let mounted = true;

    supabase.auth.getUser().then(({ data }) => {
      if (mounted) setUserId(data.user?.id ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUserId(session?.user?.id ?? null);
        seenIds.current = null;
        setAchievementToast(null);
        setIsOpen(false);
        setProfilePanelOpen(false);
        setShowAuthForm(false);
        setRequestResults({});
        setRequestErrors({});
        setRespondingIds([]);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!profilePanelOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfilePanelOpen(false);
        setShowAuthForm(false);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [profilePanelOpen]);

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setAchievementToast(null);
      seenIds.current = null;
      setRequestResults({});
      setRequestErrors({});
      setRespondingIds([]);
      return;
    }

    let mounted = true;

    async function loadNotifications() {
      const { data, error } = await supabase
        .from("notifications")
        .select(
          "id, type, title, message, is_read, created_at, friendship_id"
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(30);

      if (!mounted || error) return;

      const freshNotifications = (data ?? []) as Notification[];

      if (seenIds.current === null) {
        seenIds.current = new Set(
          freshNotifications.map((item) => item.id)
        );
      } else {
        const newNotifications = freshNotifications.filter(
          (item) => !seenIds.current!.has(item.id)
        );

        newNotifications.forEach((item) =>
          seenIds.current!.add(item.id)
        );

        const newAchievement = newNotifications.find(
          (item) => item.type === "achievement"
        );

        if (newAchievement) {
          setAchievementToast(newAchievement);
        }
      }

      setNotifications(freshNotifications);
    }

    loadNotifications();

    const interval = window.setInterval(loadNotifications, 5000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [userId]);

  useEffect(() => {
    if (!achievementToast) return;

    const timer = window.setTimeout(() => {
      setAchievementToast(null);
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [achievementToast]);

  async function markAsRead(notification: Notification) {
    if (notification.is_read || !userId) return;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notification.id)
      .eq("user_id", userId);

    if (error) return;

    setNotifications((previous) =>
      previous.map((item) =>
        item.id === notification.id
          ? { ...item, is_read: true }
          : item
      )
    );
  }

  async function markAllAsRead() {
    if (!userId || unreadCount === 0 || loading) return;

    setLoading(true);

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false);

    if (!error) {
      setNotifications((previous) =>
        previous.map((item) => ({ ...item, is_read: true }))
      );
    }

    setLoading(false);
  }

  async function respondToFriendRequest(
    notification: Notification,
    status: FriendRequestStatus
  ) {
    if (
      !userId ||
      !notification.friendship_id ||
      respondingIds.includes(notification.id) ||
      requestResults[notification.id]
    ) {
      return;
    }

    setRespondingIds((previous) => [...previous, notification.id]);

    setRequestErrors((previous) => {
      const updated = { ...previous };
      delete updated[notification.id];
      return updated;
    });

    const { data, error } = await supabase
      .from("friendships")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", notification.friendship_id)
      .eq("addressee_id", userId)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();

    if (error || !data) {
      setRequestErrors((previous) => ({
        ...previous,
        [notification.id]: error
          ? "Unable to update this request. Please try again."
          : "This friend request has already been answered.",
      }));

      setRespondingIds((previous) =>
        previous.filter((id) => id !== notification.id)
      );
      return;
    }

    setRequestResults((previous) => ({
      ...previous,
      [notification.id]: status,
    }));

    setNotifications((previous) =>
      previous.map((item) =>
        item.id === notification.id
          ? { ...item, is_read: true }
          : item
      )
    );

    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notification.id)
      .eq("user_id", userId);

    setRespondingIds((previous) =>
      previous.filter((id) => id !== notification.id)
    );
  }

  function getNotificationIcon(type: string) {
    switch (type) {
      case "achievement":
        return "🏆";
      case "friend_request":
        return "👥";
      case "friend_accepted":
        return "🤝";
      case "like":
        return "❤️";
      case "comment":
        return "💬";
      default:
        return "🔔";
    }
  }

  function openProfile() {
    if (userId) {
      navigate("/profile");
      return;
    }

    setShowAuthForm(false);
    setProfilePanelOpen(true);
  }

  function goToSignIn() {
    setShowAuthForm(true);
  }

  function closeProfilePanel() {
    setProfilePanelOpen(false);
    setShowAuthForm(false);
  }

  return (
    <header className="nv-header nv-minimal-header">
      <div className="nv-nav-inner nv-minimal-inner">
        <NavLink
          to="/"
          className="nv-brand"
          aria-label="Infinite Vault Home"
        >
          <div className="nv-logo-wrap">
            <Logo size={42} />
          </div>

          <div className="nv-brand-text">
            <span className="nv-brand-name">INFINITE VAULT</span>
            <span className="nv-brand-subtitle">GAMING DATABASE</span>
          </div>
        </NavLink>

        <nav className="nv-icon-navigation" aria-label="Main navigation">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              title={link.label}
              aria-label={link.label}
              data-label={link.label}
              className={({ isActive }) =>
                `nv-icon-link ${isActive ? "active" : ""}`
              }
            >
              <NavIcon name={link.icon as IconName} />
            </NavLink>
          ))}
        </nav>

        <div className="nv-minimal-actions">
          {userId && (
            <div className="nv-notification-wrapper">
              <button
                type="button"
                onClick={() => setIsOpen((previous) => !previous)}
                className="nv-action-button nv-luxury-bell"
                aria-label="Notifications"
                aria-expanded={isOpen}
                title="Notifications"
              >
                <LuxuryBell />

                {unreadCount > 0 && (
                  <span className="nv-notification-badge">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {isOpen && (
                <div className="nv-notification-dropdown">
                  <div className="nv-dropdown-header">
                    <div>
                      <strong>Notifications</strong>
                      <p>{unreadCount} unread</p>
                    </div>

                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        disabled={loading}
                        className="nv-mark-all"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>

                  <div className="nv-notification-list">
                    {notifications.length === 0 ? (
                      <p className="nv-empty-notifications">
                        You're all caught up. No notifications yet.
                      </p>
                    ) : (
                      notifications.map((notification) => {
                        const isFriendRequest =
                          notification.type === "friend_request";

                        const hasFriendshipId =
                          Boolean(notification.friendship_id);

                        const isResponding = respondingIds.includes(
                          notification.id
                        );

                        const requestResult =
                          requestResults[notification.id];

                        return (
                          <div
                            key={notification.id}
                            className={`nv-notification-item ${
                              notification.is_read ? "" : "unread"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => markAsRead(notification)}
                              className="nv-notification-main"
                            >
                              <span className="nv-notification-icon">
                                {getNotificationIcon(notification.type)}
                              </span>

                              <span className="nv-notification-content">
                                <strong>{notification.title}</strong>
                                <span>{notification.message}</span>
                                <small>
                                  {new Date(
                                    notification.created_at
                                  ).toLocaleString("en-US", {
                                    dateStyle: "short",
                                    timeStyle: "short",
                                  })}
                                </small>
                              </span>

                              {!notification.is_read && (
                                <span className="nv-unread-dot" />
                              )}
                            </button>

                            {isFriendRequest && (
                              <div className="nv-friend-request-area">
                                {requestResult ? (
                                  <p className="nv-friend-request-result">
                                    {requestResult === "accepted"
                                      ? "✓ Friend request accepted"
                                      : "Friend request declined"}
                                  </p>
                                ) : hasFriendshipId ? (
                                  <>
                                    <div className="nv-friend-request-actions">
                                      <button
                                        type="button"
                                        className="nv-friend-request-button nv-accept-button"
                                        disabled={isResponding}
                                        onClick={() =>
                                          respondToFriendRequest(
                                            notification,
                                            "accepted"
                                          )
                                        }
                                      >
                                        {isResponding
                                          ? "Please wait..."
                                          : "Accept"}
                                      </button>

                                      <button
                                        type="button"
                                        className="nv-friend-request-button nv-decline-button"
                                        disabled={isResponding}
                                        onClick={() =>
                                          respondToFriendRequest(
                                            notification,
                                            "declined"
                                          )
                                        }
                                      >
                                        Decline
                                      </button>
                                    </div>

                                    {requestErrors[notification.id] && (
                                      <p className="nv-friend-request-error">
                                        {requestErrors[notification.id]}
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    className="nv-view-requests"
                                    onClick={() => {
                                      setIsOpen(false);
                                      navigate("/amis");
                                    }}
                                  >
                                    View friend requests
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={openProfile}
            title="Profile"
            aria-label="Profile"
            className={`nv-action-button nv-profile-link ${
              userId ? "nv-user-connected" : ""
            }`}
          >
            <NavIcon name="profile" />
          </button>
        </div>
      </div>

      {profilePanelOpen && !userId && (
        <div
          className="nv-profile-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeProfilePanel();
            }
          }}
        >
          <div
            className={`nv-profile-screen ${
              showAuthForm ? "nv-profile-auth-screen" : ""
            }`}
            role="dialog"
            aria-modal="true"
            aria-label={
              showAuthForm
                ? "Infinite Vault sign in"
                : "Welcome to Infinite Vault"
            }
          >
            <div className="nv-profile-screen-glow" />
            <div className="nv-profile-screen-grid" />

            <button
              type="button"
              className="nv-profile-close"
              onClick={closeProfilePanel}
              aria-label="Close profile panel"
            >
              ×
            </button>

            <div className="nv-profile-screen-top">
              <span className="nv-profile-top-line" />
              <span>INFINITE VAULT</span>
              <span className="nv-profile-top-line" />
            </div>

            <div
              className={`nv-profile-screen-content ${
                showAuthForm ? "nv-profile-auth-content" : ""
              }`}
            >
              {!showAuthForm ? (
                <>
                  <div className="nv-profile-emblem">
                    <div className="nv-profile-emblem-ring">
                      <Logo size={100} />
                    </div>
                    <span className="nv-emblem-star">✦</span>
                    <span className="nv-emblem-star second">✧</span>
                  </div>

                  <p className="nv-profile-eyebrow">
                    YOUR GAMING UNIVERSE
                  </p>

                  <h1>
                    ENTER THE
                    <br />
                    <span>INFINITE VAULT</span>
                  </h1>

                  <div className="nv-profile-divider">
                    <span />
                    <i>✦</i>
                    <span />
                  </div>

                  <p className="nv-profile-description">
                    Your collection. Your achievements.
                    <br />
                    Your gaming journey, all in one place.
                  </p>

                  <button
                    type="button"
                    className="nv-profile-signin"
                    onClick={goToSignIn}
                  >
                    <span>SIGN IN</span>
                    <span className="nv-profile-signin-arrow">↗</span>
                  </button>

                  <p className="nv-profile-bottom-text">
                    ACCESS YOUR PERSONAL VAULT
                  </p>
                </>
              ) : (
                <Login
                  embedded
                  onBack={() => setShowAuthForm(false)}
                />
              )}
            </div>

            {!showAuthForm && (
              <div className="nv-profile-screen-footer">
                <span>DISCOVER</span>
                <span className="nv-footer-diamond">◆</span>
                <span>COLLECT</span>
                <span className="nv-footer-diamond">◆</span>
                <span>CONNECT</span>
              </div>
            )}

            <div className="nv-profile-corner nv-corner-tl" />
            <div className="nv-profile-corner nv-corner-tr" />
            <div className="nv-profile-corner nv-corner-bl" />
            <div className="nv-profile-corner nv-corner-br" />
          </div>
        </div>
      )}

      {achievementToast && (
        <div className="nv-achievement-toast">
          <div className="nv-toast-icon">🏆</div>

          <div className="nv-toast-content">
            <p>ACHIEVEMENT UNLOCKED</p>
            <strong>{achievementToast.title}</strong>
            <span>{achievementToast.message}</span>
          </div>

          <button
            type="button"
            onClick={() => setAchievementToast(null)}
            aria-label="Close notification"
          >
            ×
          </button>
        </div>
      )}

      <style>
        {`
          .nv-minimal-header {
            position: relative;
            z-index: 20;
          }

          .nv-minimal-inner {
            position: relative;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 24px;
          }

          .nv-icon-navigation {
            position: absolute;
            left: 50%;
            transform: translateX(-50%);
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 13px;
            flex: none;
          }

          .nv-icon-link {
            position: relative;
            width: 43px;
            height: 43px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #96899f;
            border: 1px solid transparent;
            border-radius: 10px;
            text-decoration: none;
            transition: all .25s ease;
          }

          .nv-icon-link:hover,
          .nv-action-button:hover {
            color: #e8d3a5;
            background: rgba(198,165,104,.07);
            border-color: rgba(198,165,104,.28);
            transform: translateY(-2px);
          }

          .nv-icon-link.active {
            color: #d7b978;
            background: rgba(139,92,246,.09);
            border-color: rgba(139,92,246,.22);
          }

          .nv-icon-link.active::after {
            content: "";
            position: absolute;
            bottom: -7px;
            left: 50%;
            transform: translateX(-50%);
            width: 15px;
            height: 2px;
            border-radius: 5px;
            background: #9b72e8;
            box-shadow: 0 0 9px rgba(155,114,232,.55);
          }

          .nv-icon-link::before {
            content: attr(data-label);
            position: absolute;
            top: calc(100% + 15px);
            left: 50%;
            transform: translate(-50%, -4px);
            padding: 6px 10px;
            border-radius: 6px;
            background: #21172b;
            border: 1px solid rgba(198,165,104,.22);
            color: #e8d3a5;
            font-size: 10px;
            white-space: nowrap;
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            transition: all .2s ease;
            z-index: 1100;
          }

          .nv-icon-link:hover::before {
            opacity: 1;
            visibility: visible;
            transform: translate(-50%, 0);
          }

          .nv-minimal-actions {
            display: flex;
            align-items: center;
            gap: 12px;
          }

          .nv-action-button {
            position: relative;
            width: 43px;
            height: 43px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #c6a568;
            background: linear-gradient(145deg, #1d1625, #100d14);
            border: 1px solid rgba(198,165,104,.28);
            border-radius: 10px;
            cursor: pointer;
            text-decoration: none;
            transition: all .25s ease;
          }

          .nv-profile-link {
            color: #c6a568;
          }

          .nv-profile-link.active,
          .nv-profile-link:focus-visible {
            color: #e8d3a5;
            border-color: rgba(198,165,104,.65);
            box-shadow: 0 0 13px rgba(198,165,104,.10);
          }

          .nv-notification-wrapper {
            position: relative;
          }

          .nv-notification-badge {
            position: absolute;
            top: -6px;
            right: -6px;
            min-width: 17px;
            height: 17px;
            padding: 0 3px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 20px;
            background: #8b5cf6;
            color: white;
            border: 1px solid #100d14;
            font-size: 10px;
            font-weight: 700;
          }

          .nv-notification-dropdown {
            position: absolute;
            top: 53px;
            right: 0;
            width: 340px;
            max-width: calc(100vw - 30px);
            background: #100d14;
            border: 1px solid rgba(198,165,104,.25);
            border-radius: 10px;
            box-shadow: 0 15px 45px rgba(0,0,0,.5);
            z-index: 1000;
            overflow: hidden;
          }

          .nv-dropdown-header {
            padding: 17px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            border-bottom: 1px solid rgba(198,165,104,.15);
          }

          .nv-dropdown-header strong {
            color: #eee8f5;
          }

          .nv-dropdown-header p {
            color: #9b91a6;
            font-size: 11px;
            margin: 5px 0 0;
          }

          .nv-mark-all {
            border: none;
            background: transparent;
            color: #c6a568;
            cursor: pointer;
            font-size: 11px;
          }

          .nv-notification-list {
            max-height: 370px;
            overflow-y: auto;
          }

          .nv-empty-notifications {
            padding: 25px;
            text-align: center;
            color: #9b91a6;
            font-size: 12px;
          }

          .nv-notification-item {
            width: 100%;
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: 10px;
            padding: 15px;
            border: none;
            border-bottom: 1px solid rgba(198,165,104,.10);
            color: #eee8f5;
            text-align: left;
            background: transparent;
          }

          .nv-notification-item.unread {
            background: rgba(139,92,246,.10);
          }

          .nv-notification-main {
            width: 100%;
            display: flex;
            align-items: flex-start;
            gap: 12px;
            padding: 0;
            border: none;
            color: inherit;
            text-align: left;
            cursor: pointer;
            background: transparent;
          }

          .nv-notification-icon {
            font-size: 21px;
          }

          .nv-notification-content {
            display: flex;
            flex-direction: column;
            gap: 5px;
            flex: 1;
          }

          .nv-notification-content strong {
            font-size: 12px;
          }

          .nv-notification-content span {
            color: #b9afc2;
            font-size: 11px;
            line-height: 1.5;
          }

          .nv-notification-content small {
            color: #82778c;
            font-size: 10px;
          }

          .nv-unread-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #8b5cf6;
            margin-top: 5px;
            flex-shrink: 0;
          }

          .nv-friend-request-area {
            padding-left: 33px;
          }

          .nv-friend-request-actions {
            display: flex;
            gap: 8px;
          }

          .nv-friend-request-button {
            min-width: 85px;
            padding: 7px 13px;
            border-radius: 6px;
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
            transition: all .2s ease;
          }

          .nv-friend-request-button:disabled {
            opacity: .55;
            cursor: not-allowed;
          }

          .nv-accept-button {
            color: #f4e8d0;
            background: rgba(116, 145, 99, .22);
            border: 1px solid rgba(145, 184, 120, .5);
          }

          .nv-accept-button:hover:not(:disabled) {
            background: rgba(116, 145, 99, .4);
            border-color: #91b878;
          }

          .nv-decline-button {
            color: #d9cbdc;
            background: rgba(135, 94, 112, .13);
            border: 1px solid rgba(181, 125, 145, .35);
          }

          .nv-decline-button:hover:not(:disabled) {
            background: rgba(135, 94, 112, .28);
            border-color: rgba(205, 145, 165, .65);
          }

          .nv-friend-request-result {
            margin: 0;
            color: #c6a568;
            font-size: 11px;
          }

          .nv-friend-request-error {
            margin: 7px 0 0;
            color: #e59a9a;
            font-size: 10px;
            line-height: 1.4;
          }

          .nv-view-requests {
            padding: 0;
            color: #c6a568;
            background: transparent;
            border: none;
            font-size: 11px;
            text-decoration: underline;
            cursor: pointer;
          }

          /* Full-screen profile entrance */

          .nv-profile-overlay {
            position: fixed;
            inset: 0;
            width: 100%;
            height: 100%;
            height: 100dvh;
            z-index: 99999;
            background: rgba(5, 4, 8, .97);
            animation: nvOverlayFade .35s ease both;
            overflow: hidden;
          }

          .nv-profile-screen {
            position: absolute;
            inset: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            padding: 38px 28px 30px;
            box-sizing: border-box;
            overflow-y: auto;
            color: #eee8df;
            background:
              radial-gradient(ellipse at 50% 42%, rgba(119,78,151,.23), transparent 60%),
              radial-gradient(ellipse at 0% 0%, rgba(116,73,155,.12), transparent 48%),
              linear-gradient(145deg, #1a1221 0%, #100d16 52%, #0b0910 100%);
            animation: nvPanelSlide .65s cubic-bezier(.22,.8,.25,1) both;
          }

          .nv-profile-screen::before {
            content: "";
            position: absolute;
            inset: 18px;
            border: 1px solid rgba(198,165,104,.25);
            pointer-events: none;
          }

          .nv-profile-screen::after {
            content: "";
            position: absolute;
            inset: 25px;
            border: 1px solid rgba(198,165,104,.07);
            pointer-events: none;
          }

          .nv-profile-screen-glow {
            position: absolute;
            width: min(750px, 90vw);
            height: min(750px, 90vw);
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            border-radius: 50%;
            background: radial-gradient(circle, rgba(119,78,151,.19), rgba(198,165,104,.035) 48%, transparent 72%);
            filter: blur(25px);
            pointer-events: none;
          }

          .nv-profile-screen-grid {
            position: absolute;
            inset: 0;
            opacity: .09;
            pointer-events: none;
            background-image:
              linear-gradient(rgba(198,165,104,.14) 1px, transparent 1px),
              linear-gradient(90deg, rgba(198,165,104,.14) 1px, transparent 1px);
            background-size: 70px 70px;
            mask-image: radial-gradient(ellipse at center, black, transparent 78%);
          }

          .nv-profile-close {
            position: absolute;
            top: 38px;
            right: 48px;
            z-index: 5;
            width: 46px;
            height: 46px;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 1px solid rgba(198,165,104,.30);
            border-radius: 50%;
            color: #d7bd89;
            background: rgba(16,13,22,.75);
            font-size: 28px;
            font-weight: 200;
            cursor: pointer;
            transition: all .25s ease;
          }

          .nv-profile-close:hover {
            color: #fff0cb;
            border-color: #e3c17f;
            background: rgba(198,165,104,.13);
            transform: rotate(90deg);
            box-shadow: 0 0 22px rgba(198,165,104,.15);
          }

          .nv-profile-screen-top {
            position: relative;
            z-index: 2;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 17px;
            margin-top: 12px;
            color: #c6a568;
            font-size: 10px;
            letter-spacing: 5px;
            font-weight: 600;
          }

          .nv-profile-top-line {
            width: 48px;
            height: 1px;
            background: linear-gradient(90deg, transparent, #a9854f);
          }

          .nv-profile-top-line:last-child {
            transform: rotate(180deg);
          }

          .nv-profile-screen-content {
            position: relative;
            z-index: 2;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            width: 100%;
            max-width: 680px;
            margin: auto;
            padding: 45px 0;
          }

          .nv-profile-auth-content {
            max-width: 760px;
            padding: 20px 0;
          }

          .nv-profile-emblem {
            position: relative;
            width: 150px;
            height: 150px;
            display: flex;
            align-items: center;
            justify-content: center;
            margin-bottom: 34px;
          }

          .nv-profile-emblem-ring {
            width: 132px;
            height: 132px;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 1px solid rgba(198,165,104,.38);
            border-radius: 50%;
            background: radial-gradient(circle, rgba(119,78,151,.17), rgba(16,12,20,.1) 68%);
            box-shadow:
              0 0 35px rgba(119,78,151,.13),
              inset 0 0 25px rgba(198,165,104,.05);
            animation: nvEmblemGlow 4s ease-in-out infinite;
          }

          .nv-profile-emblem-ring::before,
          .nv-profile-emblem-ring::after {
            content: "";
            position: absolute;
            border: 1px solid rgba(198,165,104,.20);
            border-radius: 50%;
          }

          .nv-profile-emblem-ring::before {
            inset: 0;
          }

          .nv-profile-emblem-ring::after {
            inset: 9px;
            border-style: dashed;
            opacity: .6;
          }

          .nv-emblem-star {
            position: absolute;
            top: 2px;
            right: 7px;
            color: #e7c98e;
            font-size: 22px;
            text-shadow: 0 0 15px rgba(231,201,142,.7);
          }

          .nv-emblem-star.second {
            top: auto;
            right: auto;
            left: 4px;
            bottom: 17px;
            font-size: 17px;
          }

          .nv-profile-eyebrow {
            color: #c6a568;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 5px;
            margin: 0 0 20px;
          }

          .nv-profile-screen-content h1 {
            margin: 0;
            color: #eee8df;
            font-family: Cinzel, Georgia, serif;
            font-size: clamp(32px, 6vw, 58px);
            font-weight: 400;
            line-height: 1.25;
            letter-spacing: 4px;
            text-shadow: 0 5px 35px rgba(0,0,0,.4);
          }

          .nv-profile-screen-content h1 span {
            color: #d3b477;
            text-shadow: 0 0 30px rgba(119,78,151,.18);
          }

          .nv-profile-divider {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 13px;
            width: 220px;
            margin: 25px 0;
          }

          .nv-profile-divider span {
            height: 1px;
            flex: 1;
            background: linear-gradient(90deg, transparent, #a9854f);
          }

          .nv-profile-divider span:last-child {
            transform: rotate(180deg);
          }

          .nv-profile-divider i {
            color: #d8b979;
            font-size: 15px;
            font-style: normal;
          }

          .nv-profile-description {
            color: #a69aaa;
            font-size: 14px;
            line-height: 2;
            letter-spacing: .5px;
            margin: 0 0 38px;
          }

          .nv-profile-signin {
            position: relative;
            min-width: 245px;
            min-height: 51px;
            padding: 0 27px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 20px;
            color: #fff0d0;
            background: linear-gradient(110deg, #8b7049, #624b32);
            border: 1px solid rgba(221,190,133,.78);
            border-radius: 3px;
            cursor: pointer;
            font-family: inherit;
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 2px;
            box-shadow: 0 7px 25px rgba(145,108,58,.12);
            transition: all .3s ease;
          }

          .nv-profile-signin::before {
            content: "";
            position: absolute;
            inset: 4px;
            border: 1px solid rgba(255,230,184,.13);
            pointer-events: none;
          }

          .nv-profile-signin:hover {
            color: #fff8e9;
            border-color: #f0d9a5;
            background: linear-gradient(110deg, #a48758, #795d3b);
            box-shadow: 0 8px 30px rgba(198,165,104,.22);
            transform: translateY(-2px);
          }

          .nv-profile-signin-arrow {
            color: #fff0d0;
            font-family: Arial, sans-serif;
            font-size: 18px;
            transition: transform .25s ease;
          }

          .nv-profile-signin:hover .nv-profile-signin-arrow {
            transform: translate(3px, -3px);
          }

          .nv-profile-bottom-text {
            margin: 19px 0 0;
            color: #817588;
            font-size: 9px;
            letter-spacing: 3px;
          }

          .nv-profile-screen-footer {
            position: relative;
            z-index: 2;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 17px;
            color: #82768a;
            font-size: 9px;
            letter-spacing: 3px;
            padding-bottom: 8px;
          }

          .nv-footer-diamond {
            color: #b18b52;
            font-size: 7px;
          }

          .nv-profile-corner {
            position: absolute;
            z-index: 3;
            width: 35px;
            height: 35px;
            border-color: rgba(198,165,104,.45);
            border-style: solid;
            pointer-events: none;
          }

          .nv-corner-tl {
            top: 18px;
            left: 18px;
            border-width: 1px 0 0 1px;
          }

          .nv-corner-tr {
            top: 18px;
            right: 18px;
            border-width: 1px 1px 0 0;
          }

          .nv-corner-bl {
            bottom: 18px;
            left: 18px;
            border-width: 0 0 1px 1px;
          }

          .nv-corner-br {
            bottom: 18px;
            right: 18px;
            border-width: 0 1px 1px 0;
          }

          @keyframes nvOverlayFade {
            from { opacity: 0; }
            to { opacity: 1; }
          }

          @keyframes nvPanelSlide {
            from { transform: translateX(100%); }
            to { transform: translateX(0); }
          }

          @keyframes nvEmblemGlow {
            0%, 100% {
              box-shadow: 0 0 25px rgba(119,78,151,.10), inset 0 0 20px rgba(198,165,104,.04);
            }
            50% {
              box-shadow: 0 0 45px rgba(119,78,151,.22), inset 0 0 30px rgba(198,165,104,.08);
            }
          }

          .nv-achievement-toast {
            position: fixed;
            top: 90px;
            left: 50%;
            transform: translateX(-50%);
            width: min(420px, calc(100vw - 32px));
            box-sizing: border-box;
            display: flex;
            align-items: center;
            gap: 16px;
            padding: 20px;
            background: linear-gradient(135deg, #21152e, #100d14);
            border: 1px solid rgba(198,165,104,.65);
            border-radius: 12px;
            box-shadow: 0 12px 45px rgba(0,0,0,.55);
            z-index: 2000;
            animation: nvAchievementEnter .45s ease-out;
          }

          .nv-toast-icon {
            font-size: 38px;
            animation: nvTrophyGlow 2s infinite;
          }

          .nv-toast-content {
            flex: 1;
          }

          .nv-toast-content p {
            color: #c6a568;
            font-size: 9px;
            font-weight: 800;
            letter-spacing: 2px;
            margin: 0 0 6px;
          }

          .nv-toast-content strong {
            color: #f5e8c8;
            font-family: Cinzel, serif;
            font-size: 15px;
          }

          .nv-toast-content span {
            display: block;
            color: #b9afc2;
            font-size: 11px;
            margin-top: 6px;
          }

          .nv-achievement-toast > button {
            border: none;
            background: transparent;
            color: #9b91a6;
            font-size: 23px;
            cursor: pointer;
            align-self: flex-start;
          }

          @keyframes nvAchievementEnter {
            from {
              opacity: 0;
              transform: translate(-50%, -25px) scale(.92);
            }
            to {
              opacity: 1;
              transform: translate(-50%, 0) scale(1);
            }
          }

          @keyframes nvTrophyGlow {
            0%, 100% {
              filter: drop-shadow(0 0 3px #c6a568);
            }
            50% {
              filter: drop-shadow(0 0 13px #c6a568);
            }
          }

          .nv-luxury-bell:hover {
            border-color: rgba(224,190,126,.65);
            box-shadow: 0 0 18px rgba(198,165,104,.12);
          }

          .nv-luxury-bell:hover svg {
            filter: drop-shadow(0 0 5px rgba(198,165,104,.55));
          }

          @media (max-width: 850px) {
            .nv-minimal-inner {
              gap: 12px;
            }

            .nv-brand-subtitle {
              display: none;
            }

            .nv-icon-navigation {
              gap: 4px;
            }

            .nv-icon-link {
              width: 36px;
              height: 40px;
            }
          }

          @media (max-width: 560px) {
            .nv-minimal-inner {
              flex-wrap: wrap;
              justify-content: space-between;
              padding-top: 10px;
              padding-bottom: 10px;
            }

            .nv-icon-navigation {
              position: static;
              transform: none;
              order: 3;
              flex-basis: 100%;
              justify-content: space-around;
              border-top: 1px solid rgba(198,165,104,.12);
              padding-top: 8px;
            }

            .nv-icon-link {
              width: 40px;
            }

            .nv-minimal-actions {
              gap: 7px;
            }

            .nv-profile-close {
              top: 35px;
              right: 35px;
              width: 40px;
              height: 40px;
            }

            .nv-profile-screen {
              padding: 30px 20px 25px;
            }

            .nv-profile-screen::before {
              inset: 12px;
            }

            .nv-profile-screen::after {
              inset: 18px;
            }

            .nv-profile-screen-top {
              gap: 9px;
              font-size: 8px;
              letter-spacing: 3px;
            }

            .nv-profile-top-line {
              width: 25px;
            }

            .nv-profile-emblem {
              transform: scale(.85);
              margin-bottom: 15px;
            }

            .nv-profile-screen-content h1 {
              letter-spacing: 2px;
            }

            .nv-profile-description {
              font-size: 12px;
            }

            .nv-profile-screen-footer {
              gap: 9px;
              font-size: 7px;
              letter-spacing: 2px;
            }

            .nv-profile-auth-content {
              padding: 12px 0;
            }

            .nv-profile-auth-screen .nv-profile-screen-top {
              margin-top: 5px;
            }

            .nv-friend-request-area {
              padding-left: 0;
            }
          }

          @media (max-height: 760px) {
            .nv-profile-auth-screen {
              justify-content: flex-start;
            }

            .nv-profile-auth-screen .nv-profile-screen-content {
              margin: 35px auto 20px;
            }
          }

          /* Mobile-first refinements */
          @media (max-width: 560px) {
            .nv-minimal-inner {
              width: 100%;
              box-sizing: border-box;
              column-gap: 8px;
              row-gap: 8px;
              padding-left: max(12px, env(safe-area-inset-left));
              padding-right: max(12px, env(safe-area-inset-right));
            }

            .nv-brand {
              min-width: 0;
              flex: 1 1 auto;
              gap: 8px;
            }

            .nv-logo-wrap {
              flex: 0 0 auto;
            }

            .nv-brand-text {
              min-width: 0;
            }

            .nv-brand-name {
              font-size: clamp(10px, 3.2vw, 13px);
              letter-spacing: 1.4px;
              white-space: nowrap;
            }

            .nv-minimal-actions {
              flex: 0 0 auto;
              gap: 8px;
            }

            .nv-action-button {
              width: 42px;
              height: 42px;
              min-width: 42px;
              min-height: 42px;
              border-radius: 12px;
              -webkit-tap-highlight-color: transparent;
            }

            .nv-icon-navigation {
              width: 100%;
              box-sizing: border-box;
              gap: 4px;
              padding: 9px 0 2px;
              margin-top: 2px;
            }

            .nv-icon-link {
              flex: 1 1 0;
              min-width: 0;
              min-height: 44px;
              width: auto;
              border-radius: 11px;
              -webkit-tap-highlight-color: transparent;
            }

            .nv-icon-link svg {
              width: 22px;
              height: 22px;
            }

            .nv-icon-link.active::after {
              bottom: -2px;
            }

            .nv-icon-link::before {
              display: none;
            }

            .nv-notification-dropdown {
              position: fixed;
              top: calc(var(--nv-header-bottom, 112px) + env(safe-area-inset-top));
              left: 12px;
              right: 12px;
              width: auto;
              max-width: none;
              max-height: calc(100dvh - 132px - env(safe-area-inset-bottom));
              border-radius: 14px;
            }

            .nv-notification-list {
              max-height: min(58dvh, 440px);
              overscroll-behavior: contain;
              -webkit-overflow-scrolling: touch;
            }

            .nv-notification-item {
              padding: 14px 13px;
              gap: 12px;
            }

            .nv-notification-content strong {
              font-size: 13px;
              line-height: 1.35;
            }

            .nv-notification-content span {
              font-size: 12px;
              overflow-wrap: anywhere;
            }

            .nv-friend-request-actions {
              gap: 10px;
            }

            .nv-friend-request-button {
              min-width: 0;
              min-height: 42px;
              flex: 1 1 0;
              padding: 9px 12px;
              font-size: 12px;
            }

            .nv-mark-all,
            .nv-view-requests {
              min-height: 40px;
              padding: 8px 4px;
            }

            .nv-profile-screen {
              min-height: 100%;
              padding-top: max(28px, env(safe-area-inset-top));
              padding-bottom: max(24px, env(safe-area-inset-bottom));
            }

            .nv-profile-close {
              top: max(28px, env(safe-area-inset-top));
              right: max(28px, env(safe-area-inset-right));
              width: 44px;
              height: 44px;
            }

            .nv-profile-screen-content {
              padding: 28px 8px;
            }

            .nv-profile-screen-content h1 {
              font-size: clamp(27px, 8vw, 38px);
              line-height: 1.2;
              overflow-wrap: anywhere;
            }

            .nv-profile-signin {
              width: min(100%, 300px);
              min-height: 52px;
            }

            .nv-achievement-toast {
              top: max(12px, env(safe-area-inset-top));
              width: calc(100vw - 24px);
              gap: 11px;
              padding: 14px;
            }

            .nv-toast-icon {
              font-size: 30px;
            }

            .nv-toast-content strong {
              font-size: 13px;
              overflow-wrap: anywhere;
            }

            .nv-toast-content span {
              line-height: 1.4;
              overflow-wrap: anywhere;
            }
          }

          @media (max-width: 380px) {
            .nv-logo-wrap :is(svg, img) {
              max-width: 36px;
              max-height: 36px;
            }

            .nv-brand-name {
              font-size: 9px;
              letter-spacing: 1px;
            }

            .nv-icon-navigation {
              gap: 1px;
            }

            .nv-icon-link {
              min-height: 42px;
            }

            .nv-icon-link svg {
              width: 20px;
              height: 20px;
            }

            .nv-dropdown-header {
              padding: 13px;
            }
          }

          @media (max-width: 560px) and (max-height: 650px) {
            .nv-profile-screen {
              justify-content: flex-start;
              overflow-y: auto;
            }

            .nv-profile-screen-content {
              margin: 18px auto;
              padding: 18px 8px;
            }

            .nv-profile-emblem {
              transform: scale(.72);
              margin-bottom: 0;
            }

            .nv-profile-eyebrow {
              margin-bottom: 12px;
              letter-spacing: 3px;
            }

            .nv-profile-description {
              margin-bottom: 22px;
              line-height: 1.7;
            }

            .nv-profile-screen-footer {
              padding-bottom: 4px;
            }
          }

          @media (hover: none) {
            .nv-icon-link:hover,
            .nv-action-button:hover {
              transform: none;
            }

            .nv-icon-link:active,
            .nv-action-button:active,
            .nv-friend-request-button:active {
              opacity: .78;
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .nv-profile-overlay,
            .nv-profile-screen,
            .nv-profile-emblem-ring {
              animation: none;
            }
          }
        `}
      </style>
    </header>
  );
}
