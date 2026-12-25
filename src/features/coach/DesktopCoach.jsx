import { useEffect, useMemo, useRef, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { inputStyle } from "../../components/ui/Field.jsx";
import { ClientAvatar } from "../client-shell/ClientShellUI.jsx";
import { initials } from "../../lib/clientData.js";
import { openWhatsApp } from "../../lib/externalLinks.js";
import { overallAdherence } from "../progress/ProgressTab.jsx";
import { loadTodaysAgenda } from "./coachHelpers.js";
import { WhatsAppHomeCard } from "./WhatsAppMessages.jsx";
import { CoachSessionsToday } from "../sessions/SessionsScreens.jsx";
import { CoachIcon } from "../../components/ui/CoachIcon.jsx";
import { RESOURCE_ITEMS, BUSINESS_ITEMS, REVIEW_ITEMS } from "./coachNav.js";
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
  borderRadius: "var(--radius-card-v2)", overflow: "hidden", minWidth: 0,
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

function Pill({ children, tone }) {
  const color = tone === "bad" ? BRAND.red : tone === "warn" ? BRAND.yellow : BRAND.accent;
  return (
    <span style={{
      display: "inline-block", padding: "3px 9px", borderRadius: 999, fontSize: 11, fontWeight: 700,
      color, background: `color-mix(in srgb, ${color} 13%, transparent)`, whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

// ---- Top bar: client search (Ctrl/Cmd+K), date, sync, Add client ----
export function DesktopTopBar({ clients, selectClient, onAddClient, syncStatus = "online" }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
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

  return (
    <div data-desktop-topbar="true" style={{ display: "flex", alignItems: "center", gap: 14, flex: 1, minWidth: 0 }}>
      <div style={{ position: "relative", flex: "0 1 420px", minWidth: 220 }}>
        <input
          ref={inputRef}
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
          style={inputStyle({ width: "100%", minHeight: 40, paddingRight: 64 })}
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
                <ClientAvatar client={c} size={32} />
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
      <div style={{ flex: 1 }} />
      <span style={{ color: BRAND.muted, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap" }}>
        {new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
      </span>
      <span style={{ color: syncStatus === "offline" ? BRAND.yellow : syncStatus === "syncing" ? BRAND.blue : BRAND.green, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
        {syncStatus === "offline" ? "Offline" : syncStatus === "syncing" ? "Syncing" : "Synced"}
      </span>
      <Button onClick={onAddClient}>+ Add client</Button>
    </div>
  );
}

// ---- Today: sessions | needs attention | business snapshot ----
export function DesktopToday({ user, clients, notifications, attentionFor, onTile, onOpenClients, selectClient, updateClient }) {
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
  const scored = clients.map((c) => overallAdherence(c.program, c.trainingLogs)).filter((a) => a.total > 0);
  const adherence = scored.length ? Math.round(scored.reduce((s, a) => s + a.pct, 0) / scored.length) : null;
  const clientFor = (b) => clients.find((c) => c.id === b.clientId);
  const dateLabel = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div data-desktop-today="true" style={{ display: "grid", gap: 14 }}>
      <div>
        <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: BRAND.text }}>Today</div>
        <div style={sub}>{dateLabel} · {agenda ? `${sessions.length} session${sessions.length === 1 ? "" : "s"}` : "Loading sessions"} · {notifications.length} to review</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(340px,1.25fr) minmax(300px,1fr) minmax(260px,0.85fr)", gap: 14, alignItems: "start" }}>
        <section style={panel} aria-label="Today's sessions">
          <div style={panelHead}>
            <div><div style={title}>Today's sessions</div><div style={sub}>Click a session to open the client</div></div>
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
                  fontFamily: BRAND.sans, width: "100%", display: "flex", alignItems: "center", gap: 12,
                  padding: "11px 16px", background: "transparent", border: "none",
                  borderBottom: i === sessions.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`,
                  color: BRAND.text, cursor: c ? "pointer" : "default", textAlign: "left", boxSizing: "border-box",
                }}>
                <span style={{ width: 64, flexShrink: 0, color: BRAND.muted, fontSize: 12.5, fontWeight: 700 }}>{b.time || "—"}</span>
                {c ? <ClientAvatar client={c} size={36} /> : (
                  <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: "50%", background: BRAND.card2, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{initials(b.title || "?")}</span>
                )}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b.title || "Session"}</span>
                  <span style={{ display: "block", color: b.hasInjury ? BRAND.red : BRAND.muted, fontSize: 11.5, marginTop: 1 }}>
                    {b.hasInjury ? "Watch injury note" : (b.type || "Client session")}
                  </span>
                </span>
                {c && <span style={{ color: BRAND.accent, fontSize: 12, fontWeight: 700 }}>Open</span>}
              </button>
            );
          })}
        </section>

        <section style={panel} aria-label="Needs attention">
          <div style={panelHead}>
            <div><div style={title}>Needs attention</div><div style={sub}>Highest priority first</div></div>
            {notifications.length > 0 && <button type="button" style={linkBtn} onClick={() => onTile("review")}>Review ›</button>}
          </div>
          {notifications.length === 0 && <div style={empty}>Nothing needs you right now.</div>}
          {notifications.slice(0, 8).map((n, i, list) => (
            <button key={n.id} type="button" className="desktop-row" onClick={() => selectClient(n.client)}
              aria-label={`Review ${n.client.name}`}
              style={{
                fontFamily: BRAND.sans, width: "100%", display: "flex", alignItems: "center", gap: 12,
                padding: "11px 16px", background: "transparent", border: "none",
                borderBottom: i === list.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`,
                color: BRAND.text, cursor: "pointer", textAlign: "left", boxSizing: "border-box",
              }}>
              <ClientAvatar client={n.client} size={36} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.client.name}</span>
                <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5, marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.text}</span>
              </span>
              <Pill tone={n.severity === 0 ? "bad" : "warn"}>Review</Pill>
            </button>
          ))}
        </section>

        <div style={{ display: "grid", gap: 14, minWidth: 0 }}>
          <section style={panel} aria-label="Business snapshot">
            <div style={panelHead}>
              <div><div style={title}>Business snapshot</div><div style={sub}>Quiet numbers, detail in Business</div></div>
              <button type="button" style={linkBtn} onClick={() => onTile("business")}>Business ›</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 16px", padding: "14px 16px" }}>
              {[
                { label: "Clients", value: String(snapshot.clients), onClick: onOpenClients },
                { label: "Sessions today", value: agenda ? String(sessions.length) : "…", onClick: () => onTile("calendar") },
                { label: "Renew soon", value: String(snapshot.renewSoon), onClick: onOpenClients },
                { label: "Payments due", value: String(snapshot.paymentsAttention), onClick: () => onTile("business") },
                { label: "Sessions left", value: String(snapshot.sessionsLeftTotal) },
                { label: "Adherence", value: adherence != null ? `${adherence}%` : "—" },
              ].map((x) => (
                <button key={x.label} type="button" onClick={x.onClick} disabled={!x.onClick}
                  style={{ fontFamily: BRAND.sans, textAlign: "left", background: "transparent", border: "none", padding: 0, cursor: x.onClick ? "pointer" : "default", color: BRAND.text }}>
                  <div style={label}>{x.label}</div>
                  <div style={{ fontFamily: BRAND.display, fontSize: 22, fontWeight: 800, marginTop: 3 }}>{x.value}</div>
                </button>
              ))}
            </div>
          </section>
          <WhatsAppHomeCard trainerId={user.id} clients={clients} onOpen={() => onTile("whatsapp")} />
        </div>
      </div>
      <CoachSessionsToday clients={clients} updateClient={updateClient} />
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
          <div onClick={onTitleClick} style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: BRAND.text, userSelect: "none" }}>Clients</div>
          <div style={sub}>{visible.length} shown · {counts.needs} need you · {notifications.length} to review</div>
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
                background: active ? "var(--btn-bg)" : "transparent",
                color: active ? "var(--btn-ink)" : BRAND.muted,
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
              <colgroup><col style={{ width: "25%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /><col style={{ width: "16%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /><col style={{ width: "11%" }} /></colgroup>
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
                          <ClientAvatar client={row.client} size={36} />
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
                <ClientAvatar client={selected.client} size={64} />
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
const pageTitle = { fontFamily: BRAND.display, fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: BRAND.text };
function DestinationCards({ items, onOpen, columns = 3 }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0,1fr))`, gap: 12 }}>
      {items.map((t) => (
        <button key={t.key} type="button" className="desktop-row" onClick={() => onOpen(t.key)} aria-label={`Open ${t.name}`}
          style={{ fontFamily: BRAND.sans, textAlign: "left", background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: "var(--radius-card-v2)", padding: 16, cursor: "pointer", color: BRAND.text, display: "grid", gap: 10, alignContent: "start" }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: `color-mix(in srgb, ${t.color} 16%, transparent)`, display: "grid", placeItems: "center" }}>
            <CoachIcon name={t.icon} size={19} color={t.color} />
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
          <div style={label}>{s.label}</div>
          <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 800, marginTop: 3, color: s.color || BRAND.text }}>{s.value}</div>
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
        <div style={sub}>{unhandled.length ? `${unhandled.length} waiting${urgent ? ` · ${urgent} urgent` : ""} · work the queue, mark handled as you go` : "All clear. New items land here first."}</div>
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
              style={{ fontFamily: BRAND.sans, padding: "7px 14px", borderRadius: 999, cursor: "pointer", fontSize: 12.5, fontWeight: 700, background: active ? "var(--btn-bg)" : "transparent", color: active ? "var(--btn-ink)" : BRAND.muted, border: `1px solid ${active ? "transparent" : BRAND.line}` }}>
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
                <ClientAvatar client={n.client} size={38} />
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
        <div style={sub}>Money, packages and renewals. Coaching stays in Clients.</div>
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
                  <td style={td}><span style={{ display: "flex", alignItems: "center", gap: 10 }}><ClientAvatar client={row.client} size={34} /><span style={{ fontFamily: BRAND.display, fontWeight: 700 }}>{row.name}</span></span></td>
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
        <div style={sub}>Design programs and nutrition here, save them, assign to clients. You can also design inside each client.{templatesCount ? ` ${templatesCount} program template${templatesCount === 1 ? "" : "s"} saved.` : ""}</div>
      </div>
      <DestinationCards items={RESOURCE_ITEMS} onOpen={onOpen} columns={4} />
    </div>
  );
}
