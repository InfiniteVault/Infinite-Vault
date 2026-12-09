
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (event === "PASSWORD_RECOVERY" && session) {
        setReady(true);
        setChecking(false);
        setError(null);
      }
    });

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        setError(
          "Ton lien de réinitialisation est invalide ou a expiré. Demande un nouveau lien."
        );
        setChecking(false);
        return;
      }

      if (data.session) {
        setReady(true);
        setError(null);
      } else {
        setError(
          "Ton lien de réinitialisation est invalide ou a expiré. Demande un nouveau lien."
        );
      }

      setChecking(false);
    }

    checkSession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Ton mot de passe doit contenir au moins 6 caractères.");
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

    window.setTimeout(() => {
      navigate("/recherche");
    }, 2500);
  }

  return (
    <main className="iv-reset-page">
      <style>{`
        .iv-reset-page {
          min-height: calc(100vh - 70px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 55px 20px;
          position: relative;
          overflow: hidden;
          background:
            radial-gradient(ellipse at 50% 35%, rgba(107, 62, 190, 0.16), transparent 55%),
            #09080f;
          color: #f5f2ff;
          box-sizing: border-box;
        }

        .iv-reset-page * {
          box-sizing: border-box;
        }

        .iv-reset-glow {
          position: absolute;
          width: 420px;
          height: 420px;
          border-radius: 50%;
          background: rgba(119, 71, 220, 0.12);
          filter: blur(100px);
          pointer-events: none;
        }

        .iv-reset-card {
          width: 100%;
          max-width: 470px;
          position: relative;
          z-index: 1;
          padding: 45px 40px;
          border: 1px solid rgba(171, 137, 255, 0.17);
          border-radius: 20px;
          background: linear-gradient(
            145deg,
            rgba(27, 22, 42, 0.97),
            rgba(13, 11, 22, 0.98)
          );
          box-shadow:
            0 25px 80px rgba(0, 0, 0, 0.45),
            0 0 50px rgba(112, 67, 207, 0.08);
          text-align: center;
        }

        .iv-reset-symbol {
          width: 64px;
          height: 64px;
          margin: 0 auto 25px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 18px;
          border: 1px solid rgba(177, 143, 255, 0.3);
          background: rgba(126, 84, 220, 0.13);
          color: #c4a8ff;
          font-size: 27px;
          box-shadow: 0 0 30px rgba(132, 87, 231, 0.12);
        }

        .iv-reset-eyebrow {
          color: #a98be9;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 3px;
          margin-bottom: 12px;
        }

        .iv-reset-title {
          margin: 0;
          font-size: clamp(25px, 5vw, 32px);
          line-height: 1.2;
          font-weight: 800;
          letter-spacing: -0.8px;
          color: #fff;
        }

        .iv-reset-description {
          margin: 13px 0 30px;
          color: #a7a0b7;
          font-size: 14px;
          line-height: 1.7;
        }

        .iv-reset-form {
          display: flex;
          flex-direction: column;
          gap: 16px;
          text-align: left;
        }

        .iv-reset-label {
          display: block;
          margin-bottom: 9px;
          color: #d6cdea;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.5px;
        }

        .iv-reset-input {
          width: 100%;
          height: 51px;
          padding: 0 16px;
          border-radius: 9px;
          border: 1px solid rgba(164, 143, 205, 0.2);
          outline: none;
          background: rgba(7, 6, 13, 0.75);
          color: #fff;
          font-size: 14px;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .iv-reset-input::placeholder {
          color: #686174;
        }

        .iv-reset-input:focus {
          border-color: #9c76ed;
          box-shadow: 0 0 0 3px rgba(143, 99, 231, 0.13);
        }

        .iv-reset-button {
          width: 100%;
          min-height: 51px;
          margin-top: 7px;
          border: none;
          border-radius: 9px;
          background: linear-gradient(110deg, #8254d9, #a477f1);
          color: #fff;
          font-size: 13px;
          font-weight: 800;
          letter-spacing: 1px;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s, opacity 0.2s;
        }

        .iv-reset-button:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(135, 87, 224, 0.3);
        }

        .iv-reset-button:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .iv-reset-message {
          margin-top: 20px;
          padding: 13px 15px;
          border-radius: 9px;
          font-size: 13px;
          line-height: 1.6;
          text-align: left;
        }

        .iv-reset-error {
          color: #ffaaaa;
          border: 1px solid rgba(255, 100, 100, 0.2);
          background: rgba(170, 45, 45, 0.1);
        }

        .iv-reset-success {
          color: #a9edc3;
          border: 1px solid rgba(92, 207, 137, 0.2);
          background: rgba(40, 150, 85, 0.1);
          text-align: center;
        }

        .iv-reset-back {
          display: inline-block;
          margin-top: 25px;
          padding: 0;
          border: none;
          background: transparent;
          color: #a98be9;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: color 0.2s;
        }

        .iv-reset-back:hover {
          color: #d0baff;
        }

        .iv-reset-footer {
          margin-top: 30px;
          color: #625c70;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 2px;
        }

        @media (max-width: 520px) {
          .iv-reset-page {
            padding: 30px 15px;
          }

          .iv-reset-card {
            padding: 35px 23px;
          }
        }
      `}</style>

      <div className="iv-reset-glow" />

      <section className="iv-reset-card">
        <div className="iv-reset-symbol">
          {success ? "✓" : "✦"}
        </div>

        <div className="iv-reset-eyebrow">
          INFINITE VAULT
        </div>

        {success ? (
          <>
            <h1 className="iv-reset-title">
              Mot de passe modifié !
            </h1>

            <p className="iv-reset-description">
              Ton nouveau mot de passe a bien été enregistré.
              Tu vas être redirigé vers ton univers de jeu.
            </p>

            <div className="iv-reset-message iv-reset-success">
              Réinitialisation réussie. Redirection en cours...
            </div>
          </>
        ) : checking ? (
          <>
            <h1 className="iv-reset-title">
              Vérification
            </h1>

            <p className="iv-reset-description">
              Nous vérifions ton lien de réinitialisation.
              Un instant...
            </p>
          </>
        ) : ready ? (
          <>
            <h1 className="iv-reset-title">
              Nouveau mot de passe
            </h1>

            <p className="iv-reset-description">
              Choisis un nouveau mot de passe pour retrouver
              l'accès à ton compte Infinite Vault.
            </p>

            <form className="iv-reset-form" onSubmit={onSubmit}>
              <div>
                <label className="iv-reset-label">
                  NOUVEAU MOT DE PASSE
                </label>

                <input
                  className="iv-reset-input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 caractères"
                  minLength={6}
                  autoComplete="new-password"
                  required
                />
              </div>

              <div>
                <label className="iv-reset-label">
                  CONFIRMER LE MOT DE PASSE
                </label>

                <input
                  className="iv-reset-input"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Répète ton mot de passe"
                  minLength={6}
                  autoComplete="new-password"
                  required
                />
              </div>

              <button
                className="iv-reset-button"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "ENREGISTREMENT..."
                  : "MODIFIER MON MOT DE PASSE"}
              </button>
            </form>

            {error && (
              <div className="iv-reset-message iv-reset-error">
                {error}
              </div>
            )}
          </>
        ) : (
          <>
            <h1 className="iv-reset-title">
              Lien invalide
            </h1>

            <p className="iv-reset-description">
              Ce lien de réinitialisation est invalide ou a expiré.
              Tu peux demander un nouveau lien depuis la page de connexion.
            </p>

            {error && (
              <div className="iv-reset-message iv-reset-error">
                {error}
              </div>
            )}

            <button
              className="iv-reset-button"
              type="button"
              onClick={() => navigate("/connexion")}
            >
              RETOUR À LA CONNEXION
            </button>
          </>
        )}

        {!success && ready && (
          <button
            className="iv-reset-back"
            type="button"
            onClick={() => navigate("/connexion")}
          >
            ← Retour à la connexion
          </button>
        )}

        <div className="iv-reset-footer">
          YOUR GAMES. YOUR UNIVERSE.
        </div>
      </section>
    </main>
  );
}
