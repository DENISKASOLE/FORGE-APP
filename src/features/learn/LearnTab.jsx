import { useEffect, useRef, useState } from "react";
import { showToast } from "../../components/ui/Toast.jsx";
import { EmptyState } from "../../components/ui/DesignSystem.jsx";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { useCoachLayout } from "../../lib/browser.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { inputStyle } from "../../components/ui/Field.jsx";
import { uid } from "../../lib/uid.js";
import { isoDate } from "../../lib/dateUtils.js";
import { upsertTrainerData } from "../../lib/clientData.js";
import { confirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { BackButton } from "../../components/ui/BubbleButton.jsx";

async function loadArticles(trainerId) {
  if (!trainerId) return [];
  const { data, error } = await supabase.from("trainer_data").select("data").eq("trainer_id", trainerId).eq("section", "articles").maybeSingle();
  if (error) throw error;
  return data?.data?.articles || [];
}

export const DEFAULT_ARTICLES = [
  { id: "seed1", cat: "Training", title: "Progressive overload beats chasing soreness", read: "4 min", date: "Starter", body: "Soreness tells you a movement was unfamiliar, not that it was effective.\n\nThe real driver of progress is doing a little more over time: more weight, more reps, or cleaner execution. Each week, aim to beat one number from last week, even by a single rep." },
  { id: "seed2", cat: "Nutrition", title: "Protein: how much you actually need", read: "3 min", date: "Starter", body: "For most people training hard, 1.6 to 2.2g per kg of bodyweight per day covers it.\n\nSpread it across three to four meals. Whole foods first; a shake is a top-up, not a foundation." },
  { id: "seed3", cat: "Recovery", title: "Sleep is your best recovery tool", read: "3 min", date: "Starter", body: "You cannot out-train poor sleep.\n\nUnder six hours and strength, appetite, and mood all take a hit. Aim for seven to nine, keep a consistent wake time, and cut screens before bed." },
  { id: "seed4", cat: "Mindset", title: "Consistency beats intensity", read: "2 min", date: "Starter", body: "The best programme is the one you actually follow.\n\nThree solid sessions every week for a year will out-build a perfect plan you abandon in a month. Show up, log it, repeat." },
];
const ART_ICON = { Training: "Train", Nutrition: "Eat", Mindset: "Mind", Recovery: "Rest" };
const ART_COLOR = { Training: BRAND.orange, Nutrition: BRAND.green, Mindset: BRAND.violet, Recovery: BRAND.blue };

export function CoachContentScreen({ user, onBack }) {
  const coachLayout = useCoachLayout();
  const cats = ["Training", "Nutrition", "Mindset", "Recovery"];
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [cat, setCat] = useState("Training");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState(null);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => { loadArticles(user.id).then((a) => { setArticles(a); setLoading(false); }).catch(() => { setLoadError(true); setLoading(false); }); }, [user.id]);
  async function persist(next) { setArticles(next); await upsertTrainerData(user.id, "articles", { articles: next }); }
  async function publish() {
    if (!title.trim()) { showToast("Add a title first.", "warn"); return; }
    if (loadError) { showToast("Articles did not load. Reload before publishing so nothing is overwritten.", "error"); return; }
    setSaving(true);
    const mins = Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200)) + " min";
    const next = editId
      ? articles.map((a) => (a.id === editId ? { ...a, title: title.trim(), cat, body, read: mins } : a))
      : [{ id: uid(), title: title.trim(), cat, body, read: mins, date: isoDate(), isNew: true }, ...articles];
    await persist(next);
    setTitle(""); setBody(""); setCat("Training"); setEditId(null); setSaving(false);
  }
  function edit(a) { setEditId(a.id); setTitle(a.title); setCat(a.cat); setBody(a.body || ""); }
  async function remove(id) { if (!await confirmDialog("Delete this article?", { danger: true, confirmLabel: "Delete" })) return; await persist(articles.filter((a) => a.id !== id)); }
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <BackButton onClick={onBack} style={{ justifySelf: "start" }} />
      <div>
        <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em" }}>Forge Academy</div>
        <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text }}>{editId ? "Edit article" : "Write an article"}</div>
      </div>
      <Card style={{ display: "grid", gap: 10 }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" style={inputStyle()} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {cats.map((c) => {
            const selected = cat === c;
            return <button key={c} onClick={() => setCat(c)} style={{ fontFamily: BRAND.sans, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.1em", color: selected ? "var(--btn-ink)" : BRAND.muted, background: selected ? "var(--btn-bg)" : BRAND.card2, border: `${BRAND.hairline} solid ${selected ? "transparent" : BRAND.line}`, borderRadius: 999, padding: "8px 12px", cursor: "pointer" }}>{c}</button>;
          })}
        </div>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your article. Every client sees this in their Learn tab." style={inputStyle({ minHeight: 150, resize: "vertical" })} />
        <div style={{ display: "flex", gap: 8 }}>
          <Button onClick={publish} disabled={saving} style={{ flex: 1 }}>{saving ? "Publishing..." : editId ? "Update article" : "Publish to all clients"}</Button>
          {editId && <Button variant="dark" onClick={() => { setEditId(null); setTitle(""); setBody(""); }}>Cancel</Button>}
        </div>
      </Card>
      <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em" }}>Published ({articles.length})</div>
      {loading && <Skeleton />}
      {loadError && <EmptyState title="Articles could not load" sub="Nothing was changed. Reload before publishing." />}
      {!loading && !loadError && articles.length === 0 && <EmptyState title="No articles yet" sub="Write your first one above." />}
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: coachLayout === "phone" ? "minmax(0,1fr)" : "repeat(auto-fit,minmax(320px,1fr))", alignItems: "start" }}>
      {articles.map((a) => (
        <Card key={a.id} flat style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.title}</div>
            <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, marginTop: 3 }}>{a.cat} · {a.date}</div>
          </div>
          <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
            <Button variant="dark" onClick={() => edit(a)}>Edit</Button>
            <Button variant="red" onClick={() => remove(a.id)}>x</Button>
          </div>
        </Card>
      ))}
      </div>
    </div>
  );
}

