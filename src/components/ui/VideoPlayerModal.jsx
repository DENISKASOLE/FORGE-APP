import { createPortal } from "react-dom";
import { BRAND } from "../../theme/tokens.js";
import { Card } from "./Card.jsx";
import { modalBackdrop } from "./modal.js";
import { CloseButton } from "./BubbleButton.jsx";

export function VideoPlayerModal({ videoId, title, onClose }) {
  return createPortal(
    <div style={{ ...modalBackdrop(), alignItems: "center", justifyContent: "center", padding: 16 }} onClick={onClose}>
      <Card style={{ width: "100%", maxWidth: 420, maxHeight: "calc(100dvh - 32px)", overflow: "hidden", padding: 16, margin: "auto" }} >
        <div onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <div style={{ fontFamily: BRAND.sans, fontWeight: 600, fontSize: 15, minWidth: 0 }}>{title}</div>
          <CloseButton onClick={onClose} />
        </div>
        <div style={{ borderRadius: BRAND.radiusControl, overflow: "hidden", border: `${BRAND.hairline} solid ${BRAND.line}`, aspectRatio: "16/9", background: "#000" }}>
          <iframe width="100%" height="100%" src={`https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1`} title={title} frameBorder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
        </div>
        <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 11, fontWeight: 400, marginTop: 10, textAlign: "center" }}>Form demonstration</div>
        </div>
      </Card>
    </div>, document.body);
}
