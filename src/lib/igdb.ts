
import { supabase } from "./supabase";

export interface IgdbGame {
  id: number;
  name: string;
  cover?: { image_id: string };
  first_release_date?: number;
  genres?: { name: string }[];
  platforms?: { name: string }[];
  summary?: string;
  total_rating?: number;
  total_rating_count?: number;
  videos?: {
    video_id: string;
    name: string;
  }[];
  popularity?: number;
  hypes?: number;
}

export function coverUrl(imageId: string | undefined): string | null {
  if (!imageId) return null;

  return `https://images.igdb.com/igdb/image/upload/t_cover_big/${imageId}.jpg`;
}

export function trailerUrl(videos: IgdbGame["videos"]): string | null {
  const video = videos?.find((item) => item.video_id);

  return video
    ? `https://www.youtube.com/embed/${video.video_id}`
    : null;
}

export async function searchGames(
  query: string,
  offset = 0,
  limit = 60,
  featured = false
): Promise<IgdbGame[]> {
  const { data, error } = await supabase.functions.invoke("search-games", {
    body: {
      query,
      offset,
      limit,
      featured,
    },
  });

  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(String(data.error));

  const games = (data ?? []) as IgdbGame[];

  const normalizedQuery = query.trim().toLowerCase();

  return games.sort((a, b) => {
    const aName = a.name.toLowerCase();
    const bName = b.name.toLowerCase();

    const aExact = aName === normalizedQuery ? 1 : 0;
    const bExact = bName === normalizedQuery ? 1 : 0;

    if (aExact !== bExact) return bExact - aExact;

    const aStarts = aName.startsWith(normalizedQuery) ? 1 : 0;
    const bStarts = bName.startsWith(normalizedQuery) ? 1 : 0;

    if (aStarts !== bStarts) return bStarts - aStarts;

    const aPopularity = a.popularity ?? 0;
    const bPopularity = b.popularity ?? 0;

    if (aPopularity !== bPopularity) {
      return bPopularity - aPopularity;
    }

    const aRatingCount = a.total_rating_count ?? 0;
    const bRatingCount = b.total_rating_count ?? 0;

    return bRatingCount - aRatingCount;
  });
}

export async function getGameById(
  id: string | number
): Promise<IgdbGame | null> {
  const idString = String(id).trim();

  if (/^\d+$/.test(idString)) {
    const gameId = Number(idString);

    if (!Number.isSafeInteger(gameId) || gameId <= 0) {
      return null;
    }

    const { data, error } = await supabase.functions.invoke("search-games", {
      body: { id: gameId },
    });

    if (error) throw new Error(error.message);
    if (data?.error) throw new Error(String(data.error));

    const games = (data ?? []) as IgdbGame[];

    return games.find((game) => game.id === gameId) ?? null;
  }

  const { data: databaseGame, error: databaseError } = await supabase
    .from("games")
    .select("id, title, cover_url, release_date")
    .eq("id", idString)
    .maybeSingle();

  if (databaseError) throw databaseError;
  if (!databaseGame) return null;

  const results = await searchGames(databaseGame.title, 0, 20, false);

  const normalizedTitle = databaseGame.title.trim().toLowerCase();

  const exactMatch = results.find(
    (game) => game.name.trim().toLowerCase() === normalizedTitle
  );

  if (exactMatch) {
    return exactMatch;
  }

  const coverMatch = databaseGame.cover_url?.match(
    /\/([^/]+)\.jpg(?:\?.*)?$/
  );

  const releaseTimestamp = databaseGame.release_date
    ? Math.floor(new Date(databaseGame.release_date).getTime() / 1000)
    : undefined;

  return {
    id: 0,
    name: databaseGame.title,
    cover: coverMatch?.[1]
      ? { image_id: coverMatch[1] }
      : undefined,
    first_release_date:
      releaseTimestamp && Number.isFinite(releaseTimestamp)
        ? releaseTimestamp
        : undefined,
  };
}

export async function getRecommendations(
  seedTitles: string[]
): Promise<IgdbGame[]> {
  if (seedTitles.length === 0) return [];

  const { data, error } = await supabase.functions.invoke("search-games", {
    body: {
      recommendations: true,
      seedTitles: seedTitles.slice(0, 8),
    },
  });

  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(String(data.error));

  return (data ?? []) as IgdbGame[];
}
