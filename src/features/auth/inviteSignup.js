// Invite sign-up (Denis, 2026-12-22): the coach enters the client's
// email when creating the client. That email is the login. On the
// invite link the client sees that email pre-filled (read-only) and
// only chooses a password. The code rides in the link silently and
// is never shown; the code field only appears for manual entry.
// The email in the link is display only: forge-auth always creates
// the login from the email stored on the client profile, so editing
// the link cannot change which email becomes the login.
export function inviteCodeFromUrl(href) {
  try {
    return (new URL(href).searchParams.get("invite") || "").trim().toUpperCase();
  } catch {
    return "";
  }
}

export function inviteEmailFromUrl(href) {
  try {
    const email = cleanClientEmail(new URL(href).searchParams.get("email"));
    return isValidClientEmail(email) ? email : "";
  } catch {
    return "";
  }
}

export function cleanClientEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function isValidClientEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanClientEmail(email));
}

export function validateInviteSignup({ code, password }) {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (cleanCode.length < 4) return { error: "Enter the invite code from your coach." };
  if (String(password || "").length < 6) return { error: "Choose a password with at least 6 characters." };
  return { code: cleanCode, password };
}

export function inviteLink(origin, code, email) {
  const base = `${String(origin || "").replace(/\/$/, "")}/?invite=${encodeURIComponent(String(code || "").trim().toUpperCase())}`;
  const clean = cleanClientEmail(email);
  return isValidClientEmail(clean) ? `${base}&email=${encodeURIComponent(clean)}` : base;
}

export function inviteMessage({ name, origin, code, email }) {
  const first = String(name || "").trim().split(" ")[0] || "there";
  return `Hi ${first}! Here's your Forge invite: ${inviteLink(origin, code, email)}\nOpen it and set your password.`;
}

// No transactional email provider is configured yet (no Resend/SMTP in
// the repo, Supabase built-in mail is rate-limited and not from Forge).
// The Invite tab keeps "Send email from Forge" disabled and honest
// until the provider, DNS and forge-invite-email function are live.
// See docs/invite-email-setup.md.
export const FORGE_EMAIL_INVITE_READY = false;
