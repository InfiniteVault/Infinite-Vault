
import { useState } from "react";
import type { FormEvent } from "react";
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

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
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

      if (error) {
        setError(error.message);
      } else {
        navigate("/recherche");
      }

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
      <div className="iv-auth-page">
        <div className="iv-auth-card iv-connected-card">
          <div className="iv-auth-brand">INFINITE VAULT</div>
          <div className="iv-auth-divider" />
          <div className="iv-auth-emblem">✦</div>

          <p className="iv-auth-eyebrow">SESSION ACTIVE</p>
          <h1>Bienvenue.</h1>
          <p className="iv-auth-description">
            Tu es connecté avec
            <br />
            <span className="iv-auth-email">{session.user.email}</span>
          </p>

          <button
            className="iv-auth-button iv-auth-button-secondary"
            onClick={onLogout}
          >
            SE DÉCONNECTER
          </button>

          <button
            className="iv-auth-text-button"
            onClick={() => navigate("/recherche")}
          >
            Retour à la bibliothèque
          </button>
        </div>

        <AuthStyles />
      </div>
    );
  }

  return (
    <div className="iv-auth-page">
      <div className="iv-auth-background">
        <div className="iv-auth-glow iv-auth-glow-one" />
        <div className="iv-auth-glow iv-auth-glow-two" />
        <div className="iv-auth-grid" />
      </div>

      <main className="iv-auth-card">
        <div className="iv-auth-brand">INFINITE VAULT</div>

        <div className="iv-auth-divider">
          <span />
          <span className="iv-auth-divider-diamond">◆</span>
          <span />
        </div>

        <div className="iv-auth-emblem">✦</div>

        <p className="iv-auth-eyebrow">
          YOUR COLLECTION. YOUR UNIVERSE.
        </p>

        <h1>
          {mode === "login" ? "Welcome Back" : "Join the Vault"}
        </h1>

        <p className="iv-auth-description">
          {mode === "login"
            ? "Retrouve ton univers gaming."
            : "Crée ton compte et construis ta collection."}
        </p>

        <div className="iv-auth-tabs">
          <button
            type="button"
            className={mode === "login" ? "active" : ""}
            onClick={() => {
              setMode("login");
              setError(null);
              setInfo(null);
            }}
          >
            SIGN IN
          </button>

          <button
            type="button"
            className={mode === "signup" ? "active" : ""}
            onClick={() => {
              setMode("signup");
              setError(null);
              setInfo(null);
            }}
          >
            CREATE ACCOUNT
          </button>
        </div>

        <form className="iv-auth-form" onSubmit={onSubmit}>
          <label htmlFor="iv-email">EMAIL ADDRESS</label>
          <div className="iv-auth-input-wrap">
            <span className="iv-auth-input-icon">✉</span>
            <input
              id="iv-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="iv-auth-password-heading">
            <label htmlFor="iv-password">PASSWORD</label>

            {mode === "login" && (
              <button
                type="button"
                className="iv-auth-forgot"
                onClick={onForgotPassword}
                disabled={loading}
              >
                FORGOT PASSWORD?
              </button>
            )}
          </div>

          <div className="iv-auth-input-wrap">
            <span className="iv-auth-input-icon">✧</span>
            <input
              id="iv-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
            />
          </div>

          {mode === "signup" && (
            <p className="iv-auth-hint">
              Minimum 6 caractères.
            </p>
          )}

          {error && (
            <div className="iv-auth-message iv-auth-error">
              <span>!</span>
              <p>{error}</p>
            </div>
          )}

          {info && (
            <div className="iv-auth-message iv-auth-success">
              <span>✓</span>
              <p>{info}</p>
            </div>
          )}

          <button
            type="submit"
            className="iv-auth-button"
            disabled={loading}
          >
            {loading
              ? "PLEASE WAIT..."
              : mode === "login"
              ? "ENTER THE VAULT"
              : "CREATE MY ACCOUNT"}

            {!loading && <span>→</span>}
          </button>
        </form>

        <div className="iv-auth-bottom">
          <span />
          <p>
            {mode === "login"
              ? "NEW TO INFINITE VAULT?"
              : "ALREADY A MEMBER?"}
          </p>
          <span />
        </div>

        <button
          type="button"
          className="iv-auth-switch"
          onClick={switchMode}
        >
          {mode === "login"
            ? "Create your account"
            : "Sign in to your account"}
        </button>

        <div className="iv-auth-footer">
          <span>INFINITE VAULT</span>
          <span>✦</span>
          <span>EST. 2026</span>
        </div>
      </main>

      <AuthStyles />
    </div>
  );
}

