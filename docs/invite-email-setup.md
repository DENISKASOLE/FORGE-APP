# Invite email from Forge, setup needed

Status 2026-12-22: NOT set up. No Resend, SMTP, SendGrid, Mailgun or
Postmark config exists in this repo. Supabase built-in mail exists only
for auth emails, is rate-limited, often lands in spam, and does not
come from Forge, so it is not used for invites. The app Invite tab
shows "Send email from Forge" disabled until every step below is done
and a test invite arrives. WhatsApp and copy-link work now.

Prepared code: `supabase/functions/forge-invite-email/index.ts`
(coach-only, reads stored email and code server-side, marks
invite_status sent only after the provider accepts).

## Denis steps, in order

1. Create a Resend account (resend.com). Free tier is enough for
   client invites. Never paste the API key in chat.
2. In Resend, add domain `send.forgeperformance.online` (subdomain,
   keeps the main domain clean). Resend shows exact DNS records:
   DKIM TXT/CNAME and SPF TXT/MX values. Copy those exact values,
   they are unique to the account, do not guess them.
3. Add those records where forgeperformance.online DNS is managed
   (the registrar or Cloudflare, wherever the app.forgeperformance.online
   record lives). Wait for Resend to show the domain Verified.
4. Add a DMARC TXT record on forgeperformance.online if none exists:
   name `_dmarc`, value `v=DMARC1; p=none;` to start.
5. Create a Resend API key (sending access only).
6. Supabase dashboard, project rjzfyfgymkcaffazzpff, Edge Functions,
   Secrets. Add:
   - `RESEND_API_KEY` = the key from step 5
   - `FORGE_EMAIL_FROM` = `Forge <invite@send.forgeperformance.online>`
7. Deploy the function with JWT verification ON (coach is signed in):
   `supabase functions deploy forge-invite-email --project-ref rjzfyfgymkcaffazzpff`
   or paste the file in Dashboard, Edge Functions, new function named
   forge-invite-email, keep Verify JWT on.
8. Test with a dummy client using Denis own spare email. Confirm the
   email arrives from Forge, link opens signup with code filled, code
   plus password gets in. Delete the dummy after.
9. Only then flip `FORGE_EMAIL_INVITE_READY` to true in
   `src/features/auth/inviteSignup.js` and wire the button to invoke
   `forge-invite-email` with `{ clientId }`, showing success only on
   an ok response and the provider error otherwise.

Note: GitHub Actions deploy is currently failing for forge-auth, so
step 7 is dashboard or Denis PC CLI until that token is fixed.