export function LearnTab({ client }) {
  const cats = ["All", "Training", "Nutrition", "Mindset", "Recovery"];
  const [articles, setArticles] = useState(null);
  const [cat, setCat] = useState("All");
  const [open, setOpen] = useState(null);
  useEffect(() => { loadArticles(client.trainer_id).then(setArticles).catch(() => setArticles([])); }, [client.trainer_id]);
  const header = (
    <div>
      <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em" }}>Forge Academy</div>
      <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text }}>Learn</div>
    </div>
  );
  if (open) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <Card>
          <BackButton onClick={() => setOpen(null)} />
          <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em", marginTop: 14 }}>{open.cat} · {open.read} read</div>
          <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 500, letterSpacing: "-0.01em", marginTop: 8, lineHeight: 1.25, color: BRAND.text }}>{open.title}</div>
          <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, marginTop: 6 }}>The Forge Method · {open.date}</div>
          <div style={{ fontFamily: BRAND.sans, color: BRAND.text, fontSize: 14, lineHeight: 1.6, marginTop: 16, whiteSpace: "pre-line", fontWeight: 400 }}>{open.body}</div>
        </Card>
      </div>
    );
  }
  if (articles === null) return <div style={{ display: "grid", gap: 12 }}>{header}<Skeleton /></div>;
  const src = articles;
  const list = cat === "All" ? src : src.filter((a) => a.cat === cat);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {header}
      <>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2, WebkitOverflowScrolling: "touch", overscrollBehaviorX: "contain", scrollbarWidth: "none", scrollSnapType: "x proximity" }}>
          {cats.map((c) => {
            const selected = cat === c;
            return <button key={c} onClick={() => setCat(c)} style={{ fontFamily: BRAND.sans, whiteSpace: "nowrap", fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.1em", color: selected ? "var(--btn-ink)" : BRAND.muted, background: selected ? "var(--btn-bg)" : BRAND.card2, border: `${BRAND.hairline} solid ${selected ? "transparent" : BRAND.line}`, borderRadius: 999, padding: "8px 13px", cursor: "pointer" }}>{c}</button>;
          })}
        </div>
        {list.map((a) => (
          <Card key={a.id} flat onClick={() => setOpen(a)} style={{ cursor: "pointer" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em" }}>{a.cat}</div>
              {a.isNew && <span style={{ fontFamily: BRAND.sans, fontSize: 9, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.08em", color: BRAND.blue, background: BRAND.blueBg, borderRadius: 999, padding: "3px 8px" }}>New</span>}
            </div>
            <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 16, marginTop: 8, lineHeight: 1.25, color: BRAND.text }}>{a.title}</div>
            <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, marginTop: 8 }}>{a.read} read · {a.date}</div>
          </Card>
        ))}
        {list.length === 0 && <EmptyState title="Nothing here yet" sub="Coach Denis will publish articles here." />}
      </>
    </div>
  );
}

export function HomeLearnStrip({ client, goTo }) {
  const [arts, setArts] = useState([]);
  const ref = useRef(null);
  useEffect(() => { loadArticles(client.trainer_id).then((a) => setArts(a || [])); }, [client.trainer_id]);
  const list = arts;
  useEffect(() => {
    if (list.length < 2) return;
    const el = ref.current; if (!el) return;
    const id = setInterval(() => { if (!el) return; if (el.scrollLeft >= el.scrollWidth - el.clientWidth - 1) el.scrollLeft = 0; else el.scrollLeft += 1; }, 30);
    return () => clearInterval(id);
  }, [arts]);
  return (
    <div style={{ minWidth: 0, width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, letterSpacing: "0.14em", textTransform: "uppercase" }}>Learn</div>
        {goTo && <button onClick={() => goTo("learn")} style={{ fontFamily: BRAND.sans, background: "none", border: "none", color: BRAND.blue, fontWeight: 500, fontSize: 11, cursor: "pointer", textTransform: "uppercase", letterSpacing: "0.08em" }}>See all ›</button>}
      </div>
      <div ref={ref} style={{ display: "flex", gap: 10, overflowX: "auto", scrollbarWidth: "none", paddingBottom: 2, minWidth: 0, width: "100%", WebkitOverflowScrolling: "touch", overscrollBehaviorX: "contain", scrollSnapType: "x proximity" }}>
        {list.map((a) => {
          const color = ART_COLOR[a.cat] || BRAND.gold;
          return (
          <div key={a.id} role="button" tabIndex={0} aria-label={`Open article ${a.title || ""}`} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); goTo && goTo("learn"); } }} onClick={() => goTo && goTo("learn")} style={{ flex: "0 0 210px", cursor: "pointer", borderRadius: BRAND.radiusCard, overflow: "hidden", border: `${BRAND.hairline} solid ${BRAND.line}`, background: BRAND.card }}>
            <div style={{ height: 96, background: `linear-gradient(140deg, ${color} 0%, color-mix(in srgb, ${color} 55%, black) 100%)`, display: "grid", placeItems: "center", position: "relative" }}>
              <span style={{ fontSize: 30 }}>{ART_ICON[a.cat] || ""}</span>
              <div style={{ position: "absolute", top: 8, left: 8, fontFamily: BRAND.sans, fontSize: 8, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.08em", color: "#0A0A0A", background: "#FFFFFF", borderRadius: 6, padding: "3px 7px" }}>{a.cat}</div>
            </div>
            <div style={{ padding: 11 }}>
              <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 13, lineHeight: 1.25, color: BRAND.text, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{a.title}</div>
              <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 10, fontWeight: 500, marginTop: 6, textTransform: "uppercase" }}>{a.read} read</div>
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}