function AuthStyles() {
  return (
    <style>{`
      .iv-auth-page {
        min-height: calc(100vh - 70px);
        width: 100%;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 55px 20px;
        overflow: hidden;
        background:
          radial-gradient(ellipse at 50% 35%, rgba(83, 39, 130, 0.19), transparent 55%),
          linear-gradient(145deg, #09080e 0%, #100c19 48%, #08070d 100%);
        color: #f5f0e8;
        font-family: inherit;
        isolation: isolate;
      }

      .iv-auth-background {
        position: absolute;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
        z-index: -1;
      }

      .iv-auth-glow {
        position: absolute;
        width: 420px;
        height: 420px;
        border-radius: 50%;
        filter: blur(110px);
        opacity: 0.17;
      }

      .iv-auth-glow-one {
        background: #7136b5;
        top: 5%;
        left: 10%;
      }

      .iv-auth-glow-two {
        background: #a77a31;
        bottom: -15%;
        right: 5%;
        opacity: 0.09;
      }

      .iv-auth-grid {
        position: absolute;
        inset: 0;
        opacity: 0.12;
        background-image:
          linear-gradient(rgba(190, 160, 110, 0.08) 1px, transparent 1px),
          linear-gradient(90deg, rgba(190, 160, 110, 0.08) 1px, transparent 1px);
        background-size: 70px 70px;
        mask-image: radial-gradient(ellipse at center, black, transparent 75%);
      }

      .iv-auth-card {
        width: 100%;
        max-width: 465px;
        position: relative;
        padding: 43px 43px 30px;
        border: 1px solid rgba(190, 151, 86, 0.27);
        border-radius: 5px;
        background:
          linear-gradient(145deg, rgba(28, 21, 39, 0.97), rgba(13, 11, 19, 0.98));
        box-shadow:
          0 25px 90px rgba(0, 0, 0, 0.55),
          0 0 60px rgba(103, 55, 153, 0.10),
          inset 0 1px 0 rgba(255, 255, 255, 0.035);
        animation: iv-auth-appear 0.55s ease both;
      }

      .iv-auth-card::before,
      .iv-auth-card::after {
        content: "";
        position: absolute;
        width: 35px;
        height: 35px;
        pointer-events: none;
      }

      .iv-auth-card::before {
        top: 9px;
        left: 9px;
        border-top: 1px solid rgba(207, 169, 104, 0.65);
        border-left: 1px solid rgba(207, 169, 104, 0.65);
      }

      .iv-auth-card::after {
        bottom: 9px;
        right: 9px;
        border-bottom: 1px solid rgba(207, 169, 104, 0.65);
        border-right: 1px solid rgba(207, 169, 104, 0.65);
      }

      .iv-auth-brand {
        color: #d6b77c;
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 5px;
        text-align: center;
      }

      .iv-auth-divider {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        margin: 20px auto 23px;
      }

      .iv-auth-divider > span:not(.iv-auth-divider-diamond) {
        width: 75px;
        height: 1px;
        background: linear-gradient(90deg, transparent, rgba(196, 158, 99, 0.65));
      }

      .iv-auth-divider > span:last-child {
        transform: rotate(180deg);
      }

      .iv-auth-divider-diamond {
        color: #c9a66c;
        font-size: 9px;
      }

      .iv-auth-emblem {
        width: 43px;
        height: 43px;
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 0 auto 15px;
        border: 1px solid rgba(202, 166, 108, 0.45);
        border-radius: 50%;
        color: #d9b879;
        font-size: 20px;
        background: rgba(130, 91, 166, 0.10);
        box-shadow: 0 0 25px rgba(145, 92, 192, 0.12);
      }

      .iv-auth-eyebrow {
        margin: 0;
        color: #aa8dba;
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 3px;
        text-align: center;
      }

      .iv-auth-card h1 {
        margin: 10px 0 8px;
        color: #f2e8d6;
        font-family: Georgia, "Times New Roman", serif;
        font-size: clamp(30px, 6vw, 37px);
        font-weight: 400;
        letter-spacing: 0.5px;
        text-align: center;
      }

      .iv-auth-description {
        margin: 0 0 29px;
        color: #9c94a7;
        font-size: 12px;
        line-height: 1.7;
        text-align: center;
      }

      .iv-auth-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 5px;
        padding: 5px;
        margin-bottom: 28px;
        border: 1px solid rgba(174, 143, 111, 0.15);
        background: rgba(0, 0, 0, 0.22);
      }

      .iv-auth-tabs button {
        min-height: 39px;
        border: 1px solid transparent;
        background: transparent;
        color: #82798c;
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 1.2px;
        cursor: pointer;
        transition: all 0.25s ease;
      }

      .iv-auth-tabs button:hover {
        color: #e2c48f;
      }

      .iv-auth-tabs button.active {
        border-color: rgba(201, 166, 108, 0.28);
        background: linear-gradient(110deg, rgba(106, 69, 139, 0.32), rgba(68, 43, 91, 0.22));
        color: #e5c58b;
        box-shadow: inset 0 -1px 0 rgba(209, 174, 115, 0.45);
      }

      .iv-auth-form {
        display: flex;
        flex-direction: column;
      }

      .iv-auth-form label {
        margin-bottom: 10px;
        color: #c4b8cc;
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 1.8px;
      }

      .iv-auth-input-wrap {
        height: 49px;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 0 15px;
        margin-bottom: 22px;
        border: 1px solid rgba(167, 146, 177, 0.20);
        background: rgba(5, 4, 9, 0.45);
        transition: border-color 0.25s ease, box-shadow 0.25s ease;
      }

      .iv-auth-input-wrap:focus-within {
        border-color: rgba(192, 151, 91, 0.75);
        box-shadow: 0 0 0 3px rgba(170, 125, 73, 0.08);
      }

      .iv-auth-input-icon {
        color: #b89a6b;
        font-size: 15px;
        flex-shrink: 0;
      }

      .iv-auth-input-wrap input {
        width: 100%;
        min-width: 0;
        height: 100%;
        border: none;
        outline: none;
        background: transparent;
        color: #f0e8f4;
        font-family: inherit;
        font-size: 12px;
      }

      .iv-auth-input-wrap input::placeholder {
        color: #61596a;
      }

      .iv-auth-password-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .iv-auth-forgot {
        margin: 0 0 10px;
        padding: 0;
        border: none;
        background: transparent;
        color: #c9a66c;
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 0.8px;
        cursor: pointer;
        transition: color 0.2s ease;
      }

      .iv-auth-forgot:hover {
        color: #f0d49e;
        text-decoration: underline;
        text-underline-offset: 4px;
      }

      .iv-auth-forgot:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .iv-auth-hint {
        margin: -12px 0 18px;
        color: #81778d;
        font-size: 10px;
      }

      .iv-auth-button {
        width: 100%;
        min-height: 49px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 13px;
        margin-top: 7px;
        border: 1px solid #d5b77e;
        background: linear-gradient(110deg, #d2b477, #a98248);
        color: #17111b;
        font-family: inherit;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 2px;
        cursor: pointer;
        box-shadow: 0 5px 25px rgba(169, 126, 67, 0.14);
        transition: all 0.25s ease;
      }

      .iv-auth-button span {
        font-size: 17px;
        transition: transform 0.25s ease;
      }

      .iv-auth-button:hover:not(:disabled) {
        background: linear-gradient(110deg, #ead09a, #c49a5d);
        box-shadow: 0 7px 30px rgba(193, 148, 81, 0.27);
        transform: translateY(-1px);
      }

      .iv-auth-button:hover:not(:disabled) span {
        transform: translateX(4px);
      }

      .iv-auth-button:disabled {
        opacity: 0.6;
        cursor: wait;
      }

      .iv-auth-message {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 12px;
        margin: 0 0 17px;
        border: 1px solid;
        font-size: 11px;
        line-height: 1.6;
      }

      .iv-auth-message p {
        margin: 0;
      }

      .iv-auth-error {
        border-color: rgba(224, 100, 100, 0.3);
        background: rgba(130, 35, 45, 0.13);
        color: #edaaaa;
      }

      .iv-auth-error > span {
        color: #f08a8a;
        font-weight: 800;
      }

      .iv-auth-success {
        border-color: rgba(112, 184, 137, 0.3);
        background: rgba(40, 105, 70, 0.13);
        color: #a8d7b6;
      }

      .iv-auth-success > span {
        color: #8acb9f;
        font-weight: 800;
      }

      .iv-auth-bottom {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 28px;
      }

      .iv-auth-bottom span {
        flex: 1;
        height: 1px;
        background: rgba(185, 157, 111, 0.17);
      }

      .iv-auth-bottom p {
        margin: 0;
        color: #82788c;
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 1px;
        text-align: center;
      }

      .iv-auth-switch {
        display: block;
        margin: 13px auto 0;
        padding: 4px 8px;
        border: none;
        background: transparent;
        color: #d1b078;
        font-family: inherit;
        font-size: 12px;
        cursor: pointer;
        transition: color 0.2s ease;
      }

      .iv-auth-switch:hover {
        color: #f2d8a6;
        text-decoration: underline;
        text-underline-offset: 4px;
      }

      .iv-auth-footer {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 13px;
        margin-top: 30px;
        color: #635a6b;
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 1.5px;
      }

      .iv-auth-footer span:nth-child(2) {
        color: #b99a66;
        font-size: 9px;
      }

      .iv-connected-card {
        text-align: center;
      }

      .iv-connected-card .iv-auth-description {
        margin-bottom: 25px;
      }

      .iv-auth-email {
        display: inline-block;
        margin-top: 7px;
        color: #d8b77c;
        overflow-wrap: anywhere;
      }

      .iv-auth-button-secondary {
        margin-top: 0;
      }

      .iv-auth-text-button {
        display: block;
        margin: 20px auto 0;
        padding: 5px;
        border: none;
        background: transparent;
        color: #b69a75;
        font-size: 11px;
        cursor: pointer;
      }

      .iv-auth-text-button:hover {
        color: #f0d49e;
      }

      @keyframes iv-auth-appear {
        from {
          opacity: 0;
          transform: translateY(12px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @media (max-width: 520px) {
        .iv-auth-page {
          min-height: calc(100vh - 60px);
          padding: 30px 14px;
        }

        .iv-auth-card {
          padding: 35px 22px 26px;
        }

        .iv-auth-brand {
          font-size: 11px;
          letter-spacing: 4px;
        }

        .iv-auth-tabs button {
          font-size: 8px;
          letter-spacing: 0.8px;
        }

        .iv-auth-card h1 {
          font-size: 31px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .iv-auth-card {
          animation: none;
        }

        .iv-auth-card *,
        .iv-auth-card *::before,
        .iv-auth-card *::after {
          transition-duration: 0.01ms !important;
        }
      }
    `}</style>
  );
}
