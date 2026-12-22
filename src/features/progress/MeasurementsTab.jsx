import { useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Sheet, SHEET_ABOVE_DOCK } from "../../components/ui/Sheet.jsx";
import { inputStyle } from "../../components/ui/Field.jsx";
import { showToast } from "../../components/ui/Toast.jsx";
import { isoDate } from "../../lib/dateUtils.js";
import { saveMeasurementHistory, saveLatestMeasurementsSnapshot } from "../../lib/progressReports.js";
import { MEASUREMENT_INPUTS, latestMeasurementRows, customMeasurementFields, customKeyFromLabel, upsertMeasurementEntry, fmtCm, fmtDelta, num } from "../../lib/measurements.js";

// Progress > Measurements (Denis, 2026-12-16) replaces Habits:
// nobody logs steps/sleep/water. Chest, waist, stomach, arms L/R,
// hips, thighs L/R in cm, plus custom fields per client. Latest set
// with change vs previous, history below, + Log sheet prefilled with
// the latest values. Same dated entries the coach editor used
// (measurements_history), so coach and client see one record.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
const shortDate = (iso) => fmtDate(iso).replace(/ \d{4}$/, "");

const card = { background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 24, overflow: "hidden" };
const eyebrow = { fontFamily: BRAND.sans, fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" };

export function MeasurementsTab({ client, updateClient, isCoach }) {
  const [history, setHistory] = useState(() => (Array.isArray(client.measurementsHistory) ? client.measurementsHistory : []));
  const [sheet, setSheet] = useState(null); // { entry|null } editing, or {} for new
  const { latest, previous, sets, rows } = latestMeasurementRows(history);

  async function save(next) {
    await saveMeasurementHistory(client.id, next);
    // Keep the single-snapshot display in sync with the newest set.
    const newest = latestMeasurementRows(next).latest;
    if (newest) {
      const snap = Object.fromEntries(MEASUREMENT_INPUTS.map(([k]) => [k, num(newest[k])]).filter(([, v]) => v != null));
      if (Object.keys(snap).length) await saveLatestMeasurementsSnapshot(client.id, { progress: client.progress, measurements: client.measurements }, snap);
      updateClient({ ...client, measurementsHistory: next, measurements: { ...(client.measurements || {}), ...snap } });
    } else {
      updateClient({ ...client, measurementsHistory: next });
    }
    setHistory(next);
  }

  return (
    <div style={{ fontFamily: BRAND.sans, color: BRAND.text }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ ...eyebrow, color: BRAND.gold }}>Body measurements</div>
          <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", marginTop: 4 }}>
            {latest ? `Latest · ${shortDate(latest.date)}` : "Measurements"}
          </div>
        </div>
        <button type="button" onClick={() => setSheet({})} style={{ background: BRAND.gold, color: BRAND.btnInk, border: "none", borderRadius: 999, padding: "10px 16px", fontFamily: BRAND.sans, fontWeight: 700, fontSize: 14, cursor: "pointer", flexShrink: 0 }}>+ Log</button>
      </div>

      {!latest && (
        <div style={{ ...card, marginTop: 14, padding: "22px 18px", textAlign: "center" }}>
          <div style={{ fontFamily: BRAND.display, fontWeight: 700, fontSize: 16 }}>No measurements yet</div>
          <div style={{ color: BRAND.muted, fontSize: 13, lineHeight: 1.5, marginTop: 6 }}>
            {isCoach ? "Log the first set and changes will show here." : "Your coach will log these with you, or tap + Log to add the first set."}
          </div>
        </div>
      )}

      {latest && (
        <>
          <div style={{ ...card, marginTop: 14 }}>
            {rows.map((row, i) => (
              <div key={row.key} style={{ display: "flex", alignItems: "center", padding: "15px 16px", borderBottom: i === rows.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}` }}>
                <span style={{ flex: 1, minWidth: 0 }}>{row.label}{row.pair && <span style={{ color: BRAND.dim, fontSize: 12 }}> {row.pair}</span>}</span>
                <b>{row.values.map(fmtCm).join(" / ")}{row.pair ? "" : " cm"}</b>
                <span style={{ width: 72, textAlign: "right", fontWeight: row.delta < 0 ? 700 : 400, color: row.delta < 0 ? BRAND.green : BRAND.dim }}>{fmtDelta(row.delta)}</span>
              </div>
            ))}
          </div>
          <div style={{ color: BRAND.dim, fontSize: 11, marginTop: 8 }}>
            {previous ? `Change vs previous · ${shortDate(previous.date)}` : "Log another set to see changes."}
          </div>

          <div style={{ ...eyebrow, color: BRAND.dim, margin: "20px 0 8px" }}>History</div>
          <div style={card}>
            {sets.map((entry, i) => (
              <button key={entry.id || entry.date} type="button" onClick={() => setSheet({ entry })}
                style={{ display: "flex", alignItems: "center", width: "100%", boxSizing: "border-box", padding: "14px 16px", background: "transparent", border: "none", borderBottom: i === sets.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`, fontFamily: BRAND.sans, fontSize: 14, color: BRAND.text, cursor: "pointer", textAlign: "left" }}>
                <b style={{ flex: 1 }}>{fmtDate(entry.date)}</b>
                <span style={{ color: BRAND.muted }}>{num(entry.waist) != null ? `Waist ${fmtCm(num(entry.waist))}` : "Measurements"}</span>
                <span style={{ marginLeft: 12, color: BRAND.dim }}>›</span>
              </button>
            ))}
          </div>
        </>
      )}

      {sheet && (
        <LogSheet
          history={history}
          entry={sheet.entry || null}
          latest={latest}
          isCoach={isCoach}
          onClose={() => setSheet(null)}
          onSave={async (next) => { await save(next); setSheet(null); showToast("Measurements saved.", "success"); }}
        />
      )}
    </div>
  );
}

