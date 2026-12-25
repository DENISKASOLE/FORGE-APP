import { injuriesText } from "../../lib/injuries.js";
import { useState } from "react";
import { createPortal } from "react-dom";
import { DeleteAccountScreen } from "./DeleteAccount.jsx";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { SettingsGroup } from "../../components/ui/SettingsList.jsx";
import { NavIcon } from "../../components/ui/NavIcon.jsx";
import { modalBackdrop } from "../../components/ui/modal.js";
import { useIsMobile, useKeyboardOpen } from "../../lib/browser.js";
import { DAYS } from "../../lib/dateUtils.js";
import { timeLabel } from "../../lib/clientData.js";
import { usePhotoUrl } from "../../lib/storage.js";
import { inkOn } from "../../lib/colorUtils.js";
import { CloseButton } from "../../components/ui/BubbleButton.jsx";
import { haptic } from "../../lib/haptics.js";
import { HapticTap } from "../../components/ui/HapticTap.jsx";
import { useDragBubble } from "../../lib/dragBubble.js";

export function ScheduledView({ clients, selectClient }) {
  const isMobile = useIsMobile(520);
  const scheduled = clients.flatMap((client) => (client.schedule || []).map((s) => ({
    id: `${client.id}_${s.day}_${s.time}`,
    client,
    day: s.day,
    time: s.time,
  })));
  const dayIndex = Object.fromEntries(DAYS.map((d, i) => [d, i]));
  scheduled.sort((a, b) => (dayIndex[a.day] ?? 99) - (dayIndex[b.day] ?? 99) || String(a.time).localeCompare(String(b.time)));
  return (
    <div style={{ display: "grid", gap: isMobile ? 10 : 14, maxWidth: "100%", overflowX: "clip" }}>
      <Card>
        <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text }}>Scheduled sessions</div>
        <div style={{ color: BRAND.muted, marginTop: 4, fontSize: 14, lineHeight: 1.6 }}>All recurring client sessions from client schedules. Tap a client row to open their profile.</div>
      </Card>
      {scheduled.length === 0 ? (
        <Card><div style={{ color: BRAND.muted }}>No scheduled sessions yet. Open a client, go to Schedule, and add their recurring days and times.</div></Card>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>
          {scheduled.map((s) => (
            <Card key={s.id} flat onClick={() => selectClient(s.client)} style={{ cursor: "pointer", borderColor: s.client.color }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                <div>
                  <div style={{ color: s.client.color, fontSize: 12, fontWeight: 500 }}>{s.day} · {timeLabel(s.time)}</div>
                  <div style={{ fontFamily: BRAND.display, fontSize: 19, fontWeight: 500 }}>{s.client.name}</div>
                  <div style={{ color: BRAND.muted, fontSize: 12 }}>{s.client.goals?.join(" + ") || s.client.goal}</div>
                </div>
                <div style={{ width: 44, height: 44, borderRadius: 14, background: s.client.color, color: inkOn(s.client.color), display: "grid", placeItems: "center", fontWeight: 500 }}>{s.client.avatar}</div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
export function ClientCard({ client, onClick }) {
  const isCompact = useIsMobile(520);
  const goals = client.goals?.join(" + ") || client.goal || "General Fitness";
  const injuries = injuriesText(client.profile?.injuries);
  const isOnline = client.clientType === "Online";
  const isSelfGuided = client.clientType === "Self-guided";
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        fontFamily: BRAND.sans,
        width: "100%",
        borderRadius: "var(--radius-card-v2)",
        border: `${BRAND.hairline} solid ${BRAND.line}`,
        background: BRAND.card,
        color: BRAND.text,
        cursor: "pointer",
        padding: 15,
        display: "flex",
        alignItems: "flex-start",
        gap: 12,
        textAlign: "left",
        overflow: "hidden",
      }}
    >
      <ClientAvatar client={client} size={isCompact ? 56 : 64} />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
        <span style={{
          alignSelf: "flex-start",
          background: isOnline ? BRAND.blueBg : BRAND.greenBg,
          color: isOnline ? BRAND.blue : "var(--accent)",
          fontSize: 9.5,
          fontWeight: 800,
          borderRadius: 999,
          padding: "2px 7px",
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          marginBottom: 1,
        }}>{isOnline ? "Online" : isSelfGuided ? "Self-guided" : "1:1"}</span>
        <div style={{
          fontFamily: BRAND.display,
          letterSpacing: "-0.02em",
          fontSize: isCompact ? 14 : 15,
          fontWeight: 700,
          color: BRAND.text,
          lineHeight: 1.15,
          width: "100%",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}>{client.name}</div>
        <div style={{
          color: BRAND.muted,
          fontSize: 11,
          fontWeight: 600,
          lineHeight: 1.25,
          width: "100%",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}>{goals}</div>
        <div style={{
          color: BRAND.muted,
          fontSize: 11,
          fontWeight: 400,
        }}>{client.age || 0} yrs &middot; {client.weight || 0}kg</div>
        {injuries && (
          <div style={{
            color: BRAND.yellow,
            fontSize: 10,
            fontWeight: 500,
            lineHeight: 1.3,
            marginTop: 2,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}>&#9888; {injuries}</div>
        )}
      </div>
    </button>
  );
}
export const CLIENT_BOTTOM_NAV = [
  { key: "home", label: "Home", icon: "home", group: ["home", "learn"] },
  { key: "program", label: "Train", icon: "train", group: ["program", "train_hub"] },
  { key: "nutrition", label: "Fuel", icon: "food", group: ["nutrition"] },
  { key: "progress_hub", label: "Progress", icon: "progress", group: ["progress_hub", "progress"] },
  { key: "me_hub", label: "Me", icon: "me", group: ["me_hub", "payments", "profile", "ai_coach", "photos", "checkins", "measurements", "sessions"] },
];
// Client bottom dock: Home / Train / Fuel / Progress / Me share one capsule
// with a sliding pill behind the active tab. Me shows the client's photo
// with the unread-messages badge (Nov 20 2026: the + button was removed and
// Me moved down here from the top-right of every screen).
// Always mounted (Denis, 2026-12-16): unmounting on tab change reset
// the bubble with no slide. Training screens slide the whole bar
// away via `hidden` instead of removing it, so the one glass bubble
// keeps its place and visibly travels Home->Train->Fuel->Progress->Me.
export function ClientBottomNav({ tab, setTab, client, unread = 0, hidden = false }) {
  const tabs = CLIENT_BOTTOM_NAV;
  const activeIndex = tabs.findIndex((i) => i.group.includes(tab));
  // Press and slide the glass bubble across the tabs (Denis,
  // 2026-12-17): it follows the finger, ticks per tab crossed,
  // release opens the tab under it. Tap and keyboard unchanged.
  // Keyboard open: iOS lifts fixed bars above the keyboard. The nav
  // must never move from the bottom, so it slides behind the keyboard
  // (same hidden state as training) and returns when it closes.
  const keyboardOpen = useKeyboardOpen();
  const navHidden = hidden || keyboardOpen;
  const { drag, highlightIndex, bubblePos, handlers } = useDragBubble({
    count: tabs.length,
    activeIndex: Math.max(0, activeIndex),
    padding: 5,
    onSelect: (i) => setTab(tabs[i].key),
  });
  return (
    <nav aria-label="Main" aria-hidden={navHidden || undefined} data-nav-hidden={navHidden || undefined} data-nav-keyboard={keyboardOpen || undefined} style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 90, display: "flex", justifyContent: "center", alignItems: "center", gap: 10, padding: "28px 14px max(12px, env(safe-area-inset-bottom))", background: "linear-gradient(to top, var(--page) 45%, transparent)", pointerEvents: "none", transform: navHidden ? "translateY(160%)" : "translateY(0)", visibility: navHidden ? "hidden" : "visible", transition: "transform .35s cubic-bezier(.3,.9,.4,1), visibility .35s" }}>
      <div className="glass-dock" data-nav-dragging={drag ? "true" : undefined} {...handlers} style={{ position: "relative", flex: 1, maxWidth: 440, height: 64, borderRadius: 999, display: "flex", padding: 5, pointerEvents: "auto", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTapHighlightColor: "transparent" }}>
        {activeIndex >= 0 && (
          <div aria-hidden="true" data-nav-bubble="true" className="glass-dock-pill liquid-dock-bubble" style={{ "--seg-count": tabs.length, transform: `translateX(${bubblePos * 100}%)${drag ? " scale(1.07)" : ""}`, transition: drag ? "none" : undefined }} />
        )}
        {tabs.map((item, i) => {
          const active = i === highlightIndex;
          return (
            <button key={item.key} onClick={() => { if (!active) haptic("tap"); setTab(item.key); }} tabIndex={navHidden ? -1 : undefined} aria-current={i === activeIndex ? "page" : undefined} style={{ position: "relative", zIndex: 1, flex: 1, minWidth: 0, background: "transparent", border: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, fontFamily: BRAND.sans, color: active ? BRAND.gold : BRAND.muted }}>
              {item.key === "me_hub" ? <NavAvatar client={client} unread={unread} active={active} /> : <NavIcon name={item.icon} size={22} color={active ? BRAND.gold : BRAND.muted} />}
              <span style={{ fontSize: 11, fontWeight: active ? 600 : 500, whiteSpace: "nowrap" }}>{item.label}</span>
              <HapticTap />
            </button>
          );
        })}
      </div>
    </nav>
  );
}
// The client's photo as the Me tab icon in the bottom dock.
function NavAvatar({ client, unread, active }) {
  const photoUrl = usePhotoUrl(client?.photo);
  return (
    <span style={{ position: "relative", width: 24, height: 24, borderRadius: "50%", border: `1.5px solid ${active ? BRAND.gold : "transparent"}`, background: photoUrl ? BRAND.card2 : (client?.color || BRAND.card2), color: inkOn(client?.color || "#888"), display: "grid", placeItems: "center", fontSize: 10, fontWeight: 700, boxSizing: "border-box" }}>
      <span style={{ width: "100%", height: "100%", borderRadius: "50%", overflow: "hidden", display: "grid", placeItems: "center" }}>
        {photoUrl ? <img src={photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (client?.avatar || client?.name?.[0] || "?")}
      </span>
      {unread > 0 && <span style={{ position: "absolute", top: -5, right: -7, minWidth: 15, height: 15, padding: "0 3px", borderRadius: 999, background: BRAND.yellow, color: "#000", fontSize: 9, fontWeight: 700, display: "grid", placeItems: "center", border: "2px solid var(--card)" }}>{unread > 9 ? "9+" : unread}</span>}
    </span>
  );
}
// The client's photo, top-right: opens Me. Unread coach messages show as
// a small badge on it.
export function MeAvatarButton({ client, unread = 0, onClick, size = 42 }) {
  const photoUrl = usePhotoUrl(client?.photo);
  return (
    <button onClick={onClick} aria-label={unread ? `Me, ${unread} unread messages` : "Me"} style={{ position: "relative", width: size, height: size, borderRadius: "50%", padding: 0, border: `2px solid ${BRAND.gold}`, background: photoUrl ? BRAND.card2 : (client?.color || BRAND.card2), color: inkOn(client?.color), cursor: "pointer", flexShrink: 0, display: "grid", placeItems: "center", fontFamily: BRAND.display, fontWeight: 600, fontSize: size * 0.4 }}>
      <span style={{ width: "100%", height: "100%", borderRadius: "50%", overflow: "hidden", display: "grid", placeItems: "center" }}>
        {photoUrl ? <img src={photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (client?.avatar || client?.name?.[0] || "?")}
      </span>
      {unread > 0 && <span style={{ position: "absolute", top: -3, right: -3, minWidth: 18, height: 18, padding: "0 4px", borderRadius: 999, background: BRAND.yellow, color: "#000", fontSize: 10, fontWeight: 600, display: "grid", placeItems: "center", border: "2px solid var(--page)" }}>{unread > 9 ? "9+" : unread}</span>}
    </button>
  );
}
export function HubScreen({ title, subtitle, cards, onOpen, header = null }) {
  const isMobile = useIsMobile(520);
  return (
    <div>
      <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", marginBottom: 2 }}>{title}</div>
      <div style={{ color: BRAND.muted, fontSize: 14, fontWeight: 400, marginBottom: 16 }}>{subtitle}</div>
      {header}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2,minmax(0,1fr))" : "repeat(auto-fit,minmax(150px,1fr))", gap: isMobile ? 12 : 14 }}>
        {cards.map((c) => (
          <button key={c.key} onClick={() => onOpen(c.key)} className="glass" style={{ fontFamily: BRAND.sans, textAlign: "left", cursor: "pointer", padding: 14, color: BRAND.text }}>
            <div style={{ width: 40, height: 40, borderRadius: BRAND.radiusControl, background: `color-mix(in srgb, ${c.color} 20%, transparent)`, display: "grid", placeItems: "center", marginBottom: 10 }}>
              <NavIcon name={c.icon} size={20} color={c.color} />
            </div>
            <div style={{ color: BRAND.text, fontWeight: 500, fontSize: 13 }}>{c.title}</div>
            <div style={{ color: c.alert ? BRAND.yellow : BRAND.muted, fontWeight: 400, fontSize: 11, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.sub}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
// mono: grey monochrome initial disc (desktop coach, Denis 2026-12-26:
// vivid colour only in stat icons/dots/progress, avatars stay grey).
// Default keeps the client's own colour everywhere else.
export function ClientAvatar({ client, size = 54, mono = false }) {
  const photoUrl = usePhotoUrl(client.photo);
  return <div data-avatar-mono={mono ? "true" : undefined} style={{ fontFamily: BRAND.display, width: size, height: size, borderRadius: "50%", display: "grid", placeItems: "center", background: photoUrl || mono ? BRAND.card2 : client.color, color: mono ? BRAND.muted : inkOn(client.color), fontWeight: mono ? 700 : 500, fontSize: size * 0.4, overflow: "hidden", flexShrink: 0, border: `2px solid ${mono ? BRAND.line : client.color}` }}>{photoUrl ? <img src={photoUrl} alt={client.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (client.avatar || (client.name ? client.name[0] : "?"))}</div>;
}
const ABOUT_FORGE_DESCRIPTION = "Forge is a private coaching app built for Coach Denis and his clients. Training, nutrition, check-ins and progress, all in one place, designed around your program and your week.";

function ForgeTile({ size = 42 }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: Math.round(size * 0.34), background: "var(--btn-bg)", color: "#fff", display: "grid", placeItems: "center", fontFamily: BRAND.display, fontWeight: 800, fontSize: Math.round(size * 0.46), flexShrink: 0 }}>F</span>
  );
}

export function AboutForgeSheet({ onClose }) {
  // Stack ABOVE the Privacy & security sheet: modalBackdrop() is zIndex 1000, so
  // About must sit higher (1100) and portal to <body> to escape any
  // transformed ancestor's stacking context. Closing About only
  // unmounts this sheet, returning to Privacy & security underneath.
  const sheet = (
    <div data-about-forge-sheet="true" style={{ ...modalBackdrop(), zIndex: 1100 }}>
      <Card style={{ width: "100%", maxWidth: 460, padding: 0, overflow: "hidden" }}>
        <div style={{ padding: "16px 18px 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 800, letterSpacing: "-0.4px", color: BRAND.text }}>About Forge</div>
          <CloseButton onClick={onClose} />
        </div>
        <div style={{ padding: 18 }}>
          <ForgeTile size={56} />
          <div style={{ fontFamily: BRAND.display, fontSize: 16, fontWeight: 800, color: BRAND.text, marginTop: 14 }}>
            Forge <span style={{ color: BRAND.muted, fontWeight: 600 }}>v1.0.0</span>
          </div>
          <p style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14, lineHeight: 1.6, margin: "10px 0 2px" }}>{ABOUT_FORGE_DESCRIPTION}</p>
        </div>
      </Card>
    </div>
  );
  // Server/test renders have no document; render inline there.
  if (typeof document === "undefined") return sheet;
  return createPortal(sheet, document.body);
}

export function ClientSettingsModal({ client, onClose }) {
  const [changing, setChanging] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  async function updatePassword() {
    if (!newPassword || newPassword.length < 6) { setMessage("Password must be at least 6 characters."); return; }
    setChanging(true); setMessage("");
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setMessage(error ? error.message : "Password updated.");
    setChanging(false);
    setNewPassword("");
  }
  if (deleting) return <DeleteAccountScreen client={client} onClose={() => setDeleting(false)} />;
  return (
    <>
    <div data-account-sheet="true" style={modalBackdrop()}>
      <Card style={{ width: "100%", maxWidth: 460, padding: 0, overflow: "hidden" }}>
        <div style={{ padding: "16px 18px 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 800, letterSpacing: "-0.4px", color: BRAND.text }}>Privacy & security</div>
          <CloseButton onClick={onClose} />
        </div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <SettingsGroup>
            <div style={{ padding: "14px 16px" }}>
              <div style={{ fontFamily: BRAND.sans, fontSize: 14, fontWeight: 700, color: BRAND.text, marginBottom: 10 }}>Change password</div>
              <div style={{ display: "flex", gap: 8 }}>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" style={{ flex: 1, minWidth: 0, background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusControl, padding: "11px 12px", color: BRAND.text, fontFamily: BRAND.sans, fontSize: 16, outline: "none" }} />
                <Button disabled={changing} onClick={updatePassword} style={{ flexShrink: 0 }}>{changing ? "..." : "Update"}</Button>
              </div>
              {message && <div style={{ fontFamily: BRAND.sans, color: message.includes("updated") ? BRAND.green : BRAND.red, fontWeight: 500, marginTop: 8, fontSize: 12 }}>{message}</div>}
            </div>
          </SettingsGroup>
          <button type="button" onClick={() => setShowAbout(true)} style={{ fontFamily: BRAND.sans, width: "100%", textAlign: "left", cursor: "pointer", background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 18, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, color: BRAND.text }}>
            <ForgeTile />
            <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>About Forge</span>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: BRAND.muted }}>v1.0.0</span>
            <span aria-hidden="true" style={{ color: BRAND.dim, fontSize: 17, lineHeight: 1 }}>›</span>
          </button>
          <button type="button" onClick={() => setDeleting(true)} style={{ fontFamily: BRAND.sans, width: "100%", textAlign: "left", cursor: "pointer", background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 18, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, color: BRAND.text }}>
            <span aria-hidden="true" style={{ width: 42, height: 42, borderRadius: 14, flexShrink: 0, display: "grid", placeItems: "center", background: "color-mix(in srgb, var(--red) 14%, transparent)" }}>
              <NavIcon name="trash" size={20} color="var(--red)" />
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: BRAND.red }}>Delete my account</span>
              <span style={{ display: "block", fontSize: 11.5, fontWeight: 500, color: BRAND.muted, marginTop: 1 }}>Permanently delete your account</span>
            </span>
            <span aria-hidden="true" style={{ color: BRAND.dim, fontSize: 17, lineHeight: 1 }}>›</span>
          </button>
        </div>
      </Card>
    </div>
    {showAbout && <AboutForgeSheet onClose={() => setShowAbout(false)} />}
    </>
  );
}
