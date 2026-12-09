
import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/useSession";

type LoginProps = {
  embedded?: boolean;
  onBack?: () => void;
};

export default function Login({
  embedded = false,
  onBack,
}: LoginProps) {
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
        email: email.trim(),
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
      email: email.trim(),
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
      setPassword("");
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

  function changeMode(nextMode: "login" | "signup") {
    setMode(nextMode);
    setError(null);
    setInfo(null);
    setPassword("");
  }

  function switchMode() {
    changeMode(mode === "login" ? "signup" : "login");
  }

  if (session) {
    return (
      <div className={`iv-login-page ${embedded ? "iv-login-embedded" : ""}`}>
        <div className="iv-login-glow" />

        <section className="iv-login-container iv-session-container">
          <div className="iv-login-brand">
            <span className="iv-brand-symbol">✦</span>
            <span>INFINITE VAULT</span>
          </div>

          <div className="iv-login-line" />

          <div className="iv-session-icon">✓</div>
          <p className="iv-login-overline">SESSION ACTIVE</p>
          <h1>Welcome back.</h1>

          <p className="iv-login-description">
            Tu es connecté avec
            <br />
            <strong>{session.user.email}</strong>
          </p>

          <button
            type="button"
            className="iv-login-main-button"
            onClick={() => navigate("/recherche")}
          >
            CONTINUER
            <span>→</span>
          </button>

          <button
            type="button"
            className="iv-login-back-button"
            onClick={onLogout}
          >
            Se déconnecter
          </button>
        </section>

        <LoginStyles />
      </div>
    );
  }

  return (
    <div
      className={`iv-login-page ${embedded ? "iv-login-embedded" : ""}`}
    >
      <div className="iv-login-background">
        <div className="iv-login-glow iv-login-glow-left" />
        <div className="iv-login-glow iv-login-glow-right" />
        <div className="iv-login-grid" />
      </div>

      <main
        className={`iv-login-layout ${
          embedded ? "iv-login-layout-embedded" : ""
        }`}
      >
        <section className="iv-login-intro">
          <div className="iv-login-brand">
            <span className="iv-brand-symbol">✦</span>
            <span>INFINITE VAULT</span>
          </div>

          <div className="iv-login-intro-content">
            <p className="iv-login-overline">YOUR GAMING UNIVERSE</p>

            <h1>
              Your games.
              <br />
              <span>Your universe.</span>
            </h1>

            <p className="iv-login-intro-description">
              Retrouve ta collection, découvre de nouveaux jeux et
              construis ton univers gaming.
            </p>

            <div className="iv-login-intro-decoration">
              <span />
              <span>✦</span>
              <span />
            </div>
          </div>

          <p className="iv-login-copyright">
            INFINITE VAULT <span>•</span> YOUR COLLECTION, YOUR WORLD
          </p>
        </section>

        <section className="iv-login-form-section">
          <div className="iv-login-container">
            {embedded && onBack && (
              <button
                type="button"
                className="iv-login-back-to-welcome"
                onClick={onBack}
              >
                <span>←</span> BACK TO WELCOME
              </button>
            )}

            <div className="iv-login-mobile-brand">
              <span className="iv-brand-symbol">✦</span>
              INFINITE VAULT
            </div>

            <div className="iv-login-heading">
              <p className="iv-login-overline">
                {mode === "login" ? "WELCOME BACK" : "JOIN THE COMMUNITY"}
              </p>

              <h2>
                {mode === "login" ? "Sign in" : "Create account"}
              </h2>

              <p>
                {mode === "login"
                  ? "Connecte-toi pour retrouver ton univers."
                  : "Crée ton compte et rejoins Infinite Vault."}
              </p>
            </div>

            <div className="iv-login-tabs">
              <button
                type="button"
                className={mode === "login" ? "active" : ""}
                onClick={() => changeMode("login")}
              >
                SIGN IN
              </button>

              <button
                type="button"
                className={mode === "signup" ? "active" : ""}
                onClick={() => changeMode("signup")}
              >
                CREATE ACCOUNT
              </button>
            </div>

            <form onSubmit={onSubmit} className="iv-login-form">
              <div className="iv-login-field">
                <label htmlFor="iv-login-email">EMAIL ADDRESS</label>

                <div className="iv-login-input">
                  <span>✉</span>
                  <input
                    id="iv-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div className="iv-login-field">
                <div className="iv-login-password-label">
                  <label htmlFor="iv-login-password">PASSWORD</label>

                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={onForgotPassword}
                      disabled={loading}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>

                <div className="iv-login-input">
                  <span>◇</span>
                  <input
                    id="iv-login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete={
                      mode === "login"
                        ? "current-password"
                        : "new-password"
                    }
                    required
                  />
                </div>

                {mode === "signup" && (
                  <p className="iv-login-hint">
                    Minimum 6 characters.
                  </p>
                )}
              </div>

              {error && (
                <div className="iv-login-message iv-login-error">
                  <span>!</span>
                  <p>{error}</p>
                </div>
              )}

              {info && (
                <div className="iv-login-message iv-login-success">
                  <span>✓</span>
                  <p>{info}</p>
                </div>
              )}

              <button
                type="submit"
                className="iv-login-main-button"
                disabled={loading}
              >
                {loading
                  ? "PLEASE WAIT..."
                  : mode === "login"
                    ? "SIGN IN"
                    : "CREATE ACCOUNT"}

                {!loading && <span>→</span>}
              </button>
            </form>

            <div className="iv-login-bottom">
              <span />
              <p>
                {mode === "login"
                  ? "NEW TO INFINITE VAULT?"
                  : "ALREADY HAVE AN ACCOUNT?"}
              </p>
              <span />
            </div>

            <button
              type="button"
              className="iv-login-switch"
              onClick={switchMode}
            >
              {mode === "login"
                ? "Create your account"
                : "Sign in instead"}
            </button>
          </div>

          <p className="iv-login-mobile-copyright">
            INFINITE VAULT • YOUR GAMING UNIVERSE
          </p>
        </section>
      </main>

      <LoginStyles />
    </div>
  );
}

