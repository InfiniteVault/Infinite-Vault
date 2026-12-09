
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

type Friendship = {
  id: number;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
};

type View = "friends" | "requests" | "sent";

export default function Friends() {
  const [userId, setUserId] = useState("");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [message, setMessage] = useState("");
  const [activeView, setActiveView] = useState<View>("friends");

  const loadData = useCallback(async () => {
    const { data: authData } = await supabase.auth.getUser();

    if (!authData.user) {
      setLoading(false);
      return;
    }

    const currentUserId = authData.user.id;
    setUserId(currentUserId);

    const { data, error } = await supabase
      .from("friendships")
      .select("*")
      .or(
        `requester_id.eq.${currentUserId},addressee_id.eq.${currentUserId}`
      )
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("Unable to load your friendships.");
      setLoading(false);
      return;
    }

    const friendshipRows = (data || []) as Friendship[];
    setFriendships(friendshipRows);

    const profileIds = [
      ...new Set(
        friendshipRows.flatMap((friendship) => [
          friendship.requester_id,
          friendship.addressee_id,
        ])
      ),
    ].filter((id) => id !== currentUserId);

    if (profileIds.length > 0) {
      const { data: profileData } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", profileIds);

      setProfiles((profileData || []) as Profile[]);
    } else {
      setProfiles([]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const searchMembers = async () => {
    const term = search.trim();

    if (term.length < 2) {
      setResults([]);
      setHasSearched(false);
      return;
    }

    setSearching(true);
    setHasSearched(true);
    setMessage("");

    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .eq("is_public", true)
      .neq("id", userId)
      .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
      .limit(20);

    if (error) {
      setMessage("Unable to search members.");
      setResults([]);
    } else {
      setResults((data || []) as Profile[]);
    }

    setSearching(false);
  };

  const sendRequest = async (profileId: string) => {
    setMessage("");

    const { error } = await supabase.from("friendships").insert({
      requester_id: userId,
      addressee_id: profileId,
      status: "pending",
    });

    if (error) {
      setMessage(
        error.code === "23505"
          ? "A friendship request already exists."
          : "Unable to send the friend request."
      );
      return;
    }

    setMessage("Friend request sent!");
    await loadData();
  };

  const respondToRequest = async (
    friendshipId: number,
    status: "accepted" | "declined"
  ) => {
    const { error } = await supabase
      .from("friendships")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", friendshipId);

    if (error) {
      setMessage("Unable to update this friend request.");
      return;
    }

    setMessage(
      status === "accepted"
        ? "Friend request accepted!"
        : "Request declined."
    );

    await loadData();
  };

  const getProfile = (id: string) =>
    profiles.find((profile) => profile.id === id);

  const incoming = friendships.filter(
    (friendship) =>
      friendship.status === "pending" &&
      friendship.addressee_id === userId
  );

  const outgoing = friendships.filter(
    (friendship) =>
      friendship.status === "pending" &&
      friendship.requester_id === userId
  );

  const friends = friendships.filter(
    (friendship) => friendship.status === "accepted"
  );

  const getRelationship = (profileId: string) =>
    friendships.find(
      (friendship) =>
        friendship.requester_id === profileId ||
        friendship.addressee_id === profileId
    );

  const buttonClass =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/15 px-4 py-2.5 text-sm font-semibold text-violet-200 transition hover:border-violet-300/60 hover:bg-violet-500/25 disabled:cursor-not-allowed disabled:opacity-40";

  const ProfileCard = ({
    profile,
    action,
  }: {
    profile: Profile;
    action?: ReactNode;
  }) => (
    <div className="group flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#111019] p-4 transition duration-200 hover:border-violet-400/30 hover:bg-[#171321]">
      <Link
        to={`/profile/${profile.username || ""}`}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <div className="relative h-12 w-12 shrink-0">
          <div className="h-full w-full overflow-hidden rounded-full border border-violet-400/30 bg-violet-950/60">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-lg font-bold text-violet-200">
                {(profile.display_name || profile.username || "?")
                  .charAt(0)
                  .toUpperCase()}
              </div>
            )}
          </div>
          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#111019] bg-gray-500" />
        </div>

        <div className="min-w-0">
          <p className="truncate font-semibold text-white transition group-hover:text-violet-200">
            {profile.display_name || profile.username || "Unknown member"}
          </p>
          <p className="mt-0.5 truncate text-sm text-gray-500">
            @{profile.username || "member"}
          </p>
        </div>
      </Link>

      {action && <div className="shrink-0">{action}</div>}
    </div>
  );

  const EmptyState = ({
    icon,
    title,
    description,
  }: {
    icon: string;
    title: string;
    description: string;
  }) => (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-5 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-500/10 text-2xl text-violet-300">
        {icon}
      </div>
      <h3 className="font-semibold text-white">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-6 text-gray-500">
        {description}
      </p>
    </div>
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-24 text-center text-gray-400">
        <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-violet-400/20 border-t-violet-400" />
        Loading your community...
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-32 text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border border-violet-400/20 bg-violet-500/10 text-3xl">
          ♡
        </div>
        <h1 className="text-3xl font-bold text-white">Your Friends</h1>
        <p className="mt-3 text-gray-400">
          Sign in to connect with other players.
        </p>
        <Link to="/connexion" className={`${buttonClass} mt-7`}>
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 pb-20 pt-10 text-white sm:px-8">
      <div className="relative mb-8 overflow-hidden rounded-3xl border border-violet-400/15 bg-gradient-to-br from-[#211333] via-[#15111f] to-[#0d0b13] p-7 sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-violet-600/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative">
          <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-violet-300">
            <span className="h-px w-6 bg-violet-400" />
            Infinite Vault Community
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-violet-300 sm:text-5xl">
            Your Friends.
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-7 text-gray-400 sm:text-base">
            Build your gaming circle, connect with other players and share
            your passion for games.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
              <p className="text-2xl font-bold text-[#e8d5a5]">
                {friends.length}
              </p>
              <p className="mt-1 text-xs text-gray-400">Friends</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
              <p className="text-2xl font-bold text-[#e8d5a5]">
                {incoming.length}
              </p>
              <p className="mt-1 text-xs text-gray-400">Received requests</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
              <p className="text-2xl font-bold text-[#e8d5a5]">
                {outgoing.length}
              </p>
              <p className="mt-1 text-xs text-gray-400">Sent requests</p>
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-violet-400/20 bg-violet-500/10 px-4 py-3 text-sm text-violet-200">
          <span>{message}</span>
          <button
            onClick={() => setMessage("")}
            className="text-violet-300 transition hover:text-white"
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      <section className="mb-10 rounded-3xl border border-white/[0.07] bg-[#100e17] p-5 sm:p-7">
        <div className="mb-5 flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 -translate-y-2 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-500/10 text-xl text-violet-300">
            ⌕
          </div>

          <div className="min-w-0">
            <h2 className="font-semibold leading-6 text-white">
              Discover Players
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Find people to add to your gaming circle.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-gray-500">
              ⌕
            </span>
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setHasSearched(false);
                setResults([]);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") searchMembers();
              }}
              placeholder="Search by username or display name..."
              className="w-full rounded-xl border border-white/10 bg-[#09080e] py-3.5 pl-14 pr-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-500/10"
            />
          </div>

          <button
            onClick={searchMembers}
            disabled={searching || search.trim().length < 2}
            className={`${buttonClass} min-w-[120px] sm:min-w-[132px]`}
          >
            {searching ? "Searching..." : "Search"}
          </button>
        </div>

        {results.length > 0 && (
          <div className="mt-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-gray-500">
              Search results · {results.length}
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              {results.map((profile) => {
                const relationship = getRelationship(profile.id);
                let action: ReactNode;

                if (relationship?.status === "accepted") {
                  action = (
                    <span className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300">
                      Friends
                    </span>
                  );
                } else if (relationship?.status === "pending") {
                  action = (
                    <span className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-gray-400">
                      {relationship.requester_id === userId
                        ? "Request sent"
                        : "Request received"}
                    </span>
                  );
                } else {
                  action = (
                    <button
                      onClick={() => sendRequest(profile.id)}
                      className={buttonClass}
                    >
                      + Add
                    </button>
                  );
                }

                return (
                  <ProfileCard
                    key={profile.id}
                    profile={profile}
                    action={action}
                  />
                );
              })}
            </div>
          </div>
        )}

        {hasSearched && !searching && results.length === 0 && (
          <p className="mt-5 rounded-xl bg-white/[0.03] px-4 py-5 text-center text-sm text-gray-500">
            No players found. Try another username.
          </p>
        )}
      </section>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
            Your network
          </p>
          <h2 className="mt-1 text-2xl font-bold">Community Hub</h2>
        </div>

        <div className="flex rounded-xl border border-white/[0.07] bg-[#100e17] p-1">
          {(
            [
              { id: "friends", label: "Friends", count: friends.length },
              { id: "requests", label: "Requests", count: incoming.length },
              { id: "sent", label: "Sent", count: outgoing.length },
            ] as { id: View; label: string; count: number }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveView(tab.id)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                activeView === tab.id
                  ? "bg-violet-500/20 text-violet-200 shadow-sm"
                  : "text-gray-500 hover:text-white"
              }`}
            >
              {tab.label}
              <span className="ml-2 text-[#e8d5a5]">{tab.count}</span>
            </button>
          ))}
        </div>
      </div>

      {activeView === "friends" && (
        <section>
          {friends.length === 0 ? (
            <EmptyState
              icon="♡"
              title="Your circle is waiting"
              description="You haven't added any friends yet. Search for players above and start building your gaming community."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {friends.map((friendship) => {
                const friendId =
                  friendship.requester_id === userId
                    ? friendship.addressee_id
                    : friendship.requester_id;

                const profile = getProfile(friendId);
                if (!profile) return null;

                return (
                  <ProfileCard
                    key={friendship.id}
                    profile={profile}
                    action={
                      <span className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300">
                        Connected
                      </span>
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeView === "requests" && (
        <section>
          {incoming.length === 0 ? (
            <EmptyState
              icon="✉"
              title="No new requests"
              description="When someone wants to connect with you, their request will appear here."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {incoming.map((friendship) => {
                const profile = getProfile(friendship.requester_id);
                if (!profile) return null;

                return (
                  <ProfileCard
                    key={friendship.id}
                    profile={profile}
                    action={
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            respondToRequest(friendship.id, "accepted")
                          }
                          className="rounded-xl bg-violet-500 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-400"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() =>
                            respondToRequest(friendship.id, "declined")
                          }
                          className="rounded-xl border border-white/10 px-3 py-2.5 text-xs font-semibold text-gray-400 transition hover:border-red-400/30 hover:bg-red-400/10 hover:text-red-300"
                        >
                          Decline
                        </button>
                      </div>
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeView === "sent" && (
        <section>
          {outgoing.length === 0 ? (
            <EmptyState
              icon="↗"
              title="No pending invitations"
              description="Friend requests you send will be listed here until the other player responds."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {outgoing.map((friendship) => {
                const profile = getProfile(friendship.addressee_id);
                if (!profile) return null;

                return (
                  <ProfileCard
                    key={friendship.id}
                    profile={profile}
                    action={
                      <span className="rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-300">
                        Pending
                      </span>
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
