import { useEffect, useRef, useState } from "react";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Mini } from "../../components/ui/Mini.jsx";
import { modalBackdrop } from "../../components/ui/modal.js";
import { Sheet, SHEET_ABOVE_DOCK } from "../../components/ui/Sheet.jsx";
import { SettingsGroup, SettingsRow } from "../../components/ui/SettingsList.jsx";
import { GOAL_OPTIONS, CLIENT_COLORS } from "../../lib/constants.js";
import { CLIENT_TYPE_OPTIONS, CHECKIN_DAYS, REVIEW_RHYTHMS, applyClientType, emptyClientSetup } from "../../lib/clientTypes.js";
import { ageFromBirthday, initials, emptyProfile, upsertSection } from "../../lib/clientData.js";
import { SEX_OPTIONS, EXPERIENCE_OPTIONS, INJURY_AREAS, ALLERGY_ITEMS, injuriesSummary, allergiesSummary, emergencySummary, dobLabel } from "../../lib/profileFields.js";
import { updateClientRow } from "../../lib/cache.js";
import { compressImage } from "../../lib/compressImage.js";
import { uploadClientPhoto, deleteClientPhoto, usePhotoUrl, isStoragePath } from "../../lib/storage.js";
import { showToast } from "../../components/ui/Toast.jsx";
import { HealthScreeningSection } from "../screening/HealthScreeningSection.jsx";
import { inkOn } from "../../lib/colorUtils.js";
import { CloseButton } from "../../components/ui/BubbleButton.jsx";

// Client profile (Denis, 2026-12-16): photo and name on top, no goal
// chips up there - the goal lives in Coaching and can be changed any
// time, and the coach side reads the same profile, so a changed goal
// is what the coach sees. Grouped rows, tap to edit in a sheet:
// Profile (name, sex, height, date of birth), Coaching (goal,
// training experience, injuries, food allergies), Contact (phone,
// emergency contact), then Health screening with the signed PAR-Q.

function TrialLinkModal({ client, onClose, onLinked }) {
  const [trials, setTrials] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("trainer_data").select("data").eq("trainer_id", client.trainer_id).eq("section", "trials").maybeSingle();
      setTrials((data?.data?.trials || []).filter((t) => !t.convertedClientId || t.convertedClientId === client.id));
      setLoading(false);
    })();
  }, [client.trainer_id]);
  async function link(trial) {
    await upsertSection(client.id, "trial", trial);
    onLinked(trial);
  }
  return (
    <div style={modalBackdrop()}>
      <Card style={{ width: "100%", maxWidth: 560, maxHeight: "80dvh", overflow: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div style={{ fontFamily: BRAND.display, fontSize: 18, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text }}>Link a saved trial</div>
          <CloseButton onClick={onClose} />
        </div>
        {loading && <Skeleton rows={2} />}
        {!loading && trials.length === 0 && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13, lineHeight: 1.6 }}>No unlinked trials found. Trials are matched by name, check the Trials tab.</div>}
        {trials.map((t) => (
          <button key={t.id} onClick={() => link(t)} style={{ display: "block", width: "100%", textAlign: "left", background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusControl, padding: 12, marginBottom: 8, cursor: "pointer", color: BRAND.text, fontFamily: BRAND.sans }}>
            <div style={{ fontWeight: 500, fontSize: 14 }}>{t.name}</div>
            <div style={{ color: BRAND.muted, fontSize: 12, marginTop: 2 }}>{t.phone} &middot; {t.email}</div>
          </button>
        ))}
      </Card>
    </div>
  );
}

const saveBtnStyle = { width: "100%", background: BRAND.btnBg, border: "none", borderRadius: 999, padding: 13, fontFamily: BRAND.sans, fontSize: 14, fontWeight: 700, color: BRAND.btnInk, cursor: "pointer", marginTop: 16 };
const subStyle = { fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12.5, fontWeight: 500, marginTop: -6, marginBottom: 14, lineHeight: 1.5 };

