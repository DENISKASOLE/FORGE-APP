// Invite sign-up (Denis, 2026-12-22): the coach enters the client's
// email when creating the client. That email is the login. The client
// only enters the invitation code and chooses a password, never an
// email. The code arrives prefilled when they open the invite link.
export function inviteCodeFromUrl(href) {
  try {
    return (new URL(href).searchParams.get("invite") || "").trim().toUpperCase();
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

export function inviteLink(origin, code) {
  return `${String(origin || "").replace(/\/$/, "")}/?invite=${encodeURIComponent(String(code || "").trim().toUpperCase())}`;
}

export function inviteMessage({ name, origin, code }) {
  const first = String(name || "").trim().split(" ")[0] || "there";
  return `Hi ${first}! Here's your Forge invite: ${inviteLink(origin, code)}\nOpen it, check the invitation code is filled in, choose a password and you're in.`;
}

// No transactional email provider is configured yet (no Resend/SMTP in
// the repo, Supabase built-in mail is rate-limited and not from Forge).
// The Invite tab keeps "Send email from Forge" disabled and honest
// until the provider, DNS and forge-invite-email function are live.
// See docs/invite-email-setup.md.
export const FORGE_EMAIL_INVITE_READY = false;
