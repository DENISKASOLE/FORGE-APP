import { useEffect, useMemo, useRef, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { inputStyle } from "../../components/ui/Field.jsx";
import { ClientAvatar } from "../client-shell/ClientShellUI.jsx";
import { openWhatsApp } from "../../lib/externalLinks.js";
import { loadTodaysAgenda } from "./coachHelpers.js";
import { WhatsAppHomeCard } from "./WhatsAppMessages.jsx";
import { CoachSessionsToday } from "../sessions/SessionsScreens.jsx";
import { CoachIcon } from "../../components/ui/CoachIcon.jsx";
import { RESOURCE_ITEMS, BUSINESS_ITEMS, REVIEW_ITEMS } from "./coachNav.js";
import { owedByClients, formatAED } from "../../lib/finance.js";
import {
  DESKTOP_CLIENT_FILTERS, desktopBusinessSnapshot, desktopClientRow,
  filterDesktopRows, sortDesktopRows, groupReviewQueue, reviewCategoryOf,
  desktopBusinessRows,
} from "./desktopCoachModel.js";

// Dedicated desktop coach web layout (Denis, 2026-12-25): the computer
// is not a stretched tablet. Rendered only at >=1180px (see
// useCoachDesktop in lib/browser.js); phone and tablet keep their
// existing screens untouched. Same data, same actions, denser layout:
// top search bar, three-column Today, clients table + detail pane.

const label = {
  color: BRAND.dim, fontSize: 10.5, fontWeight: 700,
  letterSpacing: "0.12em", textTransform: "uppercase",
};
const panel = {
  background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`,
  borderRadius: "var(--radius-card-v2)", overflow: "hidden", minWidth: 0, boxShadow: "0 18px 44px -28px rgba(4,51,47,.35)",
};
const panelHead = {
  display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10,
  padding: "14px 16px 10px", borderBottom: `${BRAND.hairline} solid ${BRAND.lineSoft}`,
};
const title = { fontFamily: BRAND.display, fontSize: 16, fontWeight: 800, letterSpacing: "-0.02em", color: BRAND.text };
const sub = { color: BRAND.muted, fontSize: 12, fontWeight: 500, marginTop: 2 };
const linkBtn = {
  background: "none", border: "none", padding: 0, color: BRAND.accent,
  fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
};
const empty = { color: BRAND.muted, fontSize: 12.5, padding: "14px 16px" };
// Vivid semantic colour, full strength, only in a few places (stat
// icons, session/status dots, progress). Explicit hex because the
// coach theme remaps --blue to teal.
export const DESKTOP_VIVID = ["#0E9F8A", "#7C3AED", "#F97316", "#2563EB", "#10B981", "#DB2777"];
const GRADIENT = "linear-gradient(90deg,#04332F,#0B5E57 45%,#149A8C 75%,#43D9C3)";
function vividDot(color) {
  return <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, background: color, flexShrink: 0, display: "inline-block" }} />;
}
function sessionDotColor(b, i) {
  const t = `${b.type || ""} ${b.title || ""}`.toLowerCase();
  if (/hiit|condition/.test(t)) return "#F97316";
  if (/mobility|stretch/.test(t)) return "#2563EB";
  if (/check/.test(t)) return "#7C3AED";
  if (/strength|hypertrophy|upper|lower|posterior|unilateral|functional/.test(t)) return "#10B981";
  return DESKTOP_VIVID[i % DESKTOP_VIVID.length];
}

function Pill({ children, tone }) {
  const color = tone === "bad" ? "#DC2626" : tone === "warn" ? "#F59E0B" : "#10B981";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: BRAND.text, whiteSpace: "nowrap" }}>
      {vividDot(color)}{children}
    </span>
  );
}

// ---- Top bar: search left, Quick add centre, messages/alerts/avatar ----
export function DesktopTopBar({ clients, selectClient, onAddClient, syncStatus = "online", trainerName = "Denis", reviewCount = 0, onQuickAction, onMessages, onReview }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const inputRef = useRef(null);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return clients.filter((c) => [c.name, c.email, c.phone].filter(Boolean).join(" ").toLowerCase().includes(q)).slice(0, 8);
  }, [clients, query]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function choose(client) {
    setQuery("");
    setOpen(false);
    if (client) selectClient(client);
  }
  const iconBtn = {
    width: 42, height: 42, borderRadius: 999, border: `${BRAND.hairline} solid ${BRAND.line}`,
    background: BRAND.card, color: BRAND.text, display: "grid", placeItems: "center",
    cursor: "pointer", position: "relative", flexShrink: 0, fontFamily: BRAND.sans,
  };
  const quickItems = [
    ["Add client", () => onAddClient?.()],
    ["Book session", () => onQuickAction?.("calendar")],
    ["Program template", () => onQuickAction?.("templates")],
    ["WhatsApp queue", () => onQuickAction?.("whatsapp")],
  ];

  return (
    <div data-desktop-topbar="true" style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 14, flex: 1, minWidth: 0 }}>
      <div style={{ position: "relative", maxWidth: 340, minWidth: 200 }}>
        <input
          ref={inputRef}
          data-desktop-search="true"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[0]) choose(results[0]);
            if (e.key === "Escape") { setQuery(""); setOpen(false); e.currentTarget.blur(); }
          }}
          placeholder="Search clients…"
          aria-label="Search clients"
          style={inputStyle({ width: "100%", minHeight: 42, paddingRight: 64, borderRadius: 999, background: BRAND.card })}
        />
        <kbd aria-hidden="true" style={{
          position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)",
          color: BRAND.dim, fontFamily: BRAND.sans, fontSize: 11, fontWeight: 700,
          border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 6, padding: "2px 6px",
          pointerEvents: "none",
        }}>Ctrl K</kbd>
        {open && query.trim() && (
          <div role="listbox" aria-label="Client search results" style={{
            position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, zIndex: 95,
            background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`,
            borderRadius: "var(--radius-card-v2)", boxShadow: "0 18px 44px -16px var(--glass-shadow)",
            overflow: "hidden",
          }}>
            {results.length === 0 && <div style={empty}>No client matches “{query.trim()}”.</div>}
            {results.map((c) => (
              <button key={c.id} type="button" role="option" aria-selected="false" className="desktop-row"
                onMouseDown={(e) => e.preventDefault()} onClick={() => choose(c)}
                style={{
                  fontFamily: BRAND.sans, width: "100%", display: "flex", alignItems: "center", gap: 10,
                  padding: "9px 12px", background: "transparent", border: "none", cursor: "pointer",
                  color: BRAND.text, textAlign: "left", boxSizing: "border-box",
                }}>
                <ClientAvatar client={c} size={32} mono />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name}</span>
                  <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5 }}>{c.clientType === "Online" ? "Online" : c.clientType === "Self-guided" ? "Self-guided" : "In person"}{c.goal ? ` · ${c.goal}` : ""}</span>
                </span>
                <span aria-hidden="true" style={{ color: BRAND.dim }}>›</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div style={{ position: "relative" }}>
        <button type="button" className="desktop-quick-add" aria-haspopup="menu" aria-expanded={quickOpen}
          onClick={() => setQuickOpen((v) => !v)}
          style={{ fontFamily: BRAND.sans, minHeight: 44, padding: "0 22px", borderRadius: 999, fontSize: 14, fontWeight: 800, cursor: "pointer", background: GRADIENT, color: "#fff", border: "none" }}>
          + Quick add
        </button>
        {quickOpen && (
          <div role="menu" aria-label="Quick add" style={{ position: "absolute", top: "calc(100% + 8px)", left: "50%", transform: "translateX(-50%)", zIndex: 96, minWidth: 210, background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 16, boxShadow: "0 22px 50px -18px rgba(4,51,47,.45)", overflow: "hidden", padding: 6 }}>
            {quickItems.map(([name, fn]) => (
              <button key={name} type="button" role="menuitem" className="desktop-row"
                onClick={() => { setQuickOpen(false); fn(); }}
                style={{ fontFamily: BRAND.sans, width: "100%", textAlign: "left", padding: "10px 12px", border: "none", background: "transparent", borderRadius: 10, color: BRAND.text, fontSize: 13.5, fontWeight: 600, cursor: "pointer", boxSizing: "border-box" }}>
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "flex-end" }}>
        <span data-desktop-date="true" style={{ color: "#fff", fontSize: 12.5, fontWeight: 700, whiteSpace: "nowrap", textShadow: "0 1px 12px rgba(4,51,47,.45)" }}>
          {new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
        </span>
        <span style={{ color: syncStatus === "offline" ? "#F59E0B" : syncStatus === "syncing" ? "#2563EB" : "#10B981", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
          {syncStatus === "offline" ? "Offline" : syncStatus === "syncing" ? "Syncing" : "Synced"}
        </span>
        <button type="button" aria-label="Messages" title="WhatsApp queue" onClick={onMessages} style={iconBtn}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
        </button>
        <button type="button" aria-label={`Notifications${reviewCount ? `, ${reviewCount} to review` : ""}`} title="Review" onClick={onReview} style={iconBtn}>
          <CoachIcon name="bell" size={18} color="currentColor" />
          {reviewCount > 0 && <span aria-hidden="true" style={{ position: "absolute", top: 8, right: 9, width: 8, height: 8, borderRadius: 999, background: "#2563EB" }} />}
        </button>
        <span aria-label={trainerName} title={trainerName} style={{ ...iconBtn, cursor: "default", fontSize: 12, fontWeight: 800 }}>
          {trainerName.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
        </span>
      </div>
    </div>
  );
}

// ---- Today: greeting, KPI cards, To do | Today timeline ----
export function DesktopToday({ user, trainerName = "Denis", clients, notifications, attentionFor, onTile, onOpenClients, selectClient, updateClient }) {
  const [agenda, setAgenda] = useState(null);
  useEffect(() => {
    let active = true;
    loadTodaysAgenda(clients, user.id).then((a) => { if (active) setAgenda(a); });
    return () => { active = false; };
  }, [clients, user.id]);
  const sessions = agenda?.sessions || [];
  const rows = useMemo(
    () => clients.map((c) => desktopClientRow(c, attentionFor ? attentionFor(c) : null)),
    [clients, attentionFor],
  );
  const snapshot = desktopBusinessSnapshot(rows, notifications);
  const owed = useMemo(() => owedByClients(clients), [clients]);
  const owedClients = new Set(owed.items.map((i) => i.clientId)).size;
  const clientFor = (b) => clients.find((c) => c.id === b.clientId);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = String(trainerName || "Denis").split(" ")[0];
  const inPerson = rows.filter((r) => r.typeKey === "1:1").length;
  const online = rows.filter((r) => r.typeKey === "Online").length;
  const kpis = [
    { label: "Sessions today", value: agenda ? String(sessions.length) : "…", sub: agenda ? (sessions.length ? `Next ${sessions[0].time || ""}`.trim() : "Nothing booked") : "Loading", icon: "calendar", color: "#0E9F8A", onClick: () => onTile("calendar") },
    { label: "Active clients", value: String(snapshot.clients), sub: `${inPerson} in person · ${online} online`, icon: "clients", color: "#7C3AED", onClick: onOpenClients },
    { label: "Payments due", value: formatAED(owed.total), sub: owedClients ? `Across ${owedClients} client${owedClients === 1 ? "" : "s"}` : "All paid up", icon: "payments", color: "#F97316", onClick: () => onTile("business") },
    { label: "Renew soon", value: String(snapshot.renewSoon), sub: "3 sessions or less left", icon: "analytics", color: "#2563EB", onClick: onOpenClients },
  ];
  const todoAction = (n) => (n.type === "payment" ? "Renew" : n.type === "message" ? "Message" : n.type === "food" || String(n.type).includes("nutrition") ? "Review" : "Open");

  return (
    <div data-desktop-today="true" style={{ display: "grid", gap: 16 }}>
      <div className="desktop-greeting" style={{ fontFamily: BRAND.display, fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em", color: "#fff", paddingTop: 8, textShadow: "0 1px 18px rgba(4,51,47,.35)" }}>
        {greeting}, {firstName}
      </div>
      <div data-desktop-kpis="true" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 14 }}>
        {kpis.map((k) => (
          <button key={k.label} type="button" onClick={k.onClick} aria-label={`${k.label}: ${k.value}`}
            style={{ fontFamily: BRAND.sans, textAlign: "left", background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 20, padding: "18px 20px", cursor: "pointer", color: BRAND.text, boxShadow: "0 18px 44px -28px rgba(4,51,47,.35)", minWidth: 0 }}>
            <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: "50%", background: k.color, display: "grid", placeItems: "center", marginBottom: 14 }}>
              <CoachIcon name={k.icon} size={20} color="#fff" />
            </span>
            <span style={{ display: "block", color: BRAND.muted, fontSize: 13, fontWeight: 600 }}>{k.label}</span>
            <span style={{ display: "block", fontFamily: BRAND.display, fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em", marginTop: 4 }}>{k.value}</span>
            <span style={{ display: "block", color: BRAND.muted, fontSize: 12.5, marginTop: 4 }}>{k.sub}</span>
          </button>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.55fr) minmax(300px,1fr)", gap: 14, alignItems: "start" }}>
        <section style={panel} aria-label="To do">
          <div style={panelHead}>
            <div style={title}>To do</div>
            <span style={{ color: BRAND.accent, fontSize: 13, fontWeight: 800 }}>{notifications.length || ""}</span>
          </div>
          {notifications.length === 0 && <div style={empty}>Nothing needs you right now.</div>}
          {notifications.slice(0, 6).map((n, i, list) => (
            <div key={n.id} className="desktop-row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 18px", borderBottom: i === list.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}` }}>
              <ClientAvatar client={n.client} size={40} mono />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14.5, fontWeight: 700, color: BRAND.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.client.name}</span>
                <span style={{ display: "block", color: BRAND.muted, fontSize: 12.5, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.text}</span>
              </span>
              <button type="button" onClick={() => selectClient(n.client)} aria-label={`${todoAction(n)} ${n.client.name}`}
                style={{ fontFamily: BRAND.sans, padding: "8px 16px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 700, background: "transparent", color: BRAND.text, border: `${BRAND.hairline} solid ${BRAND.lineStrong}`, whiteSpace: "nowrap" }}>
                {todoAction(n)}
              </button>
            </div>
          ))}
          {notifications.length > 6 && (
            <button type="button" style={{ ...linkBtn, padding: "12px 18px" }} onClick={() => onTile("review")}>View all in Review ›</button>
          )}
        </section>

        <section style={panel} aria-label="Today's sessions">
          <div style={panelHead}>
            <div style={title}>Today</div>
            <button type="button" style={linkBtn} onClick={() => onTile("calendar")}>Calendar ›</button>
          </div>
          {!agenda && <div style={empty}>Loading…</div>}
          {agenda && sessions.length === 0 && <div style={empty}>No sessions today.</div>}
          {sessions.map((b, i) => {
            const c = clientFor(b);
            return (
              <button key={b.id} type="button" className="desktop-row" disabled={!c}
                onClick={c ? () => selectClient(c) : undefined}
                aria-label={c ? `Open ${c.name}` : b.title}
                style={{
                  fontFamily: BRAND.sans, width: "100%", display: "flex", alignItems: "flex-start", gap: 12,
                  padding: "13px 18px", background: "transparent", border: "none",
                  borderBottom: i === sessions.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`,
                  color: BRAND.text, cursor: c ? "pointer" : "default", textAlign: "left", boxSizing: "border-box",
                }}>
                <span style={{ width: 46, flexShrink: 0, color: BRAND.muted, fontSize: 13, fontWeight: 600, paddingTop: 1 }}>{b.time || "—"}</span>
                <span style={{ paddingTop: 6 }}>{vividDot(sessionDotColor(b, i))}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 14.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c?.name || b.title || "Session"}</span>
                  <span style={{ display: "block", color: b.hasInjury ? "#DC2626" : BRAND.muted, fontSize: 12.5, marginTop: 2 }}>
                    {b.hasInjury ? "Watch injury note" : (b.type || "Client session")}
                  </span>
                </span>
                <span style={{ color: BRAND.muted, fontSize: 12.5, whiteSpace: "nowrap" }}>{b.status === "completed" ? "Done" : "Booked"}</span>
              </button>
            );
          })}
        </section>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.55fr) minmax(300px,1fr)", gap: 14, alignItems: "start" }}>
        <CoachSessionsToday clients={clients} updateClient={updateClient} />
        <WhatsAppHomeCard trainerId={user.id} clients={clients} onOpen={() => onTile("whatsapp")} />
      </div>
    </div>
  );
}

// ---- Clients: dense table + right detail pane ----
export function DesktopClients({ clients, notifications, attentionFor, selectClient, onAddClient, onTitleClick, privateOn, onLock }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sortBy, setSortBy] = useState("needs");
  const [selectedId, setSelectedId] = useState(null);

  const rows = useMemo(
    () => clients.map((c) => desktopClientRow(c, attentionFor ? attentionFor(c) : null)),
    [clients, attentionFor],
  );
  const visible = useMemo(
    () => sortDesktopRows(filterDesktopRows(rows, { query, filter }), sortBy),
    [rows, query, filter, sortBy],
  );
  const selected = visible.find((r) => r.id === selectedId) || visible[0] || null;
  const counts = useMemo(() => ({
    all: rows.length,
    needs: rows.filter((r) => r.attention).length,
    "1:1": rows.filter((r) => r.typeKey === "1:1").length,
    Online: rows.filter((r) => r.typeKey === "Online").length,
    "Self-guided": rows.filter((r) => r.typeKey === "Self-guided").length,
  }), [rows]);

  const th = { ...label, textAlign: "left", padding: "10px 10px", borderBottom: `${BRAND.hairline} solid ${BRAND.line}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  const td = { padding: "10px 10px", borderBottom: `${BRAND.hairline} solid ${BRAND.lineSoft}`, fontSize: 13, color: BRAND.text, verticalAlign: "middle", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

  return (
    <div data-desktop-clients="true" style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
        <div>
          <div onClick={onTitleClick} style={{ fontFamily: BRAND.display, fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em", color: "#fff", textShadow: "0 1px 18px rgba(4,51,47,.35)", userSelect: "none" }}>Clients</div>
          <div style={pageSub}>{visible.length} shown · {counts.needs} need you · {notifications.length} to review</div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {privateOn && (
            <button type="button" aria-label="Lock" title="Lock personal finances" onClick={onLock}
              style={{ width: 40, height: 40, borderRadius: 999, border: `${BRAND.hairline} solid ${BRAND.line}`, background: BRAND.card2, color: BRAND.muted, display: "grid", placeItems: "center", cursor: "pointer" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            </button>
          )}
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, phone…"
            aria-label="Search clients table" style={inputStyle({ width: 260, minHeight: 40 })} />
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort clients" style={inputStyle({ width: "auto", minHeight: 40 })}>
            <option value="needs">Sort: Needs you</option>
            <option value="name">Sort: Name</option>
            <option value="sessions">Sort: Sessions left</option>
            <option value="next">Sort: Next session</option>
            <option value="last">Sort: Last workout</option>
          </select>
          <Button onClick={onAddClient}>+ Add client</Button>
        </div>
      </div>

      <div role="tablist" aria-label="Client type filter" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {DESKTOP_CLIENT_FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <button key={f.key} type="button" role="tab" aria-selected={active} onClick={() => setFilter(f.key)}
              style={{
                fontFamily: BRAND.sans, padding: "7px 14px", borderRadius: 999, cursor: "pointer",
                fontSize: 12.5, fontWeight: 700,
                background: active ? "var(--btn-bg)" : BRAND.card,
                color: active ? "var(--btn-ink)" : BRAND.text,
                border: `1px solid ${active ? "transparent" : BRAND.line}`,
              }}>
              {f.label} <span style={{ opacity: 0.75 }}>{counts[f.key] ?? 0}</span>
            </button>
          );
        })}
      </div>

      <div className="desktop-clients-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 320px", gap: 14, alignItems: "start" }}>
        <section style={{ ...panel, overflowX: "auto" }} aria-label="Clients table">
          {visible.length === 0 ? (
            <div style={empty}>{query ? "Nothing matches that search." : "No clients here yet. Add your first client to get started."}</div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontFamily: BRAND.sans }}>
              <colgroup><col style={{ width: "22%" }} /><col style={{ width: "11%" }} /><col style={{ width: "12%" }} /><col style={{ width: "15%" }} /><col style={{ width: "12%" }} /><col style={{ width: "13%" }} /><col style={{ width: "15%" }} /></colgroup>
              <thead>
                <tr>
                  <th style={th}>Client</th><th style={th}>Type</th><th style={th}>Sessions left</th>
                  <th style={th}>Payment</th><th className="desktop-col-last" style={th}>Last workout</th><th style={th}>Next session</th><th style={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const isSelected = selected?.id === row.id;
                  return (
                    <tr key={row.id} className="desktop-row" tabIndex={0}
                      aria-selected={isSelected}
                      onClick={() => setSelectedId(row.id)}
                      onDoubleClick={() => selectClient(row.client)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") selectClient(row.client);
                        if (e.key === " ") { e.preventDefault(); setSelectedId(row.id); }
                      }}
                      style={{
                        cursor: "pointer",
                        background: isSelected ? "color-mix(in srgb, var(--accent) 9%, transparent)" : "transparent",
                        boxShadow: isSelected ? "inset 3px 0 0 var(--accent)" : "none",
                      }}>
                      <td style={td}>
                        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <ClientAvatar client={row.client} size={36} mono />
                          <span style={{ minWidth: 0 }}>
                            <span style={{ display: "block", fontFamily: BRAND.display, fontSize: 14, fontWeight: 700 }}>{row.name}</span>
                            <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5 }}>{row.client.goal || row.client.goals?.[0] || ""}</span>
                          </span>
                        </span>
                      </td>
                      <td style={{ ...td, color: BRAND.muted }}>{row.type}</td>
                      <td style={{ ...td, fontWeight: 700, color: row.sessionsLeft !== null && row.sessionsLeft <= 3 ? BRAND.yellow : BRAND.text }}>{row.sessionsLabel}</td>
                      <td style={{ ...td, color: row.payment.color, fontWeight: 600 }}>{row.payment.label}</td>
                      <td className="desktop-col-last" style={{ ...td, color: BRAND.muted }}>{row.lastWorkoutLabel}</td>
                      <td style={{ ...td, color: BRAND.muted }}>{row.nextSessionLabel}</td>
                      <td style={td}>
                        <Pill tone={row.attention?.rank === 0 ? "bad" : row.attention ? "warn" : undefined}>{row.statusLabel}</Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <aside style={{ ...panel, position: "sticky", top: 76 }} aria-label="Selected client">
          {!selected ? (
            <div style={empty}>Select a client to see them here.</div>
          ) : (
            <div style={{ padding: 16, display: "grid", gap: 14 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <ClientAvatar client={selected.client} size={64} mono />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: BRAND.display, fontSize: 19, fontWeight: 800, letterSpacing: "-0.02em", color: BRAND.text }}>{selected.name}</div>
                  <div style={sub}>{selected.type}{selected.client.goal ? ` · ${selected.client.goal}` : ""}</div>
                  <div style={{ marginTop: 6 }}><Pill tone={selected.attention?.rank === 0 ? "bad" : selected.attention ? "warn" : undefined}>{selected.statusLabel}</Pill></div>
                </div>
              </div>
              {selected.attention?.detail && (
                <div style={{ color: BRAND.muted, fontSize: 12.5, lineHeight: 1.5 }}>{selected.attention.detail}</div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 14px" }}>
                {[
                  ["Sessions left", selected.sessionsLabel],
                  ["Payment", selected.payment.label],
                  ["Last workout", selected.lastWorkoutLabel],
                  ["Next session", selected.nextSessionLabel],
                  ["Program", selected.client.program ? (selected.client.program.goal || selected.client.program.name || "Program set") : "No program yet"],
                  ["Fuel", selected.client.nutritionPlan || selected.client.nutrition ? "Plan set" : "No plan yet"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <div style={label}>{k}</div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: BRAND.text, marginTop: 3 }}>{v}</div>
                  </div>
                ))}
              </div>
              {(selected.client.coachNotes || []).length > 0 && (
                <div>
                  <div style={label}>Latest coach note</div>
                  <div style={{ color: BRAND.muted, fontSize: 12.5, lineHeight: 1.55, marginTop: 5 }}>
                    {selected.client.coachNotes[0].text}
                  </div>
                </div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <Button onClick={() => selectClient(selected.client)} style={{ flex: 1 }}>Open client</Button>
                {selected.client.phone && (
                  <Button variant="ghost" onClick={() => openWhatsApp(selected.client.phone)}>WhatsApp</Button>
                )}
              </div>
              <div style={{ color: BRAND.dim, fontSize: 11.5 }}>Click a row to preview. Double-click or Enter opens the client.</div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

// ---- Phase 2: Review queue | Business | Resources (desktop only) ----
const pageTitle = { fontFamily: BRAND.display, fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em", color: "#fff", textShadow: "0 1px 18px rgba(4,51,47,.35)" };
const pageSub = { color: "rgba(255,255,255,.88)", fontSize: 12.5, fontWeight: 600, marginTop: 3 };
function DestinationCards({ items, onOpen, columns = 3 }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0,1fr))`, gap: 12 }}>
      {items.map((t) => (
        <button key={t.key} type="button" className="desktop-row" onClick={() => onOpen(t.key)} aria-label={`Open ${t.name}`}
          style={{ fontFamily: BRAND.sans, textAlign: "left", background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: "var(--radius-card-v2)", padding: 18, cursor: "pointer", boxShadow: "0 18px 44px -28px rgba(4,51,47,.35)", color: BRAND.text, display: "grid", gap: 10, alignContent: "start" }}>
          <span style={{ width: 42, height: 42, borderRadius: "50%", background: DESKTOP_VIVID[items.indexOf(t) % DESKTOP_VIVID.length], display: "grid", placeItems: "center" }}>
            <CoachIcon name={t.icon} size={19} color="#fff" />
          </span>
          <span>
            <span style={{ display: "block", fontFamily: BRAND.display, fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>{t.name}</span>
            <span style={{ display: "block", color: BRAND.muted, fontSize: 12, fontWeight: 500, marginTop: 3, lineHeight: 1.45 }}>{t.meta}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
function StatStrip({ stats }) {
  return (
    <div style={{ ...panel, display: "grid", gridTemplateColumns: `repeat(${stats.length}, minmax(0,1fr))` }}>
      {stats.map((s, i) => (
        <button key={s.label} type="button" onClick={s.onClick} disabled={!s.onClick}
          style={{ fontFamily: BRAND.sans, textAlign: "left", background: "transparent", border: "none", borderLeft: i ? `${BRAND.hairline} solid ${BRAND.lineSoft}` : "none", padding: "14px 16px", cursor: s.onClick ? "pointer" : "default", color: BRAND.text }}>
          <div style={{ ...label, display: "flex", alignItems: "center", gap: 7 }}>{vividDot(s.color || DESKTOP_VIVID[stats.indexOf(s) % DESKTOP_VIVID.length])}{s.label}</div>
          <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 800, marginTop: 3, color: s.color || BRAND.text }}>{s.value}</div>
          {s.sub && <div style={{ color: BRAND.muted, fontSize: 11.5, marginTop: 2 }}>{s.sub}</div>}
        </button>
      ))}
    </div>
  );
}

// Review: one queue table, category rail on the right. Same notifications
// and handled state as the phone/tablet NotificationsTab.
export function DesktopReview({ notifications, selectClient, onOpen }) {
  const [handled, setHandled] = useState(() => new Set());
  const [filter, setFilter] = useState("all");
  const groups = groupReviewQueue(notifications);
  const unhandled = notifications.filter((n) => !handled.has(n.id));
  const urgent = unhandled.filter((n) => n.severity === 0).length;
  const shown = notifications.filter((n) =>
    filter === "all" ? true : filter === "unhandled" ? !handled.has(n.id) : reviewCategoryOf(n) === filter);
  const chips = [
    { key: "all", label: "All", count: notifications.length },
    { key: "unhandled", label: "Unhandled", count: unhandled.length },
    ...groups.filter((g) => g.count).map((g) => ({ key: g.key, label: g.label, count: g.count })),
  ];
  return (
    <div data-desktop-review="true" style={{ display: "grid", gap: 14 }}>
      <div>
        <div style={pageTitle}>Review</div>
        <div style={pageSub}>{unhandled.length ? `${unhandled.length} waiting${urgent ? ` · ${urgent} urgent` : ""} · work the queue, mark handled as you go` : "All clear. New items land here first."}</div>
      </div>
      <StatStrip stats={[
        { label: "Waiting", value: String(unhandled.length) },
        { label: "Urgent", value: String(urgent), color: urgent ? BRAND.red : undefined },
        { label: "Handled", value: String(handled.size) },
        { label: "Payments", value: String(groups[0].count), onClick: () => setFilter("payment") },
      ]} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="tablist" aria-label="Review filter">
        {chips.map((c) => {
          const active = filter === c.key;
          return (
            <button key={c.key} type="button" role="tab" aria-selected={active} onClick={() => setFilter(c.key)}
              style={{ fontFamily: BRAND.sans, padding: "7px 14px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 700, background: active ? "var(--btn-bg)" : BRAND.card, color: active ? "var(--btn-ink)" : BRAND.text, border: `1px solid ${active ? "transparent" : BRAND.line}` }}>
              {c.label} <span style={{ opacity: 0.75 }}>{c.count}</span>
            </button>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 300px", gap: 14, alignItems: "start" }}>
        <section style={panel} aria-label="Review queue">
          {shown.length === 0 && <div style={empty}>{filter === "unhandled" ? "You're all caught up." : "Nothing here."}</div>}
          {shown.map((n, i) => {
            const isHandled = handled.has(n.id);
            return (
              <div key={n.id} className="desktop-row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 16px", opacity: isHandled ? 0.5 : 1, borderBottom: i === shown.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}` }}>
                <ClientAvatar client={n.client} size={38} mono />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: BRAND.text }}>{n.client.name}</div>
                  <div style={{ color: BRAND.muted, fontSize: 12, marginTop: 1, lineHeight: 1.45 }}>{n.text}</div>
                </div>
                {n.severity === 0 && !isHandled && <Pill tone="bad">Urgent</Pill>}
                <button type="button" style={linkBtn} onClick={() => selectClient(n.client)}>Open client</button>
                {!isHandled && (
                  <button type="button" onClick={() => setHandled((s) => new Set(s).add(n.id))}
                    style={{ fontFamily: BRAND.sans, padding: "8px 13px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 700, background: "transparent", color: BRAND.muted, border: `${BRAND.hairline} solid ${BRAND.line}`, whiteSpace: "nowrap" }}>
                    Mark handled
                  </button>
                )}
              </div>
            );
          })}
        </section>
        <div style={{ display: "grid", gap: 14, minWidth: 0 }}>
          <section style={panel} aria-label="Queue by type">
            <div style={panelHead}><div><div style={title}>By type</div><div style={sub}>Click to filter the queue</div></div></div>
            {groups.map((g, i) => (
              <button key={g.key} type="button" className="desktop-row" onClick={() => setFilter(g.key)}
                style={{ fontFamily: BRAND.sans, width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "11px 16px", background: "transparent", border: "none", borderBottom: i === groups.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`, color: BRAND.text, cursor: "pointer", textAlign: "left", boxSizing: "border-box" }}>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>{g.label}</span>
                <span style={{ color: g.urgent ? BRAND.red : BRAND.muted, fontSize: 13, fontWeight: 700 }}>{g.count}{g.urgent ? ` · ${g.urgent} urgent` : ""}</span>
              </button>
            ))}
          </section>
          <section style={panel} aria-label="Messages">
            <div style={panelHead}><div><div style={title}>Messages</div><div style={sub}>WhatsApp queue and broadcast</div></div></div>
            {REVIEW_ITEMS.map((t, i) => (
              <button key={t.key} type="button" className="desktop-row" onClick={() => onOpen(t.key)}
                style={{ fontFamily: BRAND.sans, width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "11px 16px", background: "transparent", border: "none", borderBottom: i === REVIEW_ITEMS.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`, color: BRAND.text, cursor: "pointer", textAlign: "left", boxSizing: "border-box" }}>
                <CoachIcon name={t.icon} size={18} color={t.color} />
                <span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 13.5, fontWeight: 700 }}>{t.name}</span><span style={{ display: "block", color: BRAND.muted, fontSize: 11.5 }}>{t.meta}</span></span>
                <span aria-hidden="true" style={{ color: BRAND.dim }}>›</span>
              </button>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

// Business: money snapshot strip, destination cards, renewals table.
export function DesktopBusiness({ clients, notifications, attentionFor, selectClient, onOpen }) {
  const rows = useMemo(
    () => clients.map((c) => desktopClientRow(c, attentionFor ? attentionFor(c) : null)),
    [clients, attentionFor],
  );
  const snapshot = desktopBusinessSnapshot(rows, notifications);
  const table = desktopBusinessRows(rows).filter((r) => r.attention || /due|overdue/i.test(r.payment.label || "") || (r.sessionsLeft !== null && r.sessionsLeft <= 5)).slice(0, 12);
  const th = { ...label, textAlign: "left", padding: "10px", borderBottom: `${BRAND.hairline} solid ${BRAND.line}`, whiteSpace: "nowrap" };
  const td = { padding: "10px", borderBottom: `${BRAND.hairline} solid ${BRAND.lineSoft}`, fontSize: 13, color: BRAND.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  return (
    <div data-desktop-business="true" style={{ display: "grid", gap: 14 }}>
      <div>
        <div style={pageTitle}>Business</div>
        <div style={pageSub}>Money, packages and renewals. Coaching stays in Clients.</div>
      </div>
      <StatStrip stats={[
        { label: "Clients", value: String(snapshot.clients) },
        { label: "Renew soon", value: String(snapshot.renewSoon), color: snapshot.renewSoon ? BRAND.yellow : undefined, sub: "3 sessions or less" },
        { label: "Payments due", value: String(snapshot.paymentsAttention), color: snapshot.paymentsAttention ? BRAND.red : undefined, onClick: () => onOpen("payments") },
        { label: "Sessions left", value: String(snapshot.sessionsLeftTotal), sub: "across all packages" },
        { label: "To review", value: String(snapshot.toReview) },
      ]} />
      <DestinationCards items={BUSINESS_ITEMS} onOpen={onOpen} columns={5} />
      <section style={{ ...panel, overflowX: "auto" }} aria-label="Renewals and due">
        <div style={panelHead}>
          <div><div style={title}>Renewals and due</div><div style={sub}>Who needs a money conversation first. Click to open the client.</div></div>
          <button type="button" style={linkBtn} onClick={() => onOpen("payments")}>Payments ›</button>
        </div>
        {table.length === 0 ? <div style={empty}>Nothing due. Every package and payment is healthy.</div> : (
          <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontFamily: BRAND.sans }}>
            <colgroup><col style={{ width: "28%" }} /><col style={{ width: "16%" }} /><col style={{ width: "18%" }} /><col style={{ width: "18%" }} /><col style={{ width: "20%" }} /></colgroup>
            <thead><tr><th style={th}>Client</th><th style={th}>Sessions left</th><th style={th}>Payment</th><th style={th}>Next session</th><th style={th}>Status</th></tr></thead>
            <tbody>
              {table.map((row) => (
                <tr key={row.id} className="desktop-row" tabIndex={0} onClick={() => selectClient(row.client)}
                  onKeyDown={(e) => { if (e.key === "Enter") selectClient(row.client); }} style={{ cursor: "pointer" }}>
                  <td style={td}><span style={{ display: "flex", alignItems: "center", gap: 10 }}><ClientAvatar client={row.client} size={34} mono /><span style={{ fontFamily: BRAND.display, fontWeight: 700 }}>{row.name}</span></span></td>
                  <td style={{ ...td, fontWeight: 700, color: row.sessionsLeft !== null && row.sessionsLeft <= 3 ? BRAND.yellow : BRAND.text }}>{row.sessionsLabel}</td>
                  <td style={{ ...td, color: row.payment.color, fontWeight: 600 }}>{row.payment.label}</td>
                  <td style={{ ...td, color: BRAND.muted }}>{row.nextSessionLabel}</td>
                  <td style={td}><Pill tone={row.attention?.rank === 0 ? "bad" : row.attention ? "warn" : undefined}>{row.statusLabel}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

// Resources: destination grid, not a phone list stretched wide.
export function DesktopResources({ onOpen, templatesCount = 0 }) {
  return (
    <div data-desktop-resources="true" style={{ display: "grid", gap: 14 }}>
      <div>
        <div style={pageTitle}>Resources</div>
        <div style={pageSub}>Design programs and nutrition here, save them, assign to clients. You can also design inside each client.{templatesCount ? ` ${templatesCount} program template${templatesCount === 1 ? "" : "s"} saved.` : ""}</div>
      </div>
      <DestinationCards items={RESOURCE_ITEMS} onOpen={onOpen} columns={4} />
    </div>
  );
}