function Chip({ label, active, onClick }) {
  return (
    <button onClick={onClick} style={{ fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${active ? "transparent" : BRAND.line}`, background: active ? BRAND.btnBg : BRAND.card2, color: active ? BRAND.btnInk : BRAND.text, borderRadius: 999, padding: "10px 14px", minHeight: 40, fontWeight: 600, fontSize: 12.5, cursor: "pointer" }}>
      {label}{active ? " " : ""}
    </button>
  );
}

function NoneOrSome({ none, onChange }) {
  return (
    <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
      {[["None", true], ["I have some", false]].map(([label, value]) => {
        const active = none === value;
        return (
          <button key={label} onClick={() => onChange(value)} style={{ flex: 1, fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${active ? "transparent" : BRAND.line}`, background: active ? BRAND.btnBg : BRAND.card2, color: active ? BRAND.btnInk : BRAND.text, borderRadius: 999, padding: 11, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>{label}</button>
        );
      })}
    </div>
  );
}

export function ProfileTab({ client, updateClient, isCoach = true, wide = false }) {
  const [profile, setProfile] = useState({ ...emptyProfile(), ...(client.profile || {}) });
  const [name, setName] = useState(client.name || "");
  const [phone, setPhone] = useState(client.phone || "");
  const [email, setEmail] = useState(client.email || "");
  const [weight, setWeight] = useState(client.weight || "");
  const [editing, setEditing] = useState(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showTrialLink, setShowTrialLink] = useState(false);
  const [trialData, setTrialData] = useState(client.trialData || null);
  const fileRef = useRef(null);
  const currentColor = profile.color || client.color || BRAND.dim;
  const age = ageFromBirthday(profile.birthday);
  const photoUrl = usePhotoUrl(profile.photo || client.photo);

  async function persist(nextProfile, { nextName = name, nextPhone = phone, nextEmail = email, nextWeight = weight } = {}) {
    const cleanName = nextName.trim() || client.name;
    const cleanEmail = String(nextEmail || "").trim().toLowerCase();
    setProfile(nextProfile); setName(cleanName); setPhone(nextPhone); setEmail(cleanEmail); setWeight(nextWeight);
    const r1 = await upsertSection(client.id, "profile", nextProfile);
    const r2 = await updateClientRow(client.id, { name: cleanName, phone: nextPhone, email: cleanEmail, weight_kg: Number(nextWeight || 0) });
    if (r1?.error || r2?.error) showToast((r1?.error || r2?.error)?.message || "Couldn't save - check your connection. It'll keep this on the device and retry.", "error");
    updateClient({
      ...client, profile: nextProfile, name: cleanName, phone: nextPhone, email: cleanEmail,
      weight: Number(nextWeight || 0), age: ageFromBirthday(nextProfile.birthday) ?? client.age,
      photo: nextProfile.photo || client.photo, color: nextProfile.color || client.color,
      goals: nextProfile.goals, goal: nextProfile.goals?.[0] || client.goal,
      clientType: nextProfile.clientType || client.clientType, accessMode: nextProfile.accessMode || "coach-led", notes: nextProfile.notes,
    });
  }
  const setAndSave = (patch) => persist({ ...profile, ...patch });

  async function pickPhoto(file) {
    if (!file) return;
    try {
      const blob = await compressImage(file);
      const previousPhoto = profile.photo;
      const path = await uploadClientPhoto(client.id, "profile", blob);
      await setAndSave({ photo: path });
      if (isStoragePath(previousPhoto)) await deleteClientPhoto(previousPhoto);
    } catch (error) {
      showToast(error.message || "Couldn't upload that photo. Check your connection and try again.", "error");
    }
  }

  const rowValue = (v) => v || "Add";
  // Long values (goal, injuries, allergies, emergency) truncate on one
  // line instead of squeezing the row title into a column.
  const rowRight = (v) => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, maxWidth: "56%", flexShrink: 0 }}>
      <span style={{ fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 600, color: BRAND.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{rowValue(v)}</span>
      <span style={{ color: BRAND.dim, fontSize: 17, lineHeight: 1 }}>›</span>
    </span>
  );

  return (
    <div style={wide && isCoach ? { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, alignItems: "start" } : { display: "flex", flexDirection: "column", gap: 14 }}>
      {/* No "Client profile" title (Denis, 2026-12-16): being here
          already says it. Back chevron comes from the shell. */}
      <div style={{ display: "flex", gap: 16, alignItems: "center", gridColumn: wide && isCoach ? "1 / -1" : undefined }}>
        <button type="button" onClick={() => fileRef.current?.click()} title="Tap to change profile picture" style={{ width: 84, height: 84, borderRadius: 28, background: currentColor, overflow: "hidden", display: "grid", placeItems: "center", color: inkOn(currentColor), fontFamily: BRAND.display, fontWeight: 700, fontSize: 24, border: `${BRAND.hairline} solid ${BRAND.line}`, cursor: "pointer", padding: 0, flexShrink: 0 }}>
          {photoUrl ? <img src={photoUrl} alt="client" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(client.name || client.avatar)}
        </button>
        <input ref={fileRef} type="file" accept="image/*" onChange={(e) => pickPhoto(e.target.files?.[0])} style={{ display: "none" }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <button onClick={() => setEditing("name")} style={{ fontFamily: BRAND.display, background: "none", border: "none", padding: 0, color: BRAND.text, fontWeight: 700, fontSize: 23, letterSpacing: "-0.01em", cursor: "pointer", textAlign: "left" }}>{name || client.name} <span style={{ fontSize: 13, color: BRAND.dim }}>Edit</span></button>
          <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12.5, fontWeight: 500, marginTop: 4 }}>Tap the photo to change it. Tap the name to edit.</div>
        </div>
      </div>

      <SettingsGroup label="Profile">
        <SettingsRow title="Name" value={rowValue(name)} onClick={() => setEditing("name")} />
        <SettingsRow title="Sex" value={rowValue(profile.sex)} onClick={() => setEditing("sex")} />
        <SettingsRow title="Height" value={profile.heightCm ? `${profile.heightCm} cm` : "Add"} onClick={() => setEditing("height")} />
        <SettingsRow title="Date of birth" value={rowValue(dobLabel(profile.birthday, age))} onClick={() => setEditing("birthday")} last />
      </SettingsGroup>

      <SettingsGroup label="Coaching">
        <SettingsRow title="Goal" right={rowRight((profile.goals || []).join(" + "))} onClick={() => setEditing("goal")} />
        <SettingsRow title="Training experience" value={rowValue(profile.trainingExperience)} onClick={() => setEditing("experience")} />
        <SettingsRow title="Injuries / limitations" right={rowRight(injuriesSummary(profile))} onClick={() => setEditing("injuries")} />
        <SettingsRow title="Food allergies" right={rowRight(allergiesSummary(profile))} onClick={() => setEditing("allergies")} last />
      </SettingsGroup>

      <SettingsGroup label="Contact">
        {isCoach && !client.client_user_id
          ? <SettingsRow title="Email (login)" right={rowRight(email)} onClick={() => setEditing("email")} />
          : <SettingsRow title="Email (login)" right={rowRight(email)} />}
        <SettingsRow title="Phone" value={rowValue(phone)} onClick={() => setEditing("phone")} />
        <SettingsRow title="Emergency contact" right={rowRight(emergencySummary(profile))} onClick={() => setEditing("emergency")} last />
      </SettingsGroup>

      <HealthScreeningSection client={client} isCoach={isCoach} updateClient={updateClient} />

      {isCoach && (
        <Card style={{ padding: 16, display: "grid", gap: 14 }}>
          <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontWeight: 700, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.1em" }}>Coach only</div>
          <div>
            <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>Client type</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {CLIENT_TYPE_OPTIONS.map((t) => {
                const active = (profile.clientType || "1:1") === t.value;
                return (
                  <button key={t.value} type="button" aria-pressed={active} onClick={() => persist(applyClientType(profile, t.value))} style={{ flex: 1, fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${active ? "transparent" : BRAND.line}`, background: active ? BRAND.btnBg : "transparent", color: active ? BRAND.btnInk : BRAND.text, borderRadius: 999, padding: "10px 8px", minHeight: 44, fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" }}>
                    {t.short}
                  </button>
                );
              })}
            </div>
            <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 11.5, marginTop: 8, lineHeight: 1.5 }}>
              {(profile.clientType || "1:1") === "Self-guided"
                ? "Self-guided: app only, no sessions. Answers a few questions, gets a recommended program, can use, edit or create their own. You see and can edit everything."
                : (profile.clientType || "1:1") === "Online"
                  ? "Online coaching: coach-led, weekly check-ins and Payments instead of Schedule and Packages."
                  : "One-on-one in person: coach-led, Schedule and Packages tabs."}
              {" "}Changing type keeps all their history.
            </div>
            <ClientSetupFields
              key={profile.clientType || "1:1"}
              type={profile.clientType || "1:1"}
              setup={{ ...emptyClientSetup(), ...(profile.clientSetup || {}) }}
              onSave={(setup) => persist(applyClientType(profile, profile.clientType, setup))}
            />
            {(profile.clientType || "1:1") !== "Self-guided" && (
              <button onClick={() => setAndSave({ selfGuided: { ...(profile.selfGuided || {}), canCreateWorkouts: !profile.selfGuided?.canCreateWorkouts } })}
                aria-pressed={!!profile.selfGuided?.canCreateWorkouts}
                style={{ marginTop: 10, fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${profile.selfGuided?.canCreateWorkouts ? "transparent" : BRAND.line}`, background: profile.selfGuided?.canCreateWorkouts ? BRAND.btnBg : "transparent", color: profile.selfGuided?.canCreateWorkouts ? BRAND.btnInk : BRAND.text, borderRadius: 999, padding: "10px 16px", minHeight: 44, fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
                Can create own workouts
              </button>
            )}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignItems: "end" }}>
            <Field label="Weight (kg)" value={weight} onChange={setWeight} type="number" />
            <Button variant="dark" onClick={() => persist(profile)}>Save weight</Button>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button variant="dark" onClick={() => setShowColorPicker((v) => !v)}>{showColorPicker ? "Hide client color" : "Change client color"}</Button>
            {!trialData && <Button variant="dark" onClick={() => setShowTrialLink(true)}>Link a saved trial</Button>}
          </div>
          {showColorPicker && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {CLIENT_COLORS.map((c) => (
                <button key={c} onClick={() => setAndSave({ color: c })} style={{ width: 34, height: 34, borderRadius: BRAND.radiusControl, border: currentColor === c ? `2px solid ${BRAND.text}` : `${BRAND.hairline} solid ${BRAND.line}`, background: c, cursor: "pointer" }} />
              ))}
            </div>
          )}
          {trialData && (
            <div style={{ background: BRAND.panel, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusCard, padding: 14 }}>
              <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontWeight: 600, fontSize: 13, marginBottom: 8 }}>From trial &middot; {String(trialData.savedAt || "").slice(0, 10) || "Consultation on file"}</div>
              <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13, marginBottom: 10, lineHeight: 1.6 }}>Captured before this client signed up. Only you can see this.</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 8, marginBottom: 10 }}>
                <Mini label="Fat loss priority" value={trialData.fatLossImportance || "-"} />
                <Mini label="Muscle gain priority" value={trialData.muscleGainImportance || "-"} />
                <Mini label="Strength/endurance priority" value={trialData.strengthEnduranceImportance || "-"} />
                <Mini label="Mobility priority" value={trialData.mobilityFlexibilityImportance || "-"} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 8 }}>
                <Mini label="Cardio assessment" value={trialData.cardiovascular || "-"} />
                <Mini label="Squat assessment" value={trialData.squat || "-"} />
                <Mini label="Push strength" value={trialData.pushStrength || "-"} />
                <Mini label="Pull strength" value={trialData.pullStrength || "-"} />
                <Mini label="Core strength" value={trialData.coreStrength || "-"} />
                <Mini label="Flexibility" value={trialData.flexibilityFitness || "-"} />
              </div>
              {trialData.fitnessHistory && <div style={{ fontFamily: BRAND.sans, marginTop: 10, fontSize: 13, lineHeight: 1.6, color: BRAND.text }}><span style={{ color: BRAND.muted, fontWeight: 600 }}>Fitness history: </span>{trialData.fitnessHistory}</div>}
              {trialData.nutrition && <div style={{ fontFamily: BRAND.sans, marginTop: 6, fontSize: 13, lineHeight: 1.6, color: BRAND.text }}><span style={{ color: BRAND.muted, fontWeight: 600 }}>Nutrition notes: </span>{trialData.nutrition}</div>}
            </div>
          )}
          <NotesField value={profile.notes || ""} onSave={(notes) => setAndSave({ notes })} />
        </Card>
      )}

      {editing && (
        <EditSheet
          key={editing}
          field={editing}
          profile={profile}
          name={name}
          phone={phone}
          email={email}
          isCoach={isCoach}
          onClose={() => setEditing(null)}
          onSave={async (patch, extras) => { await persist({ ...profile, ...patch }, extras); setEditing(null); }}
        />
      )}
      {showTrialLink && <TrialLinkModal client={client} onClose={() => setShowTrialLink(false)} onLinked={(t) => { setTrialData(t); setShowTrialLink(false); updateClient({ ...client, trialData: t }); }} />}
    </div>
  );
}


