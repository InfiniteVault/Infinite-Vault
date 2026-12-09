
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

  return (data ?? []) as IgdbGame[];
}

export async function getGameById(
  id: string | number
): Promise<IgdbGame | null> {
  const gameId = Number(id);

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
