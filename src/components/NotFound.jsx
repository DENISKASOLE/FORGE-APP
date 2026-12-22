import { Link } from "react-router-dom";
import { BRAND } from "../theme/tokens.js";
export function NotFound({ home = "/", label = "Back to Forge" }) {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, background: BRAND.bg, color: BRAND.text, fontFamily: BRAND.sans }}>
      <div style={{ maxWidth: 420, textAlign: "center" }}>
        <p style={{ color: BRAND.accent, fontWeight: 800, letterSpacing: ".08em", fontSize: 12 }}>404</p>
        <h1 style={{ fontFamily: BRAND.display, fontSize: 34, margin: "8px 0" }}>This page is not here.</h1>
        <p style={{ color: BRAND.muted, lineHeight: 1.55 }}>The link may be old, or the page moved. Your training and nutrition are safe.</p>
        <Link to={home} style={{ display: "inline-flex", minHeight: 48, alignItems: "center", padding: "0 22px", borderRadius: 999, background: BRAND.accent, color: BRAND.btnInk, fontWeight: 700, textDecoration: "none", marginTop: 14 }}>{label}</Link>
      </div>
    </main>
  );
}
