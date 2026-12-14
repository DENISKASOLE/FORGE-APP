import { BRAND } from "../../theme/tokens.js";

export function Mini({ label, value, color }) {
  return (
    <div className="glass-soft" style={{ padding: "12px 14px", minWidth: 0, overflow: "hidden" }}>
      <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.11em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</div>
      <div className="tnum" style={{ fontFamily: BRAND.display, fontSize: 17, letterSpacing: "-0.03em", marginTop: 3, color: color || BRAND.text, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{value}</div>
    </div>
  );
}
