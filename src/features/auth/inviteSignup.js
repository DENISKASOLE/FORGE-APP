// Invite sign-up: Denis sends a link carrying the invite code, the client
// enters their email (first, it becomes their login), the code arrives
// prefilled from the link, they choose a password and they are in.
export function inviteCodeFromUrl(href) {
  try {
    return (new URL(href).searchParams.get("invite") || "").trim().toUpperCase();
  } catch {
    return "";
  }
}

export function validateInviteSignup({ email, code, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { error: "Enter your email, it becomes your login." };
  if (cleanCode.length < 4) return { error: "Enter the invite code from your coach." };
  if (String(password || "").length < 6) return { error: "Choose a password with at least 6 characters." };
  return { email: cleanEmail, code: cleanCode, password };
}