function LogSheet({ history, entry, latest, isCoach, onClose, onSave }) {
  const source = entry || latest;
  const [date, setDate] = useState(entry?.date || isoDate());
  const [values, setValues] = useState(() => Object.fromEntries(MEASUREMENT_INPUTS.map(([k]) => [k, source?.[k] ?? ""])));
  const [customDefs, setCustomDefs] = useState(() => customMeasurementFields(history));
  const [customValues, setCustomValues] = useState(() => Object.fromEntries(customMeasurementFields(history).map(({ key }) => [key, source?.customValues?.[key] ?? ""])));
  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);

  function addCustom() {
    const label = newLabel.trim();
    if (!label) return;
    const key = customKeyFromLabel(label, customDefs.map((d) => d.key));
    setCustomDefs((d) => [...d, { key, label }]);
    setCustomValues((v) => ({ ...v, [key]: "" }));
    setNewLabel("");
    setAdding(false);
  }

  async function submit() {
    const next = upsertMeasurementEntry(history, {
      id: entry?.id,
      date,
      values,
      customLabels: Object.fromEntries(customDefs.map((d) => [d.key, d.label])),
      customValues,
    });
    if (!date || !next) { showToast("Pick a date and fill in at least one measurement.", "warn"); return; }
    setSaving(true);
    try { await onSave(next); } finally { setSaving(false); }
  }

  const field = (label, value, onChange) => (
    <label key={label} style={{ display: "block" }}>
      <div style={{ fontSize: 12, color: BRAND.muted, marginBottom: 6 }}>{label}</div>
      <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder="—" style={inputStyle()} />
    </label>
  );

  return (
    <Sheet title={entry ? "Measurements" : "Log measurements"} onClose={onClose} sidePanel={!!isCoach} maxWidth={560} bottomOffset={isCoach ? "0px" : SHEET_ABOVE_DOCK}>
      <div style={{ fontFamily: BRAND.sans }}>
        <label style={{ display: "block" }}>
          <div style={{ fontSize: 12, color: BRAND.muted, marginBottom: 6 }}>Date · cm</div>
          <input type="date" value={date} max={isoDate()} onChange={(e) => setDate(e.target.value)} style={inputStyle()} />
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 14 }}>
          {MEASUREMENT_INPUTS.map(([k, label]) => field(label, values[k], (v) => setValues((s) => ({ ...s, [k]: v }))))}
          {customDefs.map(({ key, label }) => field(label, customValues[key] ?? "", (v) => setCustomValues((s) => ({ ...s, [key]: v }))))}
        </div>
        {adding ? (
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Measurement name" autoFocus style={inputStyle({ flex: 1 })} />
            <button type="button" onClick={addCustom} style={{ background: BRAND.gold, color: BRAND.btnInk, border: "none", borderRadius: 999, padding: "0 18px", fontFamily: BRAND.sans, fontWeight: 700, cursor: "pointer" }}>Add</button>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} style={{ display: "block", margin: "14px auto 0", background: "none", border: "none", color: BRAND.gold, fontFamily: BRAND.sans, fontWeight: 700, fontSize: 14, cursor: "pointer" }}>+ Add measurement</button>
        )}
        <button type="button" onClick={submit} disabled={saving} style={{ display: "block", width: "100%", marginTop: 14, background: BRAND.gold, color: BRAND.btnInk, border: "none", borderRadius: 999, padding: 13, fontFamily: BRAND.sans, fontWeight: 700, fontSize: 15, cursor: saving ? "wait" : "pointer", opacity: saving ? 0.7 : 1 }}>
          {saving ? "Saving..." : "Save measurements"}
        </button>
      </div>
    </Sheet>
  );
}
