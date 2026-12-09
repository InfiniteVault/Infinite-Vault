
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
  const idString = String(id).trim();

  // Cas 1 : l'identifiant est un identifiant IGDB numérique.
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

  // Cas 2 : l'identifiant est un identifiant interne Supabase.
  // On retrouve d'abord le jeu dans la table games.
  const { data: databaseGame, error: databaseError } = await supabase
    .from("games")
    .select("id, title, cover_url, release_date")
    .eq("id", idString)
    .maybeSingle();

  if (databaseError) throw databaseError;
  if (!databaseGame) return null;

  // On recherche ensuite le jeu correspondant dans IGDB par son titre.
  const results = await searchGames(databaseGame.title, 0, 20, false);

  const normalizedTitle = databaseGame.title.trim().toLowerCase();

  const exactMatch = results.find(
    (game) => game.name.trim().toLowerCase() === normalizedTitle
  );

  if (exactMatch) {
    return exactMatch;
  }

  // Si IGDB ne renvoie pas de correspondance exacte,
  // on conserve au minimum les informations présentes dans Supabase.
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
