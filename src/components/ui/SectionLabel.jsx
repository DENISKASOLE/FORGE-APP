import { T } from "../../theme/tokens.js";

export function SectionLabel({ children, color = T.eyebrow, style = {} }) {
  return (
    <div style={{ fontFamily: "var(--sans)", color, fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", ...style }}>
      {children}
    </div>
  );
}