function LoginStyles() {
  return (
    <style>{`
      .iv-login-page {
        min-height: calc(100vh - 70px);
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        padding: 45px 28px;
        background: #0b0911;
        color: #f5f2fa;
        font-family: inherit;
        isolation: isolate;
      }

      .iv-login-background {
        position: absolute;
        inset: 0;
        overflow: hidden;
        z-index: -1;
        pointer-events: none;
      }

      .iv-login-glow {
        position: absolute;
        width: 520px;
        height: 520px;
        border-radius: 50%;
        filter: blur(130px);
        pointer-events: none;
      }

      .iv-login-glow-left {
        top: -220px;
        left: -150px;
        background: rgba(110, 53, 178, 0.20);
      }

      .iv-login-glow-right {
        right: -200px;
        bottom: -270px;
        background: rgba(86, 45, 145, 0.17);
      }

      .iv-login-grid {
        position: absolute;
        inset: 0;
        opacity: 0.10;
        background-image:
          linear-gradient(rgba(155, 117, 207, 0.12) 1px, transparent 1px),
          linear-gradient(90deg, rgba(155, 117, 207, 0.12) 1px, transparent 1px);
        background-size: 65px 65px;
        mask-image: radial-gradient(ellipse at center, black, transparent 80%);
      }

      .iv-login-layout {
        width: 100%;
        max-width: 1050px;
        min-height: 610px;
        display: grid;
        grid-template-columns: 1fr 0.92fr;
        overflow: hidden;
        border: 1px solid rgba(151, 115, 193, 0.20);
        border-radius: 13px;
        background: rgba(16, 13, 23, 0.90);
        box-shadow:
          0 30px 100px rgba(0, 0, 0, 0.48),
          0 0 70px rgba(112, 62, 165, 0.08);
        animation: iv-login-appear 0.45s ease both;
      }

      .iv-login-intro {
        position: relative;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 42px 45px 30px;
        overflow: hidden;
        border-right: 1px solid rgba(151, 115, 193, 0.16);
        background:
          radial-gradient(ellipse at 30% 45%, rgba(107, 58, 158, 0.22), transparent 60%),
          linear-gradient(145deg, #171020, #100c19 75%);
      }

      .iv-login-intro::before {
        content: "";
        position: absolute;
        width: 360px;
        height: 360px;
        right: -180px;
        bottom: -180px;
        border: 1px solid rgba(164, 125, 204, 0.13);
        border-radius: 50%;
        box-shadow:
          0 0 0 35px rgba(164, 125, 204, 0.025),
          0 0 0 70px rgba(164, 125, 204, 0.025);
      }

      .iv-login-brand {
        display: flex;
        align-items: center;
        gap: 12px;
        color: #f0eafa;
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 3px;
      }

      .iv-brand-symbol {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        border: 1px solid rgba(174, 129, 222, 0.55);
        border-radius: 9px;
        color: #c19aee;
        font-size: 17px;
        background: rgba(112, 67, 159, 0.15);
        box-shadow: 0 0 20px rgba(130, 76, 184, 0.13);
      }

      .iv-login-intro-content {
        position: relative;
        z-index: 1;
        max-width: 390px;
        margin: 30px 0;
      }

      .iv-login-overline {
        margin: 0;
        color: #a986d1;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 2.5px;
      }

      .iv-login-intro h1 {
        margin: 19px 0;
        color: #f5f0fc;
        font-size: clamp(36px, 5vw, 52px);
        line-height: 1.14;
        font-weight: 800;
        letter-spacing: -1.8px;
      }

      .iv-login-intro h1 span {
        color: #ae82df;
      }

      .iv-login-intro-description {
        max-width: 315px;
        color: #a69bad;
        font-size: 13px;
        line-height: 1.9;
      }

      .iv-login-intro-decoration {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 150px;
        margin-top: 40px;
        color: #a77bd5;
        font-size: 10px;
      }

      .iv-login-intro-decoration span:not(:nth-child(2)) {
        flex: 1;
        height: 1px;
        background: linear-gradient(90deg, transparent, rgba(167, 123, 213, 0.65));
      }

      .iv-login-intro-decoration span:last-child {
        transform: rotate(180deg);
      }

      .iv-login-copyright,
      .iv-login-mobile-copyright {
        position: relative;
        z-index: 1;
        margin: 0;
        color: #655b70;
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 1.5px;
      }

      .iv-login-copyright span {
        padding: 0 7px;
        color: #a27bc8;
      }

      .iv-login-form-section {
        display: flex;
        flex-direction: column;
        justify-content: center;
        padding: 48px clamp(25px, 4vw, 55px);
        background:
          radial-gradient(ellipse at 100% 0%, rgba(95, 55, 134, 0.10), transparent 55%),
          #100d17;
      }

      .iv-login-container {
        width: 100%;
        max-width: 365px;
        margin: 0 auto;
      }

      .iv-login-heading {
        margin-bottom: 30px;
      }

      .iv-login-heading h2 {
        margin: 10px 0 8px;
        color: #f4effa;
        font-size: 32px;
        font-weight: 800;
        letter-spacing: -1px;
      }

      .iv-login-heading > p:last-child {
        margin: 0;
        color: #958b9f;
        font-size: 12px;
        line-height: 1.7;
      }

      .iv-login-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 5px;
        padding: 4px;
        margin-bottom: 28px;
        border: 1px solid rgba(153, 117, 187, 0.16);
        border-radius: 8px;
        background: rgba(5, 4, 9, 0.4);
      }

      .iv-login-tabs button {
        min-height: 39px;
        border: 1px solid transparent;
        border-radius: 5px;
        background: transparent;
        color: #81768d;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 1px;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .iv-login-tabs button:hover {
        color: #d3b6f1;
      }

      .iv-login-tabs button.active {
        border-color: rgba(164, 119, 208, 0.28);
        background: linear-gradient(110deg, rgba(113, 70, 155, 0.30), rgba(75, 45, 108, 0.25));
        color: #d4b3f5;
        box-shadow: inset 0 0 15px rgba(127, 79, 172, 0.08);
      }

      .iv-login-form {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }

      .iv-login-field label {
        display: block;
        margin-bottom: 9px;
        color: #b6a9c2;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 1.5px;
      }

      .iv-login-input {
        height: 48px;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 0 14px;
        border: 1px solid rgba(157, 132, 178, 0.20);
        border-radius: 7px;
        background: rgba(6, 5, 10, 0.48);
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }

      .iv-login-input:focus-within {
        border-color: rgba(171, 126, 217, 0.75);
        box-shadow: 0 0 0 3px rgba(133, 83, 184, 0.10);
      }

      .iv-login-input > span {
        color: #a780cb;
        font-size: 15px;
      }

      .iv-login-input input {
        width: 100%;
        height: 100%;
        min-width: 0;
        border: none;
        outline: none;
        background: transparent;
        color: #f0e9f8;
        font-family: inherit;
        font-size: 12px;
      }

      .iv-login-input input::placeholder {
        color: #62596c;
      }

      .iv-login-password-label {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .iv-login-password-label button {
        margin: 0 0 9px;
        padding: 0;
        border: none;
        background: transparent;
        color: #b58bdf;
        font-size: 10px;
        cursor: pointer;
      }

      .iv-login-password-label button:hover {
        color: #dec2fc;
      }

      .iv-login-password-label button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .iv-login-hint {
        margin: 8px 0 0;
        color: #81768d;
        font-size: 10px;
      }

      .iv-login-main-button {
        width: 100%;
        min-height: 49px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 13px;
        margin-top: 3px;
        border: 1px solid #a87ad4;
        border-radius: 7px;
        background: linear-gradient(110deg, #8657b5, #684092);
        color: #fff;
        font-family: inherit;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 2px;
        cursor: pointer;
        box-shadow: 0 6px 25px rgba(110, 66, 155, 0.18);
        transition: all 0.22s ease;
      }

      .iv-login-main-button span {
        font-size: 17px;
        transition: transform 0.22s ease;
      }

      .iv-login-main-button:hover:not(:disabled) {
        background: linear-gradient(110deg, #a16dce, #7950a6);
        box-shadow: 0 7px 30px rgba(132, 81, 183, 0.32);
        transform: translateY(-1px);
      }

      .iv-login-main-button:hover:not(:disabled) span {
        transform: translateX(4px);
      }

      .iv-login-main-button:disabled {
        opacity: 0.6;
        cursor: wait;
      }

      .iv-login-message {
        display: flex;
        gap: 10px;
        padding: 12px;
        border: 1px solid;
        border-radius: 6px;
        font-size: 11px;
        line-height: 1.6;
      }

      .iv-login-message p {
        margin: 0;
      }

      .iv-login-error {
        border-color: rgba(222, 103, 120, 0.28);
        background: rgba(126, 37, 55, 0.13);
        color: #e8a4af;
      }

      .iv-login-success {
        border-color: rgba(105, 185, 143, 0.28);
        background: rgba(37, 112, 74, 0.13);
        color: #a5d6b9;
      }

      .iv-login-bottom {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 28px;
      }

      .iv-login-bottom span {
        flex: 1;
        height: 1px;
        background: rgba(155, 123, 181, 0.16);
      }

      .iv-login-bottom p {
        margin: 0;
        color: #766b82;
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 1px;
        text-align: center;
      }

      .iv-login-switch {
        display: block;
        margin: 13px auto 0;
        padding: 5px;
        border: none;
        background: transparent;
        color: #bc96e0;
        font-family: inherit;
        font-size: 12px;
        cursor: pointer;
      }

      .iv-login-switch:hover {
        color: #e1c4ff;
        text-decoration: underline;
        text-underline-offset: 4px;
      }

      .iv-login-mobile-brand,
      .iv-login-mobile-copyright {
        display: none;
      }

      .iv-session-container {
        max-width: 440px;
        padding: 45px;
        border: 1px solid rgba(151, 115, 193, 0.23);
        border-radius: 12px;
        background: #100d17;
        text-align: center;
        box-shadow: 0 25px 80px rgba(0, 0, 0, 0.4);
      }

      .iv-session-container .iv-login-brand {
        justify-content: center;
      }

      .iv-login-line {
        height: 1px;
        margin: 27px 0;
        background: rgba(155, 123, 181, 0.18);
      }

      .iv-session-icon {
        width: 45px;
        height: 45px;
        display: grid;
        place-items: center;
        margin: 0 auto 17px;
        border: 1px solid rgba(111, 190, 145, 0.35);
        border-radius: 50%;
        color: #8fd4aa;
      }

      .iv-session-container h1 {
        margin: 12px 0;
        color: #f4effa;
        font-size: 31px;
      }

      .iv-session-container .iv-login-description {
        margin: 0 0 25px;
        color: #968ca0;
        font-size: 12px;
        line-height: 1.8;
      }

      .iv-session-container .iv-login-description strong {
        color: #c6a4e7;
        overflow-wrap: anywhere;
      }

      .iv-session-container .iv-login-back-button {
        display: block;
        margin: 18px auto 0;
        border: none;
        background: transparent;
        color: #9685a9;
        cursor: pointer;
        font-size: 11px;
      }

      .iv-session-container .iv-login-back-button:hover {
        color: #d1b3ef;
      }

      .iv-login-back-to-welcome {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        margin: 0 0 25px;
        padding: 7px 0;
        border: 0;
        background: transparent;
        color: #b9a2d0;
        font-family: inherit;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 1.5px;
        cursor: pointer;
        transition: color .2s ease;
      }

      .iv-login-back-to-welcome:hover {
        color: #e5c994;
      }

      .iv-login-back-to-welcome span {
        font-size: 17px;
      }

      /* Embedded login inside the full-screen profile panel */

      .iv-login-page.iv-login-embedded {
        width: 100%;
        min-height: 0;
        padding: 0;
        overflow: visible;
        background: transparent;
        isolation: auto;
      }

      .iv-login-embedded .iv-login-background {
        display: none;
      }

      .iv-login-layout-embedded {
        display: block;
        width: 100%;
        max-width: 490px;
        min-height: 0;
        margin: 0 auto;
        overflow: visible;
        border: 1px solid rgba(198,165,104,.25);
        border-radius: 8px;
        background: rgba(13,10,18,.78);
        box-shadow: 0 20px 65px rgba(0,0,0,.32);
      }

      .iv-login-layout-embedded .iv-login-intro {
        display: none;
      }

      .iv-login-layout-embedded .iv-login-form-section {
        padding: 30px clamp(20px, 4vw, 42px);
        background:
          radial-gradient(ellipse at 100% 0%, rgba(95,55,134,.12), transparent 55%),
          rgba(16,13,23,.82);
      }

      .iv-login-embedded .iv-login-container {
        max-width: 390px;
      }

      .iv-login-embedded .iv-login-overline {
        color: #c6a568;
      }

      .iv-login-embedded .iv-login-heading h2 {
        color: #eee6d8;
        font-family: Cinzel, Georgia, serif;
        font-size: 30px;
        font-weight: 500;
        letter-spacing: 1px;
      }

      .iv-login-embedded .iv-login-tabs button.active {
        border-color: rgba(198,165,104,.4);
        background: linear-gradient(110deg, rgba(198,165,104,.17), rgba(75,45,108,.25));
        color: #e8d3a5;
      }

      .iv-login-embedded .iv-login-input:focus-within {
        border-color: rgba(198,165,104,.7);
        box-shadow: 0 0 0 3px rgba(198,165,104,.08);
      }

      .iv-login-embedded .iv-login-input > span {
        color: #c6a568;
      }

      .iv-login-embedded .iv-login-main-button {
        border-color: rgba(213,180,119,.75);
        background: linear-gradient(110deg, #876b43, #5f4930);
        color: #fff1d2;
        box-shadow: 0 6px 25px rgba(198,165,104,.10);
      }

      .iv-login-embedded .iv-login-main-button:hover:not(:disabled) {
        background: linear-gradient(110deg, #a08050, #765a39);
        box-shadow: 0 7px 30px rgba(198,165,104,.20);
      }

      .iv-login-embedded .iv-login-switch {
        color: #d0b17a;
      }

      .iv-login-embedded .iv-login-switch:hover {
        color: #f0d9a5;
      }

      .iv-login-embedded .iv-login-password-label button {
        color: #d0b17a;
      }

      .iv-login-embedded .iv-login-mobile-brand,
      .iv-login-embedded .iv-login-mobile-copyright {
        display: none;
      }

      .iv-login-embedded .iv-session-container {
        max-width: 420px;
        margin: 0 auto;
      }

      @keyframes iv-login-appear {
        from {
          opacity: 0;
          transform: translateY(10px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @media (max-width: 760px) {
        .iv-login-page:not(.iv-login-embedded) {
          min-height: calc(100vh - 60px);
          padding: 25px 15px;
        }

        .iv-login-page:not(.iv-login-embedded) .iv-login-layout {
          max-width: 480px;
          min-height: auto;
          grid-template-columns: 1fr;
        }

        .iv-login-page:not(.iv-login-embedded) .iv-login-intro {
          display: none;
        }

        .iv-login-page:not(.iv-login-embedded) .iv-login-form-section {
          padding: 38px 28px 30px;
        }

        .iv-login-page:not(.iv-login-embedded) .iv-login-mobile-brand {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-bottom: 35px;
          color: #f0eafa;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .iv-login-page:not(.iv-login-embedded) .iv-login-mobile-copyright {
          display: block;
          margin-top: 30px;
          text-align: center;
        }

        .iv-login-layout-embedded {
          max-width: 490px;
          grid-template-columns: 1fr;
        }

        .iv-login-layout-embedded .iv-login-intro {
          display: none;
        }

        .iv-login-layout-embedded .iv-login-form-section {
          padding: 25px 20px;
        }
      }

      @media (max-width: 420px) {
        .iv-login-page:not(.iv-login-embedded) .iv-login-form-section {
          padding: 32px 20px 25px;
        }

        .iv-login-heading h2 {
          font-size: 29px;
        }

        .iv-login-tabs button {
          font-size: 8px;
          letter-spacing: .5px;
        }

        .iv-login-layout-embedded .iv-login-form-section {
          padding: 22px 15px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .iv-login-layout {
          animation: none;
        }

        .iv-login-layout *,
        .iv-login-layout *::before,
        .iv-login-layout *::after {
          transition-duration: .01ms !important;
        }
      }
    `}</style>
  );
}
