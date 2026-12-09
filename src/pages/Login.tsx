
import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useSession } from "../lib/useSession";

type LoginProps = {
  embedded?: boolean;
  onBack?: () => void;
};

export default function Login({ embedded = false, onBack }: LoginProps) {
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
        redirectTo: "https://infinite-vault.vercel.app/reset-password",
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
        <div className="iv-login-atmosphere" />

        <section className="iv-session-container">
          <div className="iv-login-brand">
            <span className="iv-brand-symbol">✦</span>
            <span>INFINITE VAULT</span>
          </div>

          <div className="iv-login-ornament">
            <span />
            <i>✦</i>
            <span />
          </div>

          <div className="iv-session-icon">✓</div>

          <p className="iv-login-overline">SESSION ACTIVE</p>
          <h1 className="iv-session-title">Welcome back.</h1>

          <p className="iv-session-description">
            Tu es connecté avec
            <br />
            <strong>{session.user.email}</strong>
          </p>

          <button
            type="button"
            className="iv-login-main-button"
            onClick={() => navigate("/recherche")}
          >
            <span>CONTINUER</span>
            <span className="iv-button-arrow">↗</span>
          </button>

          <button
            type="button"
            className="iv-session-logout"
            onClick={onLogout}
          >
            SE DÉCONNECTER
          </button>
        </section>

        <LoginStyles />
      </div>
    );
  }

  return (
    <div className={`iv-login-page ${embedded ? "iv-login-embedded" : ""}`}>
      <div className="iv-login-atmosphere">
        <div className="iv-login-orb iv-login-orb-one" />
        <div className="iv-login-orb iv-login-orb-two" />
        <div className="iv-login-grid" />
      </div>

      <main className="iv-login-layout">
        {!embedded && (
          <section className="iv-login-showcase">
            <div className="iv-login-brand">
              <span className="iv-brand-symbol">✦</span>
              <span>INFINITE VAULT</span>
            </div>

            <div className="iv-showcase-center">
              <div className="iv-showcase-emblem">
                <span>IV</span>
                <i className="iv-showcase-star">✦</i>
              </div>

              <p className="iv-login-overline">YOUR GAMING UNIVERSE</p>

              <h1>
                Your games.
                <br />
                <span>Your universe.</span>
              </h1>

              <p className="iv-showcase-description">
                Retrouve ta collection, découvre de nouveaux jeux et
                construis ton univers gaming.
              </p>

              <div className="iv-login-ornament">
                <span />
                <i>✦</i>
                <span />
              </div>
            </div>

            <p className="iv-showcase-footer">
              YOUR COLLECTION <i>◆</i> YOUR WORLD
            </p>
          </section>
        )}

        <section className="iv-login-form-section">
          <div className="iv-login-container">
            {embedded && onBack && (
              <button
                type="button"
                className="iv-login-back-to-welcome"
                onClick={onBack}
              >
                <span>←</span>
                <span>BACK TO WELCOME</span>
              </button>
            )}

            <div className="iv-login-form-brand">
              <span className="iv-brand-symbol">✦</span>
              <span>INFINITE VAULT</span>
            </div>

            <div className="iv-login-heading">
              <p className="iv-login-overline">
                {mode === "login" ? "WELCOME BACK" : "YOUR JOURNEY STARTS HERE"}
              </p>

              <h2>
                {mode === "login" ? (
                  <>
                    Sign <span>in.</span>
                  </>
                ) : (
                  <>
                    Create <span>account.</span>
                  </>
                )}
              </h2>

              <p>
                {mode === "login"
                  ? "Retrouve ton univers. Il t'attend."
                  : "Rejoins Infinite Vault et crée ton espace gaming."}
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
                  <span className="iv-input-icon">✉</span>
                  <input
                    id="iv-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your email address"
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
                  <span className="iv-input-icon">◇</span>
                  <input
                    id="iv-login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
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
                <span>
                  {loading
                    ? "PLEASE WAIT..."
                    : mode === "login"
                      ? "ENTER THE VAULT"
                      : "CREATE MY ACCOUNT"}
                </span>

                {!loading && <span className="iv-button-arrow">↗</span>}
              </button>
            </form>

            <div className="iv-login-bottom">
              <span />
              <p>
                {mode === "login"
                  ? "NEW TO INFINITE VAULT?"
                  : "ALREADY PART OF THE VAULT?"}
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
                : "Sign in to your account"}
              <span> →</span>
            </button>

            <div className="iv-login-security">
              <span>✦</span>
              YOUR GAMING UNIVERSE, SECURED
            </div>
          </div>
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
        position: relative;
        isolation: isolate;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-height: calc(100vh - 70px);
        padding: 45px 25px;
        overflow: hidden;
        box-sizing: border-box;
        background: #0b0910;
        color: #eee8df;
        font-family: inherit;
      }

      .iv-login-page *,
      .iv-login-page *::before,
      .iv-login-page *::after {
        box-sizing: border-box;
      }

      .iv-login-atmosphere {
        position: absolute;
        inset: 0;
        z-index: -1;
        overflow: hidden;
        pointer-events: none;
      }

      .iv-login-orb {
        position: absolute;
        width: 440px;
        height: 440px;
        border-radius: 50%;
        filter: blur(115px);
      }

      .iv-login-orb-one {
        top: -230px;
        left: -150px;
        background: rgba(116, 73, 155, .19);
      }

      .iv-login-orb-two {
        right: -210px;
        bottom: -240px;
        background: rgba(177, 139, 82, .10);
      }

      .iv-login-grid {
        position: absolute;
        inset: 0;
        opacity: .09;
        background-image:
          linear-gradient(rgba(198,165,104,.14) 1px, transparent 1px),
          linear-gradient(90deg, rgba(198,165,104,.14) 1px, transparent 1px);
        background-size: 70px 70px;
        mask-image: radial-gradient(ellipse at center, black, transparent 78%);
      }

      .iv-login-layout {
        position: relative;
        display: grid;
        grid-template-columns: 1fr .94fr;
        width: 100%;
        max-width: 1030px;
        min-height: 625px;
        overflow: hidden;
        border: 1px solid rgba(198,165,104,.25);
        border-radius: 5px;
        background: rgba(15,12,20,.96);
        box-shadow:
          0 35px 100px rgba(0,0,0,.5),
          0 0 55px rgba(112,75,148,.08);
        animation: iv-login-appear .5s ease both;
      }

      .iv-login-showcase {
        position: relative;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-width: 0;
        padding: 40px 42px 28px;
        overflow: hidden;
        border-right: 1px solid rgba(198,165,104,.17);
        background:
          radial-gradient(ellipse at 50% 45%, rgba(119,78,151,.23), transparent 60%),
          linear-gradient(145deg, #1a1221, #100c16 75%);
      }

      .iv-login-showcase::before {
        content: "";
        position: absolute;
        width: 420px;
        height: 420px;
        right: -245px;
        bottom: -250px;
        border: 1px solid rgba(198,165,104,.18);
        border-radius: 50%;
        box-shadow:
          0 0 0 35px rgba(198,165,104,.025),
          0 0 0 75px rgba(198,165,104,.02);
      }

      .iv-login-showcase::after {
        content: "";
        position: absolute;
        inset: 13px;
        border: 1px solid rgba(198,165,104,.07);
        pointer-events: none;
      }

      .iv-login-brand {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        gap: 12px;
        color: #eee6d8;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 3px;
      }

      .iv-brand-symbol {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 33px;
        height: 33px;
        flex: 0 0 33px;
        border: 1px solid rgba(198,165,104,.55);
        border-radius: 50%;
        color: #e0c58e;
        font-size: 17px;
        background: rgba(198,165,104,.08);
        box-shadow: 0 0 22px rgba(198,165,104,.10);
      }

      .iv-showcase-center {
        position: relative;
        z-index: 1;
        max-width: 390px;
        margin: 35px auto;
        text-align: center;
      }

      .iv-showcase-emblem {
        position: relative;
        display: grid;
        place-items: center;
        width: 112px;
        height: 112px;
        margin: 0 auto 34px;
        border: 1px solid rgba(198,165,104,.48);
        border-radius: 50%;
        color: #e1c58f;
        font-family: Georgia, serif;
        font-size: 34px;
        letter-spacing: 3px;
        background: radial-gradient(circle, rgba(198,165,104,.13), rgba(20,14,26,.1) 70%);
        box-shadow:
          0 0 35px rgba(198,165,104,.09),
          inset 0 0 25px rgba(198,165,104,.07);
      }

      .iv-showcase-emblem::before {
        content: "";
        position: absolute;
        inset: 8px;
        border: 1px dashed rgba(198,165,104,.35);
        border-radius: 50%;
      }

      .iv-showcase-star {
        position: absolute;
        top: 4px;
        right: 3px;
        color: #f0d9a5;
        font-size: 18px;
        font-style: normal;
      }

      .iv-login-overline {
        margin: 0;
        color: #c6a568;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 3px;
      }

      .iv-showcase-center h1 {
        margin: 18px 0;
        color: #f2ecdf;
        font-family: Cinzel, Georgia, serif;
        font-size: clamp(32px, 4vw, 46px);
        font-weight: 400;
        line-height: 1.25;
        letter-spacing: 1px;
      }

      .iv-showcase-center h1 span {
        color: #d3b477;
      }

      .iv-showcase-description {
        max-width: 300px;
        margin: 0 auto;
        color: #a79baa;
        font-size: 12px;
        line-height: 1.9;
      }

      .iv-login-ornament {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        width: 145px;
        margin: 28px auto 0;
        color: #d3b477;
      }

      .iv-login-ornament span {
        height: 1px;
        flex: 1;
        background: linear-gradient(90deg, transparent, rgba(198,165,104,.75));
      }

      .iv-login-ornament span:last-child {
        transform: rotate(180deg);
      }

      .iv-login-ornament i {
        font-size: 11px;
        font-style: normal;
      }

      .iv-showcase-footer {
        position: relative;
        z-index: 1;
        margin: 0;
        color: #766b7c;
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 2px;
        text-align: center;
      }

      .iv-showcase-footer i {
        padding: 0 9px;
        color: #b18b52;
        font-size: 7px;
        font-style: normal;
      }

      .iv-login-form-section {
        display: flex;
        flex-direction: column;
        justify-content: center;
        min-width: 0;
        padding: 45px clamp(25px, 4vw, 52px);
        background:
          radial-gradient(ellipse at 100% 0%, rgba(116,75,151,.12), transparent 52%),
          #100d16;
      }

      .iv-login-container {
        width: 100%;
        max-width: 365px;
        margin: 0 auto;
      }

      .iv-login-form-brand {
        display: none;
      }

      .iv-login-heading {
        margin-bottom: 27px;
      }

      .iv-login-heading h2 {
        margin: 12px 0 9px;
        color: #f0e9df;
        font-family: Cinzel, Georgia, serif;
        font-size: 38px;
        font-weight: 400;
        line-height: 1.2;
        letter-spacing: .3px;
      }

      .iv-login-heading h2 span {
        color: #d3b477;
      }

      .iv-login-heading > p:last-child {
        margin: 0;
        color: #a69aaa;
        font-size: 12px;
        line-height: 1.7;
      }

      .iv-login-tabs {
        position: relative;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 4px;
        padding: 4px;
        margin-bottom: 27px;
        border: 1px solid rgba(198,165,104,.18);
        border-radius: 4px;
        background: rgba(5,4,8,.45);
      }

      .iv-login-tabs button {
        min-height: 42px;
        padding: 8px 5px;
        border: 1px solid transparent;
        border-radius: 3px;
        background: transparent;
        color: #887d91;
        font-family: inherit;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 1px;
        cursor: pointer;
        transition: all .22s ease;
      }

      .iv-login-tabs button:hover {
        color: #e1c58f;
      }

      .iv-login-tabs button.active {
        border-color: rgba(198,165,104,.35);
        background: linear-gradient(120deg, rgba(198,165,104,.15), rgba(91,61,113,.16));
        color: #e8d3a5;
        box-shadow: inset 0 0 18px rgba(198,165,104,.04);
      }

      .iv-login-form {
        display: flex;
        flex-direction: column;
        gap: 19px;
      }

      .iv-login-field label {
        display: block;
        margin-bottom: 9px;
        color: #c4b8c9;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 1.6px;
      }

      .iv-login-input {
        display: flex;
        align-items: center;
        gap: 12px;
        height: 49px;
        padding: 0 14px;
        border: 1px solid rgba(166,145,176,.22);
        border-radius: 4px;
        background: rgba(5,4,9,.48);
        transition: border-color .2s ease, box-shadow .2s ease, background .2s ease;
      }

      .iv-login-input:focus-within {
        border-color: rgba(198,165,104,.72);
        background: rgba(12,9,16,.85);
        box-shadow: 0 0 0 3px rgba(198,165,104,.07);
      }

      .iv-input-icon {
        flex: 0 0 auto;
        color: #c6a568;
        font-size: 15px;
      }

      .iv-login-input input {
        width: 100%;
        min-width: 0;
        height: 100%;
        padding: 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: #f0e9f2;
        font-family: inherit;
        font-size: 12px;
      }

      .iv-login-input input::placeholder {
        color: #6f6578;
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
        border: 0;
        background: transparent;
        color: #d0b17a;
        font-family: inherit;
        font-size: 10px;
        cursor: pointer;
        transition: color .2s ease;
      }

      .iv-login-password-label button:hover {
        color: #f1dba9;
      }

      .iv-login-password-label button:disabled {
        opacity: .5;
        cursor: not-allowed;
      }

      .iv-login-hint {
        margin: 8px 0 0;
        color: #897d90;
        font-size: 10px;
      }

      .iv-login-main-button {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 14px;
        width: 100%;
        min-height: 51px;
        margin-top: 4px;
        padding: 0 18px;
        overflow: hidden;
        border: 1px solid rgba(221,190,133,.78);
        border-radius: 3px;
        background: linear-gradient(110deg, #8b7049, #624b32);
        color: #fff0d0;
        font-family: inherit;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 2px;
        cursor: pointer;
        box-shadow: 0 7px 25px rgba(145,108,58,.12);
        transition: all .25s ease;
      }

      .iv-login-main-button::before {
        content: "";
        position: absolute;
        inset: 4px;
        border: 1px solid rgba(255,230,184,.13);
        pointer-events: none;
      }

      .iv-login-main-button:hover:not(:disabled) {
        border-color: #f0d9a5;
        background: linear-gradient(110deg, #a48758, #795d3b);
        color: #fff8e9;
        box-shadow: 0 8px 30px rgba(198,165,104,.22);
        transform: translateY(-2px);
      }

      .iv-login-main-button:disabled {
        opacity: .6;
        cursor: wait;
      }

      .iv-button-arrow {
        font-size: 17px;
        transition: transform .2s ease;
      }

      .iv-login-main-button:hover:not(:disabled) .iv-button-arrow {
        transform: translate(3px, -2px);
      }

      .iv-login-message {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 12px;
        border: 1px solid;
        border-radius: 4px;
        font-size: 11px;
        line-height: 1.6;
      }

      .iv-login-message p {
        margin: 0;
        overflow-wrap: anywhere;
      }

      .iv-login-error {
        border-color: rgba(222,103,120,.30);
        background: rgba(126,37,55,.13);
        color: #e8a4af;
      }

      .iv-login-success {
        border-color: rgba(105,185,143,.30);
        background: rgba(37,112,74,.13);
        color: #a5d6b9;
      }

      .iv-login-bottom {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 26px;
      }

      .iv-login-bottom span {
        flex: 1;
        height: 1px;
        background: rgba(198,165,104,.17);
      }

      .iv-login-bottom p {
        margin: 0;
        color: #817588;
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 1px;
        text-align: center;
      }

      .iv-login-switch {
        display: block;
        margin: 12px auto 0;
        padding: 5px;
        border: 0;
        background: transparent;
        color: #d2b47d;
        font-family: inherit;
        font-size: 12px;
        cursor: pointer;
        transition: color .2s ease;
      }

      .iv-login-switch:hover {
        color: #f0d9a5;
        text-decoration: underline;
        text-underline-offset: 4px;
      }

      .iv-login-switch span {
        display: inline-block;
        transition: transform .2s ease;
      }

      .iv-login-switch:hover span {
        transform: translateX(3px);
      }

      .iv-login-security {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        margin-top: 27px;
        color: #6f6578;
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 1.4px;
      }

      .iv-login-security span {
        color: #c6a568;
      }

      .iv-login-back-to-welcome {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        margin: 0 0 25px;
        padding: 7px 0;
        border: 0;
        background: transparent;
        color: #b7a3c4;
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

      .iv-login-back-to-welcome span:first-child {
        font-size: 17px;
      }

      /* Embedded mode: login inside the welcome overlay */

      .iv-login-page.iv-login-embedded {
        display: block;
        width: 100%;
        min-height: 0;
        padding: 0;
        overflow: visible;
        background: transparent;
        isolation: auto;
      }

      .iv-login-embedded .iv-login-atmosphere {
        display: none;
      }

      .iv-login-embedded .iv-login-layout {
        display: block;
        width: 100%;
        max-width: 490px;
        min-height: 0;
        margin: 0 auto;
        overflow: visible;
        border: 1px solid rgba(198,165,104,.30);
        border-radius: 5px;
        background: rgba(13,10,18,.90);
        box-shadow:
          0 20px 65px rgba(0,0,0,.32),
          0 0 35px rgba(116,75,151,.08);
      }

      .iv-login-embedded .iv-login-form-section {
        display: block;
        padding: 30px clamp(20px, 4vw, 40px);
        background:
          radial-gradient(ellipse at 50% 0%, rgba(116,75,151,.13), transparent 60%),
          rgba(16,13,22,.95);
      }

      .iv-login-embedded .iv-login-container {
        max-width: 390px;
      }

      .iv-login-embedded .iv-login-form-brand {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        margin-bottom: 25px;
        color: #eee6d8;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 2.5px;
      }

      .iv-login-embedded .iv-login-form-brand .iv-brand-symbol {
        width: 27px;
        height: 27px;
        flex-basis: 27px;
        font-size: 14px;
      }

      .iv-login-embedded .iv-login-heading {
        text-align: center;
        margin-bottom: 24px;
      }

      .iv-login-embedded .iv-login-heading h2 {
        font-size: 35px;
      }

      .iv-login-embedded .iv-login-heading > p:last-child {
        font-size: 11px;
      }

      .iv-login-embedded .iv-login-security {
        margin-top: 22px;
      }

      /* Active session */

      .iv-session-container {
        position: relative;
        width: 100%;
        max-width: 440px;
        padding: 42px;
        border: 1px solid rgba(198,165,104,.30);
        border-radius: 5px;
        background: rgba(16,13,22,.96);
        text-align: center;
        box-shadow: 0 25px 80px rgba(0,0,0,.4);
        animation: iv-login-appear .4s ease both;
      }

      .iv-session-container .iv-login-brand {
        justify-content: center;
      }

      .iv-session-container .iv-login-ornament {
        margin: 25px auto;
      }

      .iv-session-icon {
        display: grid;
        place-items: center;
        width: 47px;
        height: 47px;
        margin: 0 auto 17px;
        border: 1px solid rgba(111,190,145,.4);
        border-radius: 50%;
        color: #9bd6ae;
        font-size: 20px;
      }

      .iv-session-title {
        margin: 12px 0;
        color: #f0e9df;
        font-family: Cinzel, Georgia, serif;
        font-size: 31px;
        font-weight: 400;
      }

      .iv-session-description {
        margin: 0 0 25px;
        color: #a69aaa;
        font-size: 12px;
        line-height: 1.8;
      }

      .iv-session-description strong {
        color: #d7bd89;
        overflow-wrap: anywhere;
      }

      .iv-session-logout {
        display: block;
        margin: 18px auto 0;
        padding: 7px;
        border: 0;
        background: transparent;
        color: #9b8da2;
        font-size: 10px;
        letter-spacing: 1px;
        cursor: pointer;
      }

      .iv-session-logout:hover {
        color: #e5c994;
      }

      .iv-login-embedded .iv-session-container {
        max-width: 420px;
        margin: 0 auto;
      }

      @keyframes iv-login-appear {
        from {
          opacity: 0;
          transform: translateY(12px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @media (max-width: 760px) {
        .iv-login-page:not(.iv-login-embedded) {
          min-height: calc(100vh - 60px);
          padding: 22px 14px;
        }

        .iv-login-page:not(.iv-login-embedded) .iv-login-layout {
          display: block;
          max-width: 490px;
          min-height: 0;
        }

        .iv-login-page:not(.iv-login-embedded) .iv-login-showcase {
          display: none;
        }

        .iv-login-page:not(.iv-login-embedded) .iv-login-form-section {
          padding: 35px 25px;
        }

        .iv-login-page:not(.iv-login-embedded) .iv-login-form-brand {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-bottom: 30px;
          color: #eee6d8;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .iv-login-embedded .iv-login-form-section {
          padding: 25px 20px;
        }
      }

      @media (max-width: 420px) {
        .iv-login-page:not(.iv-login-embedded) .iv-login-form-section {
          padding: 30px 19px;
        }

        .iv-login-heading h2 {
          font-size: 32px;
        }

        .iv-login-tabs button {
          font-size: 8px;
          letter-spacing: .5px;
        }

        .iv-login-embedded .iv-login-form-section {
          padding: 22px 15px;
        }

        .iv-login-embedded .iv-login-heading h2 {
          font-size: 30px;
        }

        .iv-session-container {
          padding: 30px 20px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .iv-login-layout,
        .iv-session-container {
          animation: none;
        }

        .iv-login-page *,
        .iv-login-page *::before,
        .iv-login-page *::after {
          transition-duration: .01ms !important;
        }
      }
    `}</style>
  );
}
