// Client notifications: bell on Home + list in Me (Denis, 2026-12-16).
// Derived from real client data (lib/clientNotifications.js). The panel
// portals to <body>: inside the sticky glass title bar a fixed panel is
// trapped by the transformed/blurred ancestor and never shows, which is
// why the bell appeared to open nothing. Tapping a row marks that one
// read and deep-links; opening the panel alone does not clear the badge.
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { clientNotifications, readSeen, markSeen } from "../../lib/clientNotifications.js";
import { CloseButton } from "../../components/ui/BubbleButton.jsx";
import { NavIcon } from "../../components/ui/NavIcon.jsx";

// Modern line icons from the app's existing set, tinted rounded
// squares, no emoji (Denis, 2026-12-16).
export const NOTIFICATION_ICON = {
  checkin: ["program", "var(--accent)"],       // clipboard-check
  today: ["train", "var(--accent)"],           // dumbbell
  resume: ["train", "var(--gold)"],            // dumbbell
  missed: ["warning", "var(--red)"],           // alert
  meal: ["food", "var(--blue)"],               // utensils
  protein: ["egg", "var(--blue)"],             // egg
  plan: ["bowl", "var(--accent)"],             // salad bowl
  program: ["book", "var(--accent)"],          // program book
  payment: ["wallet", "var(--gold)"],          // wallet
  sessions: ["card", "var(--gold)"],           // card
  weight: ["progress", "var(--accent)"],       // trending-up
  photos: ["camera", "var(--accent)"],         // camera
};

export function useClientNotifications(client) {
  const [seen, setSeen] = useState(() => readSeen(client?.id));
  const [seenClientId, setSeenClientId] = useState(client?.id);
  if (seenClientId !== client?.id) { setSeenClientId(client?.id); setSeen(readSeen(client?.id)); }
  useEffect(() => {
    const sync = () => setSeen(readSeen(client?.id));
    window.addEventListener("forge-notifications-read", sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("forge-notifications-read", sync); window.removeEventListener("storage", sync); };
  }, [client?.id]);
  const items = useMemo(() => clientNotifications(client), [client]);
  const unread = items.filter((n) => !seen.has(n.id)).length;
  const markRead = useCallback((n) => { markSeen(client?.id, [n.id]); setSeen(readSeen(client?.id)); }, [client?.id]);
  return { items, seen, unread, markRead };
}

export function NotificationList({ items, seen, onOpen }) {
  if (!items.length) {
    return (
      <div style={{ padding: "26px 18px 30px", textAlign: "center" }}>
        <span style={{ width: 48, height: 48, borderRadius: 16, display: "inline-grid", placeItems: "center", background: "color-mix(in srgb, var(--accent) 14%, var(--card))" }}>
          <NavIcon name="checkcircle" size={24} color="var(--accent)" />
        </span>
        <div style={{ fontSize: 15, fontWeight: 700, marginTop: 10, color: "var(--ink)" }}>You're all caught up</div>
        <div style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 4, lineHeight: 1.45 }}>
          Check-ins, sessions, meals and payments show here when they need you.
        </div>
      </div>
    );
  }
  return (
    <div>
      {items.map((n, i) => {
        const [icon, tint] = NOTIFICATION_ICON[n.kind] || ["bell", "var(--accent)"];
        const unread = !seen.has(n.id);
        return (
          <button key={n.id} type="button" onClick={() => onOpen(n)} data-notification={n.kind}
            style={{ width: "100%", display: "flex", gap: 12, alignItems: "flex-start", textAlign: "left", padding: "14px 16px", background: "none", border: "none", borderTop: i ? "1px solid var(--line)" : "none", cursor: "pointer", fontFamily: "inherit", color: "var(--ink)", boxSizing: "border-box" }}>
            <span style={{ width: 42, height: 42, flexShrink: 0, borderRadius: 14, display: "grid", placeItems: "center", background: `color-mix(in srgb, ${tint} 14%, var(--card))` }}>
              <NavIcon name={icon} size={21} color={tint} />
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 14.5, fontWeight: 700, color: n.urgent ? "var(--red)" : "var(--ink)" }}>{n.title}</span>
              <span style={{ display: "block", fontSize: 13, color: "var(--ink-2)", lineHeight: 1.45, marginTop: 2 }}>{n.body}</span>
            </span>
            {unread && <span aria-label="Unread" style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--btn-bg)", flexShrink: 0, marginTop: 6 }} />}
            <span style={{ color: "var(--ink-3)", fontSize: 18, alignSelf: "center", flexShrink: 0 }}>›</span>
          </button>
        );
      })}
    </div>
  );
}

// Full list screen opened from Me > Your coaching > Notifications.
export function NotificationsScreen({ client, onOpen }) {
  const { items, seen, markRead } = useClientNotifications(client);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ fontFamily: "var(--display)", fontSize: 33, fontWeight: 800, letterSpacing: "-.02em", color: "var(--ink)" }}>Notifications</div>
      <div style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 24, overflow: "hidden" }}>
        <NotificationList items={items} seen={seen} onOpen={(n) => { markRead(n); onOpen(n); }} />
      </div>
    </div>
  );
}

export function NotificationBell({ client, goTo, onOpenNotification }) {
  const [open, setOpen] = useState(false);
  const { items, seen, unread, markRead } = useClientNotifications(client);

  function go(n) {
    markRead(n);
    setOpen(false);
    if (onOpenNotification) onOpenNotification(n);
    else goTo?.(n.link?.tab || n.target);
  }

  return (
    <>
      <button type="button" className="liquid-glass" onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} aria-expanded={open}
        style={{ position: "relative", width: 44, height: 44, borderRadius: "50%", color: "var(--ink)", display: "grid", placeItems: "center", cursor: "pointer", padding: 0 }}>
        <NavIcon name="bell" size={22} />
        {unread > 0 && (
          <span data-notification-badge="true" style={{ position: "absolute", top: -3, right: -3, minWidth: 18, height: 18, padding: "0 4px", boxSizing: "border-box", borderRadius: 999, background: "var(--red)", color: "#fff", fontSize: 10, fontWeight: 800, display: "grid", placeItems: "center", border: "2px solid var(--page)" }}>{unread > 9 ? "9+" : unread}</span>
        )}
      </button>
      {open && createPortal(
        <div onClick={() => setOpen(false)} className="fx-scrim" role="dialog" aria-label="Notifications"
          style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,.35)" }}>
          <div onClick={(e) => e.stopPropagation()} className="liquid-glass-strong"
            style={{ position: "absolute", top: "calc(env(safe-area-inset-top, 0px) + 64px)", left: 12, right: 12, maxWidth: 420, margin: "0 auto", borderRadius: 24, overflow: "hidden", fontFamily: "var(--sans)", color: "var(--ink)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 18px 8px" }}>
              <div style={{ fontFamily: "var(--display)", fontSize: 20, fontWeight: 800, letterSpacing: "-.01em" }}>Notifications</div>
              <CloseButton onClick={() => setOpen(false)} />
            </div>
            <div style={{ maxHeight: "62dvh", overflowY: "auto", overscrollBehavior: "contain" }}>
              <NotificationList items={items} seen={seen} onOpen={go} />
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
