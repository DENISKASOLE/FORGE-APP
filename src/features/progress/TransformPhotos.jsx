import { useEffect, useMemo, useState } from "react";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { modalBackdrop } from "../../components/ui/modal.js";
import { uid } from "../../lib/uid.js";
import { isoDate } from "../../lib/dateUtils.js";
import { ANGLES, angleOf, groupByDate, untagged, photosOfAngle, defaultPair, weightChange, latestSet, photosDue } from "../../lib/photoGallery.js";
import { upsertSection } from "../../lib/clientData.js";
import { compressImage } from "../../lib/compressImage.js";
import { uploadClientPhoto, deleteClientPhoto, usePhotoUrl, isStoragePath } from "../../lib/storage.js";
import { showToast } from "../../components/ui/Toast.jsx";
import { confirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { CloseButton } from "../../components/ui/BubbleButton.jsx";

function PhotoImg({ photo, alt, style }) {
  const url = usePhotoUrl(photo?.image || photo?.url);
  if (!url) return null;
  return <img src={url} alt={alt} style={style} />;
}

const label = { fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, letterSpacing: "0.14em", textTransform: "uppercase" };
const fmtDate = (d) => { try { return new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" }); } catch { return d || ""; } };

// Add a set of photos: one slot per angle, any can be skipped.
function CaptureModal({ onClose, onSave }) {
  const [files, setFiles] = useState({});
  const [date, setDate] = useState(isoDate());
  const [weight, setWeight] = useState("");
  const [saving, setSaving] = useState(false);
  const urls = useMemo(() => Object.fromEntries(Object.entries(files).map(([k, f]) => [k, URL.createObjectURL(f)])), [files]);
  async function save() {
    if (!Object.keys(files).length) { showToast("Add at least one photo first.", "warn"); return; }
    setSaving(true);
    await onSave({ files, date, weight });
    setSaving(false);
  }
  return (
    <div style={modalBackdrop()}>
      <Card style={{ width: "100%", maxWidth: 460, maxHeight: "92dvh", overflow: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <div style={{ fontFamily: BRAND.display, fontSize: 20, fontWeight: 500 }}>Add photos</div>
          <CloseButton onClick={onClose} />
        </div>
        <div style={{ color: BRAND.muted, fontSize: 13, marginBottom: 12 }}>Same light, same spot, arms relaxed. Skip any angle you don't have.</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 14 }}>
          {ANGLES.map((a) => (
            <label key={a} style={{ position: "relative", display: "grid", placeItems: "center", aspectRatio: "3/4", borderRadius: 12, overflow: "hidden", cursor: "pointer", background: BRAND.card2, border: files[a] ? `${BRAND.hairline} solid ${BRAND.line}` : `2px dashed ${BRAND.line}`, color: BRAND.muted, fontSize: 12, fontWeight: 500 }}>
              {urls[a] ? <img src={urls[a]} alt={a} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : <span style={{ textAlign: "center" }}>+<br />{a}</span>}
              {urls[a] && <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,.65)", color: "#fff", padding: "3px 0", textAlign: "center", fontSize: 11 }}>{a}</span>}
              <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) setFiles((prev) => ({ ...prev, [a]: f })); }} style={{ display: "none" }} />
            </label>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Date" type="date" value={date} onChange={setDate} />
          <Field label="Weight (kg, optional)" type="number" value={weight} onChange={setWeight} />
        </div>
        <Button onClick={save} disabled={saving} style={{ width: "100%", marginTop: 12 }}>{saving ? "Uploading..." : "Save photos"}</Button>
      </Card>
    </div>
  );
}

// Full screen viewer. Swipe or use arrows to move through the same angle over time.
function Viewer({ list, index, onClose, onNavigate, onDelete, onTag }) {
  const photo = list[index];
  const [startX, setStartX] = useState(null);
  if (!photo) return null;
  const tagged = !!angleOf(photo);
  const go = (d) => { const n = index + d; if (n >= 0 && n < list.length) onNavigate(n); };
  const arrow = (side, d, ch) => (
    <button onClick={() => go(d)} aria-label={d < 0 ? "Earlier" : "Later"} style={{ position: "absolute", [side]: 10, top: "50%", transform: "translateY(-50%)", zIndex: 2, background: "rgba(0,0,0,.6)", border: "none", color: "#fff", width: 40, height: 40, borderRadius: "50%", fontSize: 20, cursor: "pointer" }}>{ch}</button>
  );
  return (
    <div style={{ ...modalBackdrop(), padding: 0 }} onTouchStart={(e) => setStartX(e.touches[0].clientX)} onTouchEnd={(e) => { if (startX !== null) { const dx = e.changedTouches[0].clientX - startX; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); } setStartX(null); }}>
      <div style={{ position: "absolute", top: 14, right: 14, zIndex: 2, display: "flex", gap: 8 }}>
        <Button variant="red" onClick={async () => { if (await confirmDialog("Delete this photo? This cannot be undone.", { danger: true, confirmLabel: "Delete" })) onDelete(photo.id); }}>Delete</Button>
        <CloseButton onClick={onClose} />
      </div>
      {index > 0 && arrow("left", -1, "‹")}
      {index < list.length - 1 && arrow("right", 1, "›")}
      <div style={{ maxWidth: 480, width: "100%", maxHeight: "92dvh", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <PhotoImg photo={photo} alt={photo.type} style={{ maxWidth: "100%", maxHeight: "68dvh", objectFit: "contain", borderRadius: 14 }} />
        <div className="glass" style={{ padding: 14, marginTop: 12, width: "100%" }}>
          <div style={{ display: "flex", justifyContent: "space-between", color: BRAND.text, fontWeight: 500 }}>
            <span>{tagged ? photo.type : "Untagged"}</span><span style={{ color: BRAND.muted, fontWeight: 400 }}>{fmtDate(photo.date)}{photo.weight ? ` · ${photo.weight} kg` : ""}</span>
          </div>
          {tagged && list.length > 1 && <div style={{ color: BRAND.dim, fontSize: 12, marginTop: 4 }}>{index + 1} of {list.length} · swipe for {photo.type.toLowerCase()} over time</div>}
          {photo.notes && <div style={{ color: BRAND.muted, fontSize: 13, marginTop: 6 }}>{photo.notes}</div>}
          {!tagged && (
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              {ANGLES.map((a) => <Button key={a} onClick={() => onTag(photo.id, a)} style={{ flex: 1 }}>{a}</Button>)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Thumb({ photo, angle, onOpen }) {
  if (!photo) return <div style={{ aspectRatio: "3/4", borderRadius: 10, border: `2px dashed ${BRAND.line}`, display: "grid", placeItems: "center", color: BRAND.dim, fontSize: 11 }}>{angle}</div>;
  return (
    <button onClick={onOpen} style={{ padding: 0, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 10, overflow: "hidden", cursor: "pointer", background: BRAND.card2, position: "relative" }}>
      <PhotoImg photo={photo} alt={angle} style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover", display: "block" }} />
      <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "linear-gradient(0deg, rgba(0,0,0,.8), transparent)", color: "#fff", fontSize: 10, fontWeight: 500, padding: "10px 6px 4px", textAlign: "left" }}>{angle}</span>
    </button>
  );
}

function PhotosTab({ rows, loose, open, openLoose }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      {rows.map((r) => (
        <div key={r.date}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, color: BRAND.text, fontWeight: 500, fontSize: 14 }}>
            <span>{fmtDate(r.date)}</span>{r.weight && <span style={{ color: BRAND.gold }}>{r.weight} kg</span>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
            {ANGLES.map((a) => <Thumb key={a} photo={r[a]} angle={a} onOpen={() => open(a, r[a].id)} />)}
          </div>
        </div>
      ))}
      {loose.length > 0 && (
        <div>
          <div style={{ ...label, marginBottom: 4 }}>Untagged · {loose.length}</div>
          <div style={{ color: BRAND.muted, fontSize: 12, marginBottom: 8 }}>Tap a photo and choose Front, Side or Back to sort it.</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
            {loose.map((p) => <Thumb key={p.id} photo={p} angle={fmtDate(p.date)} onOpen={() => openLoose(p.id)} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function CompareSide({ photo, list, onStep, title }) {
  const i = list.findIndex((p) => p.id === photo?.id);
  const btn = (d, ch) => <button onClick={() => onStep(d)} disabled={i + d < 0 || i + d >= list.length} aria-label={d < 0 ? "Earlier" : "Later"} style={{ background: "none", border: "none", color: BRAND.text, fontSize: 18, cursor: "pointer", opacity: i + d < 0 || i + d >= list.length ? 0.25 : 1 }}>{ch}</button>;
  return (
    <div>
      <div style={{ ...label, marginBottom: 6 }}>{title}</div>
      {photo ? <PhotoImg photo={photo} alt={title} style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover", borderRadius: 12, display: "block" }} /> : <div style={{ aspectRatio: "3/4", borderRadius: 12, border: `2px dashed ${BRAND.line}`, display: "grid", placeItems: "center", color: BRAND.dim, fontSize: 12 }}>No photo</div>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
        {btn(-1, "‹")}<span style={{ color: BRAND.muted, fontSize: 12 }}>{photo ? fmtDate(photo.date) : ""}</span>{btn(1, "›")}
      </div>
    </div>
  );
}

function CompareBlock({ angle, photos, scans }) {
  const list = photosOfAngle(photos, angle);
  const [pair, setPair] = useState(() => defaultPair(photos, angle));
  const [wipe, setWipe] = useState(false);
  const [pos, setPos] = useState(50);
  const a = list.find((p) => p.id === pair[0]) || null;
  const b = list.find((p) => p.id === pair[1]) || null;
  if (list.length < 2) return (
    <div><div style={{ ...label, marginBottom: 6 }}>{angle}</div><div style={{ color: BRAND.muted, fontSize: 13 }}>Add a second {angle.toLowerCase()} photo to compare.</div></div>
  );
  const step = (which, d) => { const cur = list.findIndex((p) => p.id === pair[which]); const n = list[cur + d]; if (n) setPair((prev) => which === 0 ? [n.id, prev[1]] : [prev[0], n.id]); };
  const wd = weightChange(a, b);
  const bf = bodyFatChange(scans, a, b);
  const bits = [wd !== null && `${wd > 0 ? "+" : ""}${wd} kg`, bf !== null && `${bf > 0 ? "+" : ""}${bf}% body fat`].filter(Boolean);
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ fontFamily: BRAND.display, fontSize: 18, fontWeight: 500 }}>{angle}</div>
        <button onClick={() => setWipe(!wipe)} style={{ background: "none", border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 999, color: BRAND.muted, fontSize: 11, padding: "4px 10px", cursor: "pointer" }}>{wipe ? "Side by side" : "Slider"}</button>
      </div>
      {wipe && a && b ? (
        <div style={{ position: "relative", aspectRatio: "3/4", borderRadius: 12, overflow: "hidden", maxWidth: 360, margin: "0 auto" }}>
          <PhotoImg photo={b} alt="After" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 ${100 - pos}% 0 0)` }}><PhotoImg photo={a} alt="Before" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
          <div style={{ position: "absolute", top: 0, bottom: 0, left: `${pos}%`, width: 2, background: "#fff" }} />
          <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Wipe between before and after" style={{ position: "absolute", left: 0, right: 0, bottom: 8, width: "100%" }} />
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <CompareSide title="Before" photo={a} list={list} onStep={(d) => step(0, d)} />
          <CompareSide title="After" photo={b} list={list} onStep={(d) => step(1, d)} />
        </div>
      )}
      {bits.length > 0 && <div style={{ textAlign: "center", color: BRAND.gold, fontWeight: 500, fontSize: 13, marginTop: 8 }}>{bits.join(" · ")}</div>}
    </div>
  );
}

// Body fat change between the scans nearest each photo date (only within 14 days).
function bodyFatChange(scans, a, b) {
  const rows = (scans || []).filter((s) => s?.date && Number.isFinite(parseFloat(s.bodyFat)));
  const near = (p) => {
    if (!p) return null;
    const t = new Date(p.date).getTime();
    const best = rows.map((s) => ({ s, d: Math.abs(new Date(s.date).getTime() - t) })).sort((x, y) => x.d - y.d)[0];
    return best && best.d <= 14 * 86400000 ? parseFloat(best.s.bodyFat) : null;
  };
  const x = near(a), y = near(b);
  return x === null || y === null || x === y && a?.id === b?.id ? null : Math.round((y - x) * 10) / 10;
}

// Small card for the hub: the latest front / side / back.
export function GalleryCard({ client, onOpen }) {
  const set = latestSet(client.transformPhotos);
  return (
    <button onClick={onOpen} className="glass" style={{ width: "100%", textAlign: "left", cursor: "pointer", padding: 14, border: "none" }}>
      <div style={{ display: "flex", justifyContent: "space-between", color: BRAND.text, fontWeight: 500, marginBottom: 10 }}><span>Gallery</span><span style={{ color: BRAND.dim }}>›</span></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
        {set.map((p, i) => p ? <PhotoImg key={p.id} photo={p} alt={ANGLES[i]} style={{ width: "100%", aspectRatio: "3/4", objectFit: "cover", borderRadius: 8 }} /> : <div key={i} style={{ aspectRatio: "3/4", borderRadius: 8, border: `2px dashed ${BRAND.line}`, display: "grid", placeItems: "center", color: BRAND.dim, fontSize: 11 }}>{ANGLES[i]}</div>)}
      </div>
    </button>
  );
}

export function TransformPhotos({ client, updateClient, isCoach }) {
  const [photos, setPhotos] = useState(client.transformPhotos || []);
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [tab, setTab] = useState("photos");
  const [showUpload, setShowUpload] = useState(false);
  const [viewer, setViewer] = useState(null); // { list, index }
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.from("client_data").select("data").eq("client_id", client.id).eq("section", "transformPhotos").maybeSingle();
      if (cancelled) return;
      if (error) { setLoadingPhotos(false); showToast("Photos could not load. Showing what is on this device.", "error"); return; }
      const fetched = data?.data || [];
      setPhotos(fetched);
      setLoadingPhotos(false);
      updateClient({ ...client, transformPhotos: fetched });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client.id]);

  const rows = groupByDate(photos);
  const loose = untagged(photos);
  const scans = client.bodyComposition || [];

  async function persist(next) { setPhotos(next); await upsertSection(client.id, "transformPhotos", next); updateClient({ ...client, transformPhotos: next }); }
  async function addSet({ files, date, weight }) {
    try {
      let next = photos;
      for (const a of ANGLES) {
        if (!files[a]) continue;
        const blob = await compressImage(files[a]);
        const path = await uploadClientPhoto(client.id, "transform", blob);
        next = [{ id: uid(), image: path, type: a, date, weight }, ...next];
      }
      await persist(next);
      setShowUpload(false);
    } catch (error) {
      showToast(error.message || "Couldn't upload that photo. Check your connection and try again.", "error");
    }
  }
  async function delPhoto(id) {
    const removed = photos.find((p) => p.id === id);
    await persist(photos.filter((p) => p.id !== id));
    setViewer(null);
    if (removed && isStoragePath(removed.image)) await deleteClientPhoto(removed.image);
  }
  async function tagPhoto(id, angle) {
    await persist(photos.map((p) => (p.id === id ? { ...p, type: angle } : p)));
    setViewer(null);
  }
  const open = (angle, id) => { const list = photosOfAngle(photos, angle); setViewer({ list, index: Math.max(0, list.findIndex((p) => p.id === id)) }); };
  const openLoose = (id) => { const list = loose; setViewer({ list, index: Math.max(0, list.findIndex((p) => p.id === id)) }); };
  const due = photosDue(photos, new Date());

  const pill = (key, text) => (
    <button key={key} onClick={() => setTab(key)} style={{ flex: 1, padding: "9px 0", borderRadius: 999, border: "none", cursor: "pointer", fontWeight: 500, fontSize: 14, background: tab === key ? BRAND.gold : "transparent", color: tab === key ? "#fff" : BRAND.muted }}>{text}</button>
  );

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div style={{ fontFamily: BRAND.display, fontSize: 28, fontWeight: 600, letterSpacing: "-0.01em" }}>Photos</div>
        <Button onClick={() => setShowUpload(true)}>+ Add</Button>
      </div>

      {!loadingPhotos && due && photos.length > 0 && (
        <div className="glass" style={{ padding: "10px 14px", color: BRAND.muted, fontSize: 13 }}>{isCoach ? "Photos due: nothing new in over 4 weeks." : "Time for new photos. It's been over 4 weeks."}</div>
      )}

      <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 999, background: BRAND.card2 }}>
        {pill("photos", "Photos")}{pill("compare", "Comparison")}
      </div>

      {loadingPhotos ? (
        <Skeleton />
      ) : photos.length === 0 ? (
        <Card><div style={{ color: BRAND.muted }}>{isCoach ? "No photos yet. Add the first set to start tracking visual progress." : "No photos yet. Tap + Add to log your first set."}</div></Card>
      ) : tab === "photos" ? (
        <PhotosTab rows={rows} loose={loose} open={open} openLoose={openLoose} />
      ) : (
        <div style={{ display: "grid", gap: 22 }}>
          {ANGLES.map((a) => <CompareBlock key={a} angle={a} photos={photos} scans={scans} />)}
        </div>
      )}

      {showUpload && <CaptureModal onClose={() => setShowUpload(false)} onSave={addSet} />}
      {viewer && <Viewer list={viewer.list} index={viewer.index} onClose={() => setViewer(null)} onNavigate={(i) => setViewer({ ...viewer, index: i })} onDelete={delPhoto} onTag={tagPhoto} />}
    </div>
  );
}
