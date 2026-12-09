export type GameStatus = "to_discover" | "playing" | "finished" | "abandoned";

export interface Game {
  id: string;
  title: string;
  cover_url: string | null;
  banner_url: string | null;
  release_date: string | null;
  developer: string | null;
  publisher: string | null;
  genre: string | null;
  subgenre: string | null;
  platforms: string[];
  modes: string[];
  pegi: number | null;
  synopsis: string | null;
  story: string | null;
  gameplay: string | null;
  atmosphere: string | null;
  pros: string[];
  cons: string[];
  rating: number | null;
  review: string | null;
  comments: string | null;
  status: GameStatus;
  playtime_hours: number | null;
  started_on: string | null;
  finished_on: string | null;
  is_favorite: boolean;
  trailer_url: string | null;
  created_at: string;
  updated_at: string;
}