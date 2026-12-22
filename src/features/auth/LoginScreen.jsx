import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { useIsMobile } from "../../lib/browser.js";
import { humanError } from "../../lib/humanError.js";
import { BackButton } from "../../components/ui/BubbleButton.jsx";
import { inviteCodeFromUrl, inviteEmailFromUrl, validateInviteSignup } from "./inviteSignup.js";
import { TermsPrivacySheet } from "../legal/TermsPrivacy.jsx";

// Text box for the sign-in screens (Nov 2026 redesign, after the UP login):
// sentence-case label above a rounded pill field; the border turns ink
// while the field has focus (no green on this screen except Continue).
// Password fields get a show/hide eye.
function AuthField({ label, value, onChange, type = "text", placeholder = "", autoComplete, required = true, readOnly = false }) {
  const [focused, setFocused] = useState(false);
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <label style={{ display: "block" }}>
      <div style={{ fontFamily: BRAND.sans, fontSize: 15, fontWeight: 500, color: BRAND.text, marginBottom: 8 }}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", background: BRAND.card, border: `1.5px solid ${focused ? BRAND.text : "var(--line-strong)"}`, borderRadius: "var(--radius-control)", padding: "0 16px", height: 54, transition: "border-color .15s ease" }}>
        <input
          type={isPw && !show ? "password" : isPw ? "text" : type}
          value={value || ""}
          onChange={(e) => onChange?.(e.target.value)} readOnly={readOnly} aria-readonly={readOnly || undefined}
          placeholder={placeholder}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoComplete={autoComplete} required={required} aria-required={required} name={label.toLowerCase().replace(/[^a-z]+/g, "-")}
          autoCapitalize="none"
          style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", color: readOnly ? BRAND.muted : BRAND.text, fontFamily: BRAND.sans, fontWeight: 400, fontSize: 16, padding: 0 }}
        />
        {isPw && (
          <button type="button" onClick={(e) => { e.preventDefault(); setShow((v) => !v); }} aria-label={show ? "Hide password" : "Show password"}
            style={{ background: "none", border: "none", padding: 4, marginLeft: 8, cursor: "pointer", color: BRAND.dim, display: "grid", placeItems: "center" }}>
            <EyeIcon off={!show} />
          </button>
        )}
      </div>
    </label>
  );
}
function EyeIcon({ off }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

export function LoginScreen({ onReady, onBack }) {
  const isMobile = useIsMobile(520);
  const urlInvite = typeof window === "undefined" ? "" : inviteCodeFromUrl(window.location.href);
  const urlEmail = typeof window === "undefined" ? "" : inviteEmailFromUrl(window.location.href);
  const [mode, setMode] = useState(urlInvite ? "invite" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState(urlInvite);
  // Invite link carries the code, so the client only types a password:
  // no code field shown, nothing said about it. Manual entry (no code
  // in the link, or too short to be real) still shows the field.
  const codeFromLink = urlInvite.length >= 4;
  // Email the coach saved, shown pre-filled and read-only; the client
  // only chooses a password. Display only, the server login always
  // comes from the stored profile email.
  const [inviteEmail, setInviteEmail] = useState(urlEmail);
  const [resetCode, setResetCode] = useState("");
  const [msg, setMsg] = useState("");
  const [showTerms, setShowTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  async function login() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setMsg("Enter a valid email."); return; }
    if (!password) { setMsg("Enter your password."); return; }
    setLoading(true); setMsg("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMsg(humanError(error));
    else onReady?.();
    setLoading(false);
  }
  // Sign-up and coach-code reset go through the forge-auth function, which
  // confirms the login straight away - no email to wait for (Nov 2026).
  async function callAuth(body) {
    const { data, error } = await supabase.functions.invoke("forge-auth", { body });
    if (error) {
      let text = "";
      try { text = (await error.context?.json())?.error || ""; } catch { /* not JSON */ }
      throw new Error(text || "Couldn't reach Forge. Check your connection and try again.");
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }
  async function signInAfter(emailToUse) {
    const { error } = await supabase.auth.signInWithPassword({ email: emailToUse, password });
    if (error) throw error;
    onReady?.();
  }
  // Older invite links carry no email: ask the server which email the
  // coach saved for this invite. Fails silently on the currently
  // deployed forge-auth (no invite-info yet), password still works.
  useEffect(() => {
    if (!codeFromLink || inviteEmail) return;
    let live = true;
    callAuth({ action: "invite-info", code: urlInvite })
      .then((res) => { if (live && res?.email) setInviteEmail(res.email); })
      .catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function acceptInvite() {
    const check = validateInviteSignup({ code: inviteCode, password });
    if (check.error) { setMsg(check.error); return; }
    setLoading(true); setMsg("");
    try {
      // Coach already saved the client's email; it is the login.
      // Client sends code + password only (works with deployed forge-auth).
      const res = await callAuth({ action: "signup", code: check.code, password: check.password });
      if (!res.email) throw new Error("Account created. Log in with the email your coach has for you.");
      await signInAfter(res.email);
    } catch (e) { setMsg(humanError(e)); }
    setLoading(false);
  }
  async function resetWithCode() {
    if (!email.trim()) { setMsg("Enter your email."); return; }
    setLoading(true); setMsg("");
    try {
      const res = await callAuth({ action: "reset", email, code: resetCode, password });
      await signInAfter(res.email || email);
    } catch (e) { setMsg(humanError(e)); }
    setLoading(false);
  }
  async function forgotPassword() {
    if (!email.trim()) { setMsg("Enter your email first, then tap Email me a reset link."); return; }
    setLoading(true); setMsg("");
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` });
    setMsg(error ? humanError(error) : "Reset link sent - check your inbox and spam. No email? Ask your coach for a reset code.");
    setLoading(false);
  }
  const isInvite = mode === "invite";
  const isForgot = mode === "forgot";
  const isCode = mode === "code";
  const msgIsGood = msg.startsWith("Reset link sent");
  const linkBtn = { background: "transparent", border: "none", padding: 0, cursor: "pointer", fontFamily: BRAND.sans, color: BRAND.text, fontWeight: 600, fontSize: 15 };
  return (
    <div className="fx-screen" style={{ minHeight: "100dvh", background: BRAND.bg, color: BRAND.text, display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: 430, display: "flex", flexDirection: "column", padding: "calc(env(safe-area-inset-top) + 14px) 28px calc(env(safe-area-inset-bottom) + 32px)", boxSizing: "border-box", position: "relative" }}>
        {onBack ? (
          <BackButton onClick={onBack} style={{ alignSelf: "flex-start" }} />
        ) : <div style={{ height: 34 }} />}

        <div style={{ marginTop: isMobile ? 30 : 48, paddingBottom: 20, borderBottom: `1px solid ${BRAND.line}` }}>
          <div style={{ fontFamily: BRAND.sans, fontSize: 10, fontWeight: 800, letterSpacing: "0.13em", textTransform: "uppercase", color: BRAND.dim }}>Forge Performance</div>
          <h1 style={{ fontFamily: BRAND.display, fontSize: 34, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.1, color: BRAND.text, margin: "8px 0 0" }}>
            {isInvite ? "Create your account" : isForgot ? "Forgot your password?" : isCode ? "Set a new password" : "Results that matter"}
          </h1>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); (isInvite ? acceptInvite : isForgot ? forgotPassword : isCode ? resetWithCode : login)(); }} noValidate>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: isMobile ? 26 : 32 }}>
          {!isInvite && <AuthField label="Email" type="email" value={email} onChange={setEmail} placeholder="Enter your email" autoComplete="email" />}
          {isInvite && inviteEmail && <AuthField label="Email" type="email" value={inviteEmail} readOnly autoComplete="email" />}
          {isInvite && !codeFromLink && <AuthField label="Invite code" value={inviteCode} onChange={(v) => setInviteCode(v.toUpperCase())} placeholder="ABC123" autoComplete="off" />}
          {isCode && <AuthField label="Code from your coach" value={resetCode} onChange={(v) => setResetCode(v.toUpperCase())} placeholder="8 characters" autoComplete="one-time-code" />}
          {!isForgot && <AuthField label={isCode ? "New password" : "Password"} value={password} onChange={setPassword} type="password" placeholder={isInvite || isCode ? "At least 6 characters" : "Enter your password"} autoComplete={isInvite || isCode ? "new-password" : "current-password"} />}
        </div>

        {msg && (
          <div role="alert" style={{ fontFamily: BRAND.sans, marginTop: 16, background: msgIsGood ? BRAND.card : BRAND.redBg, border: `1px solid ${msgIsGood ? BRAND.lineStrong : BRAND.red}`, borderRadius: "var(--radius-control)", padding: "11px 14px", color: msgIsGood ? BRAND.text : BRAND.red, fontSize: 13.5, fontWeight: 600, lineHeight: 1.5 }}>{msg}</div>
        )}

        <button type="submit"
          disabled={loading}
          className="pressable"
          style={{
            width: "100%", height: 54, background: BRAND.btnBg, border: "none", borderRadius: "var(--radius-control)",
            fontFamily: BRAND.sans, fontWeight: 700, fontSize: 15, color: BRAND.btnInk,
            cursor: loading ? "not-allowed" : "pointer", marginTop: 34, opacity: loading ? 0.6 : 1,
          }}
        >
          {loading ? "…" : isInvite ? "Create account" : isForgot ? "Email me a reset link" : isCode ? "Save & log in" : "Continue"}
        </button>
        </form>
        {isInvite && (
          <div style={{ marginTop: 16, textAlign: "center", fontFamily: BRAND.sans, fontSize: 12.5, lineHeight: 1.6, color: BRAND.muted }}>
            By creating an account you confirm you are 18 or older and agree to the{" "}
            <button type="button" onClick={() => setShowTerms(true)} style={{ ...linkBtn, fontSize: 12.5, textDecoration: "underline" }}>Terms &amp; Privacy</button>.
          </div>
        )}

        <div style={{ marginTop: 28, textAlign: "center" }}>
          {isForgot ? (
            <button onClick={() => { setMode("code"); setMsg(""); }} style={{ ...linkBtn, color: BRAND.text }}>I have a code from my coach</button>
          ) : isInvite || isCode ? (
            <button onClick={() => { setMode("login"); setMsg(""); }} style={linkBtn}>{isInvite ? "Already have an account? Log in" : "Back to log in"}</button>
          ) : (
            <button onClick={() => { setMode("forgot"); setMsg(""); }} style={linkBtn}>Forgot Password?</button>
          )}
        </div>
        {isForgot && (
          <div style={{ marginTop: 14, textAlign: "center" }}>
            <button onClick={() => { setMode("login"); setMsg(""); }} style={{ ...linkBtn, fontSize: 14, color: BRAND.muted }}>Back to log in</button>
          </div>
        )}
        {mode === "login" && (
          <div style={{ marginTop: 14, textAlign: "center", fontFamily: BRAND.sans, fontSize: 14, color: BRAND.muted }}>
            New here? <button onClick={() => setMode("invite")} style={{ ...linkBtn, fontSize: 14, color: BRAND.text }}>Create your account</button>
          </div>
        )}
      </div>
      {showTerms && <TermsPrivacySheet onClose={() => setShowTerms(false)} />}
    </div>
  );
}