function ClientSetupFields({ type, setup, onSave }) {
  const [draft, setDraft] = useState(setup);
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const chip = (active) => ({ fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${active ? "transparent" : BRAND.line}`, background: active ? BRAND.btnBg : "transparent", color: active ? BRAND.btnInk : BRAND.text, borderRadius: 999, padding: "8px 14px", minHeight: 44, fontWeight: 600, fontSize: 13, cursor: "pointer" });
  return (
    <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
      {type === "1:1" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Package sessions" value={draft.packageSessions} onChange={(v) => set("packageSessions", v)} type="number" placeholder="12" />
          <Field label="Package expiry" value={draft.packageExpiry} onChange={(v) => set("packageExpiry", v)} type="date" />
        </div>
      )}
      {type === "Online" && (
        <>
          <div>
            <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>Check-in day</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{CHECKIN_DAYS.map((d) => <button key={d} type="button" aria-pressed={draft.checkInDay === d} onClick={() => set("checkInDay", d)} style={chip(draft.checkInDay === d)}>{d.slice(0, 3)}</button>)}</div>
          </div>
          <div>
            <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>You review</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{REVIEW_RHYTHMS.map((r) => <button key={r} type="button" aria-pressed={draft.reviewRhythm === r} onClick={() => set("reviewRhythm", r)} style={chip(draft.reviewRhythm === r)}>{r}</button>)}</div>
          </div>
        </>
      )}
      {type === "Self-guided" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Access starts" value={draft.accessStart} onChange={(v) => set("accessStart", v)} type="date" />
          <Field label="Access length (weeks)" value={draft.accessWeeks} onChange={(v) => set("accessWeeks", v)} type="number" placeholder="8" />
        </div>
      )}
      <div><Button variant="dark" onClick={() => onSave(draft)}>Save setup</Button></div>
    </div>
  );
}

function NotesField({ value, onSave }) {
  const [draft, setDraft] = useState(value);
  const timer = useRef(null);
  return (
    <Field
      label="Private coach notes"
      value={draft}
      textarea
      placeholder="Anything else worth remembering about this client"
      onChange={(v) => {
        setDraft(v);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => onSave(v), 900);
      }}
    />
  );
}

function EditSheet({ field, profile, name, phone, email, isCoach, onClose, onSave }) {
  const [draft, setDraft] = useState(() => ({
    name, phone, email,
    sex: profile.sex || "",
    heightCm: profile.heightCm || "",
    birthday: profile.birthday || "",
    goals: profile.goals || [],
    trainingExperience: profile.trainingExperience || "",
    injuriesNone: profile.injuriesNone ?? !injuriesSummary(profile),
    injuryAreas: profile.injuryAreas || [],
    injuries: profile.injuries || "",
    allergiesNone: profile.allergiesNone ?? !allergiesSummary(profile),
    allergyItems: profile.allergyItems || [],
    allergies: profile.allergies || "",
    emergencyContactName: profile.emergencyContactName || "",
    emergencyContactPhone: profile.emergencyContactPhone || "",
  }));
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const toggle = (k, v) => set(k, draft[k].includes(v) ? draft[k].filter((x) => x !== v) : [...draft[k], v]);

  const titles = {
    name: "Name", sex: "Sex", height: "Height", birthday: "Date of birth",
    goal: "Goal", experience: "Training experience", injuries: "Injuries / limitations",
    allergies: "Food allergies", phone: "Phone", email: "Email (becomes their login)", emergency: "Emergency contact",
  };

  function save() {
    if (field === "name") return onSave({}, { nextName: draft.name });
    if (field === "phone") return onSave({}, { nextPhone: draft.phone });
    if (field === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(draft.email || "").trim())) { showToast("Add a valid client email. It becomes their login.", "warn"); return; }
      return onSave({}, { nextEmail: draft.email });
    }
    if (field === "sex") return onSave({ sex: draft.sex });
    if (field === "height") return onSave({ heightCm: draft.heightCm === "" ? "" : Number(draft.heightCm) });
    if (field === "birthday") return onSave({ birthday: draft.birthday });
    if (field === "goal") return onSave({ goals: draft.goals });
    if (field === "experience") return onSave({ trainingExperience: draft.trainingExperience });
    if (field === "injuries") return onSave(draft.injuriesNone
      ? { injuriesNone: true, injuryAreas: [], injuries: "" }
      : { injuriesNone: false, injuryAreas: draft.injuryAreas, injuries: draft.injuries.trim() });
    if (field === "allergies") return onSave(draft.allergiesNone
      ? { allergiesNone: true, allergyItems: [], allergies: "" }
      : { allergiesNone: false, allergyItems: draft.allergyItems, allergies: draft.allergies.trim() });
    if (field === "emergency") return onSave({ emergencyContactName: draft.emergencyContactName.trim(), emergencyContactPhone: draft.emergencyContactPhone.trim() });
  }

  return (
    <Sheet title={titles[field]} onClose={onClose} sidePanel={!!isCoach} maxWidth={560} bottomOffset={isCoach ? "0px" : SHEET_ABOVE_DOCK}>
      {field === "name" && <Field label="Name" value={draft.name} onChange={(v) => set("name", v)} placeholder="Client name" />}
      {field === "phone" && <Field label="Phone" value={draft.phone} onChange={(v) => set("phone", v)} placeholder="+971 …" />}
      {field === "email" && <><Field label="Client email" type="email" autoComplete="email" value={draft.email} onChange={(v) => set("email", v)} placeholder="client@example.com" /><div style={{ ...subStyle, marginTop: 10 }}>This becomes their login. They only enter the invitation code and a password.</div></>}
      {field === "sex" && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {SEX_OPTIONS.map((s) => <Chip key={s} label={s} active={draft.sex === s} onClick={() => set("sex", s)} />)}
        </div>
      )}
      {field === "height" && <Field label="Height (cm)" value={draft.heightCm} onChange={(v) => set("heightCm", v)} type="number" placeholder="180" />}
      {field === "birthday" && <Field label="Date of birth" value={draft.birthday} onChange={(v) => set("birthday", v)} type="date" />}
      {field === "goal" && (
        <>
          <div style={subStyle}>Change anytime. Coach Denis sees your new goal.</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {GOAL_OPTIONS.map((g) => <Chip key={g} label={g} active={draft.goals.includes(g)} onClick={() => toggle("goals", g)} />)}
          </div>
        </>
      )}
      {field === "experience" && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {EXPERIENCE_OPTIONS.map((e) => <Chip key={e} label={e} active={draft.trainingExperience === e} onClick={() => set("trainingExperience", e)} />)}
        </div>
      )}
      {field === "injuries" && (
        <>
          <div style={subStyle}>So Coach Denis can train you safely.</div>
          <NoneOrSome none={draft.injuriesNone} onChange={(v) => set("injuriesNone", v)} />
          {!draft.injuriesNone && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                {INJURY_AREAS.map((a) => <Chip key={a} label={a} active={draft.injuryAreas.includes(a)} onClick={() => toggle("injuryAreas", a)} />)}
              </div>
              <Field label="Tell us more" value={draft.injuries} onChange={(v) => set("injuries", v)} textarea placeholder="e.g. Left knee pain when squatting deep. Lower back tight in mornings." />
            </>
          )}
        </>
      )}
      {field === "allergies" && (
        <>
          <div style={subStyle}>So your nutrition plan stays safe.</div>
          <NoneOrSome none={draft.allergiesNone} onChange={(v) => set("allergiesNone", v)} />
          {!draft.allergiesNone && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                {ALLERGY_ITEMS.map((a) => <Chip key={a} label={a} active={draft.allergyItems.includes(a)} onClick={() => toggle("allergyItems", a)} />)}
              </div>
              <Field label="Anything else" value={draft.allergies} onChange={(v) => set("allergies", v)} textarea placeholder="Anything else Coach Denis should know…" />
            </>
          )}
        </>
      )}
      {field === "emergency" && (
        <div style={{ display: "grid", gap: 12 }}>
          <Field label="Emergency contact name" value={draft.emergencyContactName} onChange={(v) => set("emergencyContactName", v)} placeholder="In case we ever need to reach someone" />
          <Field label="Emergency contact phone" value={draft.emergencyContactPhone} onChange={(v) => set("emergencyContactPhone", v)} placeholder="+971 …" />
        </div>
      )}
      <button onClick={save} style={saveBtnStyle}>{field === "goal" ? "Save goal" : "Save"}</button>
    </Sheet>
  );
}
