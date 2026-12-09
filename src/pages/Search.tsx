import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  searchGames,
  coverUrl,
  getSearchFilterOptions,
} from "../lib/igdb";
import type {
  IgdbGame,
  IgdbFilterOption,
} from "../lib/igdb";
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

  const [platforms, setPlatforms] = useState<IgdbFilterOption[]>([]);
  const [genres, setGenres] = useState<IgdbFilterOption[]>([]);
  const [filtersLoading, setFiltersLoading] = useState(true);
  const [filterError, setFilterError] = useState<string | null>(null);

  const [filterPanelOpen, setFilterPanelOpen] = useState(false);

  const [draftPlatforms, setDraftPlatforms] = useState<number[]>([]);
  const [draftGenres, setDraftGenres] = useState<number[]>([]);

  const [activePlatforms, setActivePlatforms] = useState<number[]>([]);
  const [activeGenres, setActiveGenres] = useState<number[]>([]);

  const { session } = useSession();
  const searchRequest = useRef(0);

  const hasActiveFilters =
    activePlatforms.length > 0 || activeGenres.length > 0;

  async function runSearch(
    q: string,
    selectedPlatforms = activePlatforms,
    selectedGenres = activeGenres
  ) {
    const currentRequest = ++searchRequest.current;
    const trimmedQuery = q.trim();

    const hasFilters =
      selectedPlatforms.length > 0 || selectedGenres.length > 0;

    if (!trimmedQuery && !hasFilters) {
      setResults([]);
      setError(null);
      setLoading(false);
      setSearched(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const games = await searchGames(
        trimmedQuery,
        0,
        60,
        false,
        {
          platformIds: selectedPlatforms,
          genreIds: selectedGenres,
        }
      );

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
    let cancelled = false;

    async function loadFilters() {
      setFiltersLoading(true);
      setFilterError(null);

      try {
        const options = await getSearchFilterOptions();

        if (cancelled) return;

        setPlatforms(options.platforms);
        setGenres(options.genres);
      } catch (err) {
        if (cancelled) return;

        setFilterError(
          err instanceof Error
            ? err.message
            : "Impossible de charger les filtres."
        );
      } finally {
        if (!cancelled) {
          setFiltersLoading(false);
        }
      }
    }

    loadFilters();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    const hasFilters =
      activePlatforms.length > 0 || activeGenres.length > 0;

    if (!query.trim() && !hasFilters) {
      searchRequest.current++;
      setResults([]);
      setError(null);
      setLoading(false);
      setSearched(false);
      return;
    }

    const timeout = window.setTimeout(() => {
      runSearch(query, activePlatforms, activeGenres);
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [query, activePlatforms, activeGenres]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (query.trim() || hasActiveFilters) {
      await runSearch(query, activePlatforms, activeGenres);
    }
  }

  function togglePlatform(id: number) {
    setDraftPlatforms((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  function toggleGenre(id: number) {
    setDraftGenres((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  function openFilters() {
    setDraftPlatforms(activePlatforms);
    setDraftGenres(activeGenres);
    setFilterPanelOpen(true);
  }

  function confirmFilters() {
    setActivePlatforms(draftPlatforms);
    setActiveGenres(draftGenres);
    setFilterPanelOpen(false);
  }

  function clearFilters() {
    setDraftPlatforms([]);
    setDraftGenres([]);
    setActivePlatforms([]);
    setActiveGenres([]);
    setFilterPanelOpen(false);
  }

  function removePlatform(id: number) {
    setActivePlatforms((current) =>
      current.filter((item) => item !== id)
    );

    setDraftPlatforms((current) =>
      current.filter((item) => item !== id)
    );
  }

  function removeGenre(id: number) {
    setActiveGenres((current) =>
      current.filter((item) => item !== id)
    );

    setDraftGenres((current) =>
      current.filter((item) => item !== id)
    );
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
        <div
          style={{
            display: "flex",
            gap: "8px",
            alignItems: "stretch",
          }}
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Zelda, Hollow Knight, Elden Ring…"
            style={{ flex: 1, minWidth: 0 }}
          />

          <button
            type="button"
            className="btn"
            onClick={openFilters}
            aria-label="Ouvrir les filtres"
            title="Filtres"
          >
            ⚙ Filtres
            {hasActiveFilters
              ? ` (${activePlatforms.length + activeGenres.length})`
              : ""}
          </button>

          <button
            type="submit"
            className="btn"
            disabled={loading || (!query.trim() && !hasActiveFilters)}
          >
            {loading ? "Recherche…" : "Chercher"}
          </button>
        </div>
      </form>

      {hasActiveFilters && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            alignItems: "center",
            marginTop: "14px",
          }}
        >
          {activePlatforms.map((id) => {
            const platform = platforms.find((item) => item.id === id);

            if (!platform) return null;

            return (
              <button
                key={`platform-${id}`}
                type="button"
                className="btn"
                onClick={() => removePlatform(id)}
                title={`Retirer ${platform.name}`}
              >
                {platform.name} ×
              </button>
            );
          })}

          {activeGenres.map((id) => {
            const genre = genres.find((item) => item.id === id);

            if (!genre) return null;

            return (
              <button
                key={`genre-${id}`}
                type="button"
                className="btn"
                onClick={() => removeGenre(id)}
                title={`Retirer ${genre.name}`}
              >
                {genre.name} ×
              </button>
            );
          })}

          <button
            type="button"
            className="btn"
            onClick={clearFilters}
          >
            Tout effacer
          </button>
        </div>
      )}

      {filterPanelOpen && (
        <div
          className="card"
          style={{
            marginTop: "16px",
            padding: "20px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <h3 style={{ margin: 0 }}>Filtres de recherche</h3>

            <button
              type="button"
              className="btn"
              onClick={() => setFilterPanelOpen(false)}
            >
              Fermer ×
            </button>
          </div>

          {filtersLoading ? (
            <p>Chargement des genres et plateformes disponibles…</p>
          ) : filterError ? (
            <p className="empty-title">
              Impossible de charger les filtres : {filterError}
            </p>
          ) : (
            <>
              <div style={{ marginBottom: "22px" }}>
                <h3>Plateformes</h3>

                {platforms.length === 0 ? (
                  <p>Aucune plateforme disponible.</p>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fill, minmax(170px, 1fr))",
                      gap: "10px",
                    }}
                  >
                    {platforms.map((platform) => (
                      <label
                        key={platform.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={draftPlatforms.includes(platform.id)}
                          onChange={() => togglePlatform(platform.id)}
                        />
                        {platform.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ marginBottom: "22px" }}>
                <h3>Genres</h3>

                {genres.length === 0 ? (
                  <p>Aucun genre disponible.</p>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fill, minmax(170px, 1fr))",
                      gap: "10px",
                    }}
                  >
                    {genres.map((genre) => (
                      <label
                        key={genre.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={draftGenres.includes(genre.id)}
                          onChange={() => toggleGenre(genre.id)}
                        />
                        {genre.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              justifyContent: "flex-end",
            }}
          >
            <button
              type="button"
              className="btn"
              onClick={() => {
                setDraftPlatforms([]);
                setDraftGenres([]);
              }}
            >
              Réinitialiser la sélection
            </button>

            <button
              type="button"
              className="btn"
              onClick={confirmFilters}
              disabled={filtersLoading || !!filterError}
            >
              Confirmer
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div className="empty">
          <p>Recherche des jeux…</p>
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
          <p>Aucun jeu trouvé avec ces critères.</p>
        </div>
      )}

      {!searched && !loading && !query.trim() && !hasActiveFilters && (
        <div className="empty">
          <p>
            Commence à taper ou utilise les filtres pour découvrir des jeux.
          </p>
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