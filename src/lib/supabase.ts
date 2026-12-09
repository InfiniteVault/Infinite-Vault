
import { createClient } from "@supabase/supabase-js";

const rawUrl = import.meta.env.VITE_SUPABASE_URL as
  | string
  | undefined;

const key = import.meta.env.VITE_SUPABASE_KEY as
  | string
  | undefined;

const url = rawUrl
  ?.trim()
  .replace(/\/+$/, "")
  .replace(/\/rest\/v1$/i, "");

export const supabaseConfigured = Boolean(url && key);

export const supabase = createClient(
  url || "http://localhost",
  key || "missing-key"
);
