export function humanError(error, fallback = "Something went wrong. Check your connection and try again.") {
  const raw = String(error?.message || error || "");
  const s = raw.toLowerCase();
  if (!raw) return fallback;
  if (s.includes("invalid login credentials")) return "Email or password is not right. Check both and try again.";
  if (s.includes("email not confirmed")) return "Confirm your email first, then sign in.";
  if (s.includes("user already registered") || s.includes("already been registered")) return "That email already has an account. Sign in instead.";
  if (s.includes("password should be") || s.includes("weak password")) return "Choose a stronger password, at least 8 characters.";
  if (s.includes("rate limit") || s.includes("too many requests")) return "Too many tries. Wait a minute, then try again.";
  if (s.includes("failed to fetch") || s.includes("network") || s.includes("load failed") || s.includes("abort")) return "No connection right now. Your work stays on this device and will retry.";
  if (s.includes("duplicate key") || s.includes("unique constraint")) return "That already exists. Check it and try again.";
  if (s.includes("row-level security") || s.includes("permission denied") || s.includes("not authorized") || s.includes("jwt")) return "You do not have access to do that. Sign in again or ask Coach Denis.";
  if (/pgrst|postgres|relation .* does not exist|column .* does not exist|schema cache|supabase|syntax error/.test(s)) return fallback;
  // Short plain sentences from our own code pass through; long technical ones do not.
  if (raw.length <= 140 && !/[{}<>]|https?:\/\//.test(raw)) return raw;
  return fallback;
}
