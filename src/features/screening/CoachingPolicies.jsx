import { BRAND } from "../../theme/tokens.js";
import { Sheet, SHEET_ABOVE_DOCK } from "../../components/ui/Sheet.jsx";
import { COACHING_POLICIES } from "./policies.js";

export function CoachingPoliciesSheet({ isCoach = false, onClose }) {
  return (
    <Sheet title="Coaching policies" onClose={onClose} bottomOffset={isCoach ? "0px" : SHEET_ABOVE_DOCK}>
      <div style={{ display: "grid" }}>
        {COACHING_POLICIES.map((p, i) => (
          <div
            key={p.title}
            style={{
              padding: "13px 2px",
              borderBottom: i < COACHING_POLICIES.length - 1 ? `${BRAND.hairline} solid ${BRAND.lineSoft}` : "none",
              fontFamily: BRAND.sans, fontSize: 13.5, lineHeight: 1.55, color: BRAND.muted,
            }}
          >
            <span style={{ fontWeight: 700, color: BRAND.text }}>{p.title}. </span>
            {p.body}
          </div>
        ))}
      </div>
    </Sheet>
  );
}
