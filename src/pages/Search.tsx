
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { searchGames, coverUrl } from "../lib/igdb";
import type { IgdbGame } from "../lib/igdb";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/useSession";

export default function Search() {
  const [params] = useSearchParams();
  const urlQuery = params.get("q") ?? "";

  const [query, setQuery] = useState(urlQuery);
  const [results, setResults] = useState<IgdbGame[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [added, setAdded] = useState<Record<number, string>>({});

  const { session } = useSession();
  const searchRequest = useRef(0);

  async function runSearch(q: string) {
    const currentRequest = ++searchRequest.current;

    if (!q.trim() || q.trim().length < 2) {
      setResults([]);
      setError(null);
      setLoading(false);
      setSearched(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const games = await searchGames(q.trim(), 0, 60);

      if (currentRequest !== searchRequest.current) return;

      setResults(games);
    } catch (err) {
      if (currentRequest !== searchRequest.current) return;

      setError(
        err instanceof Error
          ? err.message
          : String(err)
      );
      setResults([]);
    } finally {
      if (currentRequest === searchRequest.current) {
        setLoading(false);
        setSearched(true);
      }
    }
  }

  useEffect(() => {
    setQuery(urlQuery);

    if (urlQuery.trim().length >= 2) {
      runSearch(urlQuery.trim());
    } else {
      searchRequest.current++;
      setResults([]);
      setError(null);
      setLoading(false);
      setSearched(false);
    }
  }, [urlQuery]);

  useEffect(() => {
    if (query.trim().length < 2) {
      searchRequest.current++;
      setResults([]);
      setError(null);
      setLoading(false);
      setSearched(false);
      return;
    }

    const timeout = window.setTimeout(() => {
      runSearch(query);
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [query]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await runSearch(query);
  }

  async function addGame(g: IgdbGame) {
    setAdded((a) => ({ ...a, [g.id]: "…" }));

    const { data: existing, error: checkError } = await supabase
      .from("games")
      .select("id")
      .eq("title", g.name)
      .limit(1);

    if (checkError) {
      setAdded((a) => ({
        ...a,
        [g.id]: "Erreur : " + checkError.message,
      }));
      return;
    }

    if (existing && existing.length > 0) {
      setAdded((a) => ({
        ...a,
        [g.id]: "Déjà dans ta bibliothèque",
      }));
      return;
    }

    const release = g.first_release_date
      ? new Date(g.first_release_date * 1000)
          .toISOString()
          .slice(0, 10)
      : null;

    const { error } = await supabase.from("games").insert({
      title: g.name,
      cover_url: coverUrl(g.cover?.image_id),
      release_date: release,
      genre:
        g.genres && g.genres.length > 0
          ? g.genres[0].name
          : null,
      platforms: (g.platforms ?? []).map((p) => p.name),
      synopsis: g.summary ?? null,
    });

    setAdded((a) => ({
      ...a,
      [g.id]: error
        ? "Erreur : " + error.message
        : "Ajouté ✓",
    }));
  }

  return (
    <section className="block">
      <h2>Rechercher un jeu</h2>

      <form onSubmit={onSubmit}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Zelda, Hollow Knight, Elden Ring…"
        />

        <button
          type="submit"
          className="btn"
          disabled={loading || query.trim().length < 2}
        >
          {loading ? "Recherche…" : "Chercher"}
        </button>
      </form>

      {loading && (
        <div className="empty">
          <p>Recherche en cours…</p>
        </div>
      )}

      {error && (
        <div className="empty">
          <p className="empty-title">Recherche impossible.</p>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && searched && results.length === 0 && (
        <div className="empty">
          <p>Aucun jeu trouvé.</p>
        </div>
      )}

      {!searched && !loading && query.trim().length < 2 && (
        <div className="empty">
          <p>Commence à taper le nom d'un jeu pour voir les suggestions.</p>
        </div>
      )}

      <div className="grid">
        {results.map((g) => {
          const img = coverUrl(g.cover?.image_id);

          const year = g.first_release_date
            ? new Date(g.first_release_date * 1000).getFullYear()
            : null;

          return (
            <article key={g.id} className="card">
              {img ? (
                <img
                  src={img}
                  alt={g.name}
                  loading="lazy"
                />
              ) : (
                <div className="no-cover">
                  Pas de jaquette
                </div>
              )}

              <h3>{g.name}</h3>

              <p>
                {year ?? "Date inconnue"}
                {g.genres && g.genres.length > 0
                  ? " · " + g.genres.map((x) => x.name).join(", ")
                  : ""}
              </p>

              {session ? (
                added[g.id] ? (
                  <p>{added[g.id]}</p>
                ) : (
                  <button
                    className="btn"
                    onClick={() => addGame(g)}
                  >
                    Ajouter à ma bibliothèque
                  </button>
                )
              ) : (
                <p>Connecte-toi pour ajouter ce jeu.</p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
