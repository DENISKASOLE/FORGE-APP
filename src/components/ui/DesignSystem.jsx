import { BRAND } from "../../theme/tokens.js";
import { clampPct, chartPoints, pointsToPath } from "./designMath.js";
import { haptic } from "../../lib/haptics.js";
import { HapticTap } from "./HapticTap.jsx";
import { useDragBubble } from "../../lib/dragBubble.js";

// Forge design system v2 (Dec 2026) - the mockup language Denis approved:
// deep-teal gradient hero with one huge Sora number, white cards on cream,
// coloured bucket bars, KPI tiles, insight cards. Shared by every screen
// as the whole-app redesign rolls out phase by phase. Colours come from
// theme.css tokens so Light/Dark both work; the hero stays deep teal in
// both modes.

// ---------- hero ----------
export function HeroCard({ eyebrow, value, support, stats = [], onClick, style = {} }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      style={{
        fontFamily: BRAND.sans, textAlign: "left", width: "100%", boxSizing: "border-box",
        background: "var(--hero-teal)", color: "var(--hero-ink, #fff)", border: "var(--hairline) solid var(--hero-line, transparent)",
        borderRadius: "var(--radius-hero)", padding: 18, cursor: onClick ? "pointer" : "default",
        boxShadow: "var(--hero-shadow, 0 16px 36px -16px rgba(10,71,68,.55))", ...style,
      }}
    >
      {eyebrow && (
        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.13em", textTransform: "uppercase", color: "var(--hero-eyebrow, var(--gold))" }}>{eyebrow}</div>
      )}
      <div style={{ fontFamily: BRAND.display, fontSize: 36, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1.08, margin: "7px 0 3px", fontVariantNumeric: "tabular-nums" }}>{value}</div>
      {support && <div style={{ color: "var(--hero-support)", fontSize: 11.5, lineHeight: 1.5 }}>{support}</div>}
      {stats.length > 0 && (
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          {stats.slice(0, 3).map((s) => (
            <div key={s.label} style={{ flex: 1, minWidth: 0, background: "var(--hero-stat, rgba(255,255,255,.11))", borderRadius: 13, padding: 9 }}>
              <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--hero-support)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.label}</div>
              <div style={{ fontFamily: BRAND.display, fontSize: 15, fontWeight: 700, marginTop: 3, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}
    </Tag>
  );
}

// ---------- segmented control ----------
export function SegmentedControl({ options, value, onChange, style = {} }) {
  const activeIndex = Math.max(0, options.findIndex((o) => (typeof o === "string" ? o : o.key) === value));
  const keyAt = (i) => (typeof options[i] === "string" ? options[i] : options[i].key);
  // Same press-and-slide glass bubble as the bottom nav.
  const { drag, highlightIndex, bubblePos, handlers } = useDragBubble({
    count: options.length,
    activeIndex,
    padding: 3,
    onSelect: (i) => onChange?.(keyAt(i)),
  });
  return (
    <div role="tablist" className="liquid-seg" data-seg-dragging={drag ? "true" : undefined} {...handlers} style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTapHighlightColor: "transparent", ...style }}>
      <div aria-hidden="true" data-seg-bubble="true" className="liquid-seg-bubble liquid-teal" style={{ "--seg-count": options.length, transform: `translateX(${bubblePos * 100}%)${drag ? " scale(1.05)" : ""}`, transition: drag ? "none" : undefined }} />
      {options.map((o, i) => {
        const key = typeof o === "string" ? o : o.key;
        const label = typeof o === "string" ? o : o.label;
        const active = i === highlightIndex;
        return (
          <button
            key={key}
            role="tab"
            aria-selected={key === value}
            onClick={() => { if (!active) haptic("tap"); onChange?.(key); }}
            style={{
              position: "relative", zIndex: 1,
              fontFamily: BRAND.sans, flex: 1, minWidth: 0, textAlign: "center", padding: "12px 2px", minHeight: 44, border: "none",
              borderRadius: 999, fontSize: 11, fontWeight: 800, cursor: "pointer",
              background: "transparent",
              color: active ? "#fff" : BRAND.muted, transition: "color .2s ease",
            }}
          >
            {label}
            <HapticTap />
          </button>
        );
      })}
    </div>
  );
}

// ---------- section card ----------
export function SectionCard({ title, sub, pill, children, style = {} }) {
  return (
    <div style={{ background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: "var(--radius-card-v2)", padding: 15, boxSizing: "border-box", minWidth: 0, ...style }}>
      {(title || pill) && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            {title && <h2 style={{ margin: 0, fontFamily: BRAND.display, fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em", color: BRAND.text }}>{title}</h2>}
            {sub && <div style={{ color: BRAND.muted, fontSize: 11, lineHeight: 1.45, marginTop: 3 }}>{sub}</div>}
          </div>
          {pill && <span style={{ background: "var(--pill-bg, var(--green-bg))", color: "var(--accent)", borderRadius: 999, padding: "5px 8px", fontSize: 10, fontWeight: 800, whiteSpace: "nowrap" }}>{pill}</span>}
        </div>
      )}
      {children}
    </div>
  );
}

// ---------- list row ----------
export function ListRow({ icon, iconBg, iconColor, title, sub, value, valueColor, onClick, last = false }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      style={{
        fontFamily: BRAND.sans, width: "100%", boxSizing: "border-box", textAlign: "left",
        display: "flex", alignItems: "center", gap: 10, padding: "10px 0", minHeight: 44,
        background: "transparent", border: "none",
        borderBottom: last ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`,
        cursor: onClick ? "pointer" : "default",
      }}
    >
      {icon != null && (
        <span style={{ width: 34, height: 34, borderRadius: 11, display: "grid", placeItems: "center", flexShrink: 0, fontSize: 13, fontWeight: 800, background: iconBg || "var(--icon-tile-bg, var(--green-bg))", color: iconColor || "var(--accent)" }}>{icon}</span>
      )}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: BRAND.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
        {sub && <span style={{ display: "block", color: BRAND.dim, fontSize: 10.5, fontWeight: 600, marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</span>}
      </span>
      {value != null && (
        <strong style={{ fontFamily: BRAND.display, fontSize: 13, fontWeight: 700, color: valueColor || BRAND.text, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{value}</strong>
      )}
    </Tag>
  );
}

// ---------- KPI tiles ----------
export function KpiTile({ label, value, delta, deltaTone = "good", onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      style={{
        fontFamily: BRAND.sans, textAlign: "left", minWidth: 0, boxSizing: "border-box",
        background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`,
        borderRadius: "var(--radius-card-v2)", padding: 12, cursor: onClick ? "pointer" : "default",
      }}
    >
      <span style={{ display: "block", fontSize: 9.5, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: BRAND.dim, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
      <span style={{ display: "block", fontFamily: BRAND.display, fontSize: 19, fontWeight: 700, letterSpacing: "-0.03em", color: BRAND.text, margin: "4px 0 2px", fontVariantNumeric: "tabular-nums" }}>{value}</span>
      {delta && <span style={{ display: "block", fontSize: 10.5, fontWeight: 700, color: deltaTone === "warn" ? BRAND.red : BRAND.green }}>{delta}</span>}
    </Tag>
  );
}

export function KpiRow({ items, columns }) {
  const cols = columns || Math.min(items.length, 4) || 1;
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`, gap: 7 }}>
      {items.map((it) => <KpiTile key={it.label} {...it} />)}
    </div>
  );
}

// ---------- bars ----------
export function ProgressBar({ value, max = 100, color = "var(--accent)", track = "var(--chip)", height = 10, style = {} }) {
  return (
    <div style={{ height, background: track, borderRadius: 999, overflow: "hidden", ...style }}>
      <div style={{ height: "100%", width: `${clampPct(value, max)}%`, background: color, borderRadius: 999, transition: "width .3s ease" }} />
    </div>
  );
}

// rows: [{label, value, display, color}] - bar length relative to the largest
export function BucketBars({ rows }) {
  const max = Math.max(0, ...rows.map((r) => (Number.isFinite(r.value) ? r.value : 0)));
  return (
    <div style={{ display: "grid", gap: 7, marginTop: 12 }}>
      {rows.map((r) => (
        <div key={r.label} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 700 }}>
          <span style={{ width: 96, color: BRAND.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.label}</span>
          <ProgressBar value={r.value} max={max} color={r.color} style={{ flex: 1 }} />
          <b style={{ fontFamily: BRAND.display, fontSize: 12, color: BRAND.text, fontVariantNumeric: "tabular-nums" }}>{r.display ?? r.value}</b>
        </div>
      ))}
    </div>
  );
}

// ---------- pace / trend chart ----------
// values: actual series; pace: optional dashed comparison series (same length)
export function PaceChart({ values, pace, height = 110, label }) {
  const width = 320;
  // Shared domain so actual vs pace endpoints are honestly comparable.
  const all = [...(values || []), ...(pace || [])].filter((v) => Number.isFinite(v));
  const domain = all.length ? { min: Math.min(0, ...all), max: Math.max(...all) } : null;
  const pts = chartPoints(values, width, height, 12, domain);
  const pacePts = pace ? chartPoints(pace, width, height, 12, domain) : [];
  const last = pts[pts.length - 1];
  if (!pts.length) return null;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "auto", display: "block", marginTop: 8 }} role="img" aria-label={label || "Trend chart"}>
      <g stroke="var(--line-soft)">
        <path d={`M10 ${height * 0.23}H${width - 10}`} />
        <path d={`M10 ${height * 0.53}H${width - 10}`} />
        <path d={`M10 ${height * 0.83}H${width - 10}`} />
      </g>
      {pacePts.length > 1 && <path d={pointsToPath(pacePts)} fill="none" stroke="var(--line-strong)" strokeWidth="3" strokeDasharray="5 6" strokeLinecap="round" />}
      <path d={pointsToPath(pts)} fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {last && <circle cx={last.x} cy={last.y} r="6" fill="var(--gold)" stroke="var(--accent)" strokeWidth="3" />}
    </svg>
  );
}

// ---------- insight ----------
export function InsightCard({ lead = "Insight:", children, style = {} }) {
  return (
    <div style={{ background: "var(--insight-bg)", border: `${BRAND.hairline} solid var(--insight-border)`, borderRadius: 17, padding: 13, fontSize: 11.5, lineHeight: 1.55, color: BRAND.text, ...style }}>
      <b style={{ fontFamily: BRAND.display }}>{lead}</b> {children}
    </div>
  );
}

// ---------- empty state ----------
// One quiet pattern for "nothing here yet": Sora title, one support line,
// optional action. Screens pass real copy; no invented data.
export function EmptyState({ title, sub, action, style = {} }) {
  return (
    <div style={{ background: BRAND.card, border: `${BRAND.hairline} dashed var(--line-strong)`, borderRadius: "var(--radius-card-v2)", padding: "22px 18px", textAlign: "center", boxSizing: "border-box", ...style }}>
      <h2 style={{ margin: 0, fontFamily: BRAND.display, fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em", color: BRAND.text }}>{title}</h2>
      {sub && <div style={{ color: BRAND.muted, fontSize: 12, lineHeight: 1.55, marginTop: 5 }}>{sub}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}
