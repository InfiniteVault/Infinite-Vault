
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        setError("Le lien est invalide ou a expiré. Demande un nouveau lien.");
        return;
      }

      if (data.session) {
        setReady(true);
      } else {
        setError("Le lien est invalide ou a expiré. Demande un nouveau lien.");
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (event === "PASSWORD_RECOVERY" && session) {
        setReady(true);
        setError(null);
      }
    });

    checkSession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    setSuccess(true);

    setTimeout(() => {
      navigate("/recherche");
    }, 2000);
  }

  return (
    <section className="block">
      <h2>Reset Password</h2>

      {success ? (
        <div className="empty">
          <p>Ton mot de passe a été modifié avec succès !</p>
          <p>Redirection vers Infinite Vault...</p>
        </div>
      ) : ready ? (
        <form onSubmit={onSubmit}>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nouveau mot de passe"
            minLength={6}
            required
          />

          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirmer le nouveau mot de passe"
            minLength={6}
            required
          />

          <button type="submit" className="btn" disabled={loading}>
            {loading ? "Updating..." : "Update Password"}
          </button>
        </form>
      ) : (
        <div className="empty">
          <p>
            {error || "Vérification de ton lien de réinitialisation..."}
          </p>
          <button
            className="btn"
            type="button"
            onClick={() => navigate("/connexion")}
          >
            Back to Sign In
          </button>
        </div>
      )}

      {error && ready && (
        <div className="empty">
          <p>{error}</p>
        </div>
      )}
    </section>
  );
}
