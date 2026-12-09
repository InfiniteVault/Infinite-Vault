
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/useSession";

export default function Login() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { session } = useSession();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      setLoading(false);

      if (error) setError(error.message);
      else navigate("/recherche");

      return;
    }

    if (password.length < 6) {
      setLoading(false);
      setError("Le mot de passe doit faire au moins 6 caractères.");
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
    } else if (data.session) {
      navigate("/recherche");
    } else {
      setInfo(
        "Compte créé. Vérifie ta boîte mail si une confirmation est demandée."
      );
      setMode("login");
    }
  }

  async function onForgotPassword() {
    if (!email.trim()) {
      setError("Entre d'abord ton adresse e-mail.");
      return;
    }

    setLoading(true);
    setError(null);
    setInfo(null);

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      }
    );

    setLoading(false);

    if (error) {
      setError(error.message);
    } else {
      setInfo(
        "Un lien de réinitialisation a été envoyé si cette adresse possède un compte. Vérifie également tes courriers indésirables."
      );
    }
  }

  async function onLogout() {
    await supabase.auth.signOut();
  }

  function switchMode() {
    setMode(mode === "login" ? "signup" : "login");
    setError(null);
    setInfo(null);
  }

  if (session) {
    return (
      <section className="block">
        <h2>Connecté</h2>
        <p>Tu es connecté avec {session.user.email}.</p>
        <button className="btn" onClick={onLogout}>
          Se déconnecter
        </button>
      </section>
    );
  }

  return (
    <section className="block">
      <h2>{mode === "login" ? "Connexion" : "Créer un compte"}</h2>

      <form onSubmit={onSubmit}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Ton adresse mail"
          required
        />

        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Ton mot de passe"
          required
        />

        {mode === "login" && (
          <p>
            <button
              type="button"
              className="btn"
              onClick={onForgotPassword}
              disabled={loading}
            >
              Forgot password?
            </button>
          </p>
        )}

        <button type="submit" className="btn" disabled={loading}>
          {loading
            ? "Un instant…"
            : mode === "login"
            ? "Se connecter"
            : "Créer mon compte"}
        </button>
      </form>

      {info && (
        <div className="empty">
          <p>{info}</p>
        </div>
      )}

      {error && (
        <div className="empty">
          <p className="empty-title">
            {mode === "login"
              ? "Connexion impossible."
              : "Inscription impossible."}
          </p>
          <p>{error}</p>
        </div>
      )}

      <p>
        {mode === "login" ? "Pas encore de compte ? " : "Déjà un compte ? "}
        <button type="button" className="btn" onClick={switchMode}>
          {mode === "login" ? "Créer un compte" : "Se connecter"}
        </button>
      </p>
    </section>
  );
}
