import { useEffect, useMemo, useState } from "react";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Field, inputStyle } from "../../components/ui/Field.jsx";
import { NavIcon } from "../../components/ui/NavIcon.jsx";
import { ThemeToggle } from "../../components/ui/ThemeToggle.jsx";
import { SettingsTitle, SettingsProfileHeader, SettingsGroup, SettingsRow, SettingsLogout } from "../../components/ui/SettingsList.jsx";
import { HeroCard, SectionCard, ListRow, KpiRow, InsightCard, SegmentedControl, ProgressBar } from "../../components/ui/DesignSystem.jsx";
import { CoachIcon } from "../../components/ui/CoachIcon.jsx";
import { coachModalBackdrop, coachPanelCard } from "../../components/ui/modal.js";
import { useIsMobile, useCoachLayout, useCoachDesktop } from "../../lib/browser.js";
import { compressImage } from "../../lib/compressImage.js";
import { uploadClientPhoto, uploadTrainerPhoto, deleteClientPhoto, usePhotoUrl, isStoragePath } from "../../lib/storage.js";
import { uid } from "../../lib/uid.js";
import { isoDate, startOfWeek, addDays } from "../../lib/dateUtils.js";
import {
  ageFromBirthday, daysUntil, daysSince, nextBirthdayDaysAway, initials, getClientColor,
  emptyProfile, paymentStatus, makeInviteCode, upsertSection, upsertTrainerData, loadTrainerTemplates,
} from "../../lib/clientData.js";
import { GOAL_OPTIONS, CLIENT_COLORS } from "../../lib/constants.js";
import { CLIENT_TYPE_OPTIONS, CHECKIN_DAYS, REVIEW_RHYTHMS, applyClientType, clientTypeOption, validateClientSetup, initialPackage } from "../../lib/clientTypes.js";
import { showToast } from "../../components/ui/Toast.jsx";
import { confirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { recentAlertSignals, LOW_ADHERENCE_WINDOW_DAYS, HEAVY_EXTRAS_DAYS_OF_7 } from "../nutrition-v2/nutritionV2Math.js";
import { normalizePlans, normalizeLogs, normalizeMarks } from "../../lib/nutritionV2.js";
import { buildProgramDays, cloneWithNewIds, programNameForClient } from "../../lib/programModel.js";
import { overallAdherence, recentPBsAcrossHistory } from "../progress/ProgressTab.jsx";
import { ExerciseLibraryScreen, ProgramBuilder } from "../train/TrainScreens.jsx";
import { SELF_GUIDED_TEMPLATES, programFromSelfGuidedTemplate } from "../train/selfGuided.js";
import { CoachContentScreen } from "../learn/LearnTab.jsx";
import { INTAKE_FORM } from "../profile/IntakeForm.jsx";
import { ClientAvatar } from "../client-shell/ClientShellUI.jsx";
import { activePackage, packageLeft, upcomingSessions } from "../../lib/sessionLedger.js";
import { FoodsLibraryScreen } from "../nutrition-v2/FoodsLibraryScreen.jsx";
import { CoachNutritionDashboard } from "./CoachNutritionDashboard.jsx";
import { Calendar } from "./Calendar.jsx";
import { Trials } from "./Trials.jsx";
import { BuddyPairsScreen } from "./BuddyPairs.jsx";
import { PackageDesigner } from "./PackageDesigner.jsx";
import { loadTodaysAgenda } from "./coachHelpers.js";
import { CoachSidebarShell } from "./CoachSidebarShell.jsx";
import { DesktopTopBar, DesktopToday, DesktopClients, DesktopReview, DesktopBusiness, DesktopResources } from "./DesktopCoach.jsx";
import { WhatsAppHomeCard, WhatsAppMessagesScreen } from "./WhatsAppMessages.jsx";
import { CoachChallengesScreen } from "../challenges/ChallengeScreens.jsx";
import { FinancesScreen } from "../finance/FinancesScreen.jsx";
import { CoachSessionsToday } from "../sessions/SessionsScreens.jsx";
import { COACH_NAV, RESOURCE_ITEMS, BUSINESS_ITEMS, REVIEW_ITEMS, coachNavHome } from "./coachNav.js";
import { inkOn } from "../../lib/colorUtils.js";
import { usePrivateUnlocked, setPrivateUnlocked, isPrivateUnlocked, makeSecretTap } from "../../lib/privateMode.js";
import { BackButton, CloseButton } from "../../components/ui/BubbleButton.jsx";
import { pushHistory, popHistory } from "../../lib/navHistory.js";

const typeChipStyle = (active) => ({ fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${active ? "transparent" : BRAND.line}`, background: active ? BRAND.btnBg : BRAND.card2, color: active ? BRAND.btnInk : BRAND.text, borderRadius: 999, padding: "8px 16px", minHeight: 44, fontWeight: 600, fontSize: 13, cursor: "pointer" });
const typeLabelStyle = { color: BRAND.dim, fontSize: 11, fontWeight: 500, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 8 };

export function AddClientModal({ onClose, onCreate }) {
  const coachLayout = useCoachLayout();
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [form, setForm] = useState(() => {
    const profile = emptyProfile();
    profile.clientSetup = { ...profile.clientSetup, accessStart: isoDate() };
    return { name: "", email: "", phone: "", weight: "", color: CLIENT_COLORS[0], profile };
  });
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const setProfile = (k, v) => setForm((f) => ({ ...f, profile: { ...f.profile, [k]: v } }));
  const setSetup = (k, v) => setForm((f) => ({ ...f, profile: { ...f.profile, clientSetup: { ...f.profile.clientSetup, [k]: v } } }));
  const chooseType = (t) => setForm((f) => ({ ...f, profile: applyClientType(f.profile, t) }));
  const toggleGoal = (g) => setProfile("goals", form.profile.goals.includes(g) ? form.profile.goals.filter((x) => x !== g) : [...form.profile.goals, g]);
  const typeOptions = CLIENT_TYPE_OPTIONS;
  const type = form.profile.clientType;
  const setup = form.profile.clientSetup;
  function pickPhoto(file) {
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }
  function submit() {
    const problem = validateClientSetup(form);
    if (problem) { setError(problem); return; }
    setError("");
    onCreate({ ...form, photoFile });
  }
  return (
    <div style={coachModalBackdrop(coachLayout)}>
      <Card style={coachPanelCard(coachLayout, 780)}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div>
            <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text }}>{step === 1 ? "Create client" : `New ${clientTypeOption(type).short.toLowerCase()} client`}</div>
            <div style={{ color: BRAND.muted, fontSize: 14, fontWeight: 400, marginTop: 4 }}>{step === 1 ? "Step 1 of 2. What kind of client is this?" : "Step 2 of 2. Create the profile first. Invite the client later."}</div>
          </div>
          <CloseButton onClick={onClose} />
        </div>
        {step === 1 ? (
          <>
            <div style={{ display: "grid", gap: 10 }}>
              {typeOptions.map((t) => {
                const active = type === t.value;
                return (
                  <button key={t.value} type="button" aria-pressed={active} onClick={() => chooseType(t.value)}
                    style={{ fontFamily: BRAND.sans, textAlign: "left", background: BRAND.card, color: BRAND.text, border: `${active ? 2 : BRAND.hairline} solid ${active ? BRAND.accent : BRAND.line}`, borderRadius: BRAND.radiusCard, padding: 16, cursor: "pointer" }}>
                    <div style={{ fontFamily: BRAND.display, fontSize: 18, fontWeight: 600, letterSpacing: "-0.01em" }}>{t.label}</div>
                    <div style={{ display: "grid", gap: 3, marginTop: 8 }}>
                      {t.lines.map(([k, v]) => (
                        <div key={k} style={{ fontSize: 13, lineHeight: 1.45 }}><span style={{ color: BRAND.dim, fontWeight: 600 }}>{k}: </span><span style={{ color: BRAND.muted }}>{v}</span></div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
            <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 12, lineHeight: 1.5 }}>Type can change later in their Profile. Their history stays.</div>
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <Button onClick={() => setStep(2)} style={{ flex: 1 }}>Continue</Button>
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
            </div>
          </>
        ) : (
          <>
            <div style={{ marginBottom: 14 }}>
              <div style={typeLabelStyle}>Client type</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{typeOptions.map((t) => <button key={t.value} type="button" aria-pressed={type === t.value} onClick={() => chooseType(t.value)} style={typeChipStyle(type === t.value)}>{t.label}</button>)}</div>
            </div>
            <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 14 }}>
              <div style={{ fontFamily: BRAND.display, width: 72, height: 72, borderRadius: BRAND.radiusCard, background: form.color, overflow: "hidden", display: "grid", placeItems: "center", color: inkOn(form.color), fontWeight: 500 }}>{photoPreview ? <img src={photoPreview} alt="client" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(form.name)}</div>
              <div style={{ flex: 1 }}>
                <div style={typeLabelStyle}>Client photo</div>
                <input type="file" accept="image/*" onChange={(e) => pickPhoto(e.target.files?.[0])} style={inputStyle()} />
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 12 }}>
              <Field label="Client name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
              <Field label="Email (required, becomes their login)" type="email" autoComplete="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
              <Field label="Phone (optional, for WhatsApp invite)" type="tel" autoComplete="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
              <Field label="Birthday (age is calculated from this)" value={form.profile.birthday} onChange={(v) => setProfile("birthday", v)} type="date" />
              <Field label="Weight kg" value={form.weight} onChange={(v) => setForm({ ...form, weight: v })} type="number" />
              <Field label={type === "1:1" ? "Package price AED" : "Monthly price USD"} value={form.profile.price || ""} onChange={(v) => setProfile("price", v)} type="number" />
            </div>
            <div style={{ border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusCard, padding: 16, marginTop: 14, background: BRAND.card }}>
              <div style={typeLabelStyle}>{type === "1:1" ? "Package" : type === "Online" ? "Check-ins" : "Self-guided access"}</div>
              {type === "1:1" && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 12 }}>
                    <Field label="Package sessions" value={setup.packageSessions} onChange={(v) => setSetup("packageSessions", v)} type="number" placeholder="12" />
                    <Field label="Package expiry" value={setup.packageExpiry} onChange={(v) => setSetup("packageExpiry", v)} type="date" />
                  </div>
                  <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 10, lineHeight: 1.5 }}>Sessions create their first package now. Leave blank to add a package later. Schedule and Packages tabs included.</div>
                </>
              )}
              {type === "Online" && (
                <>
                  <div style={{ color: BRAND.muted, fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>Check-in day</div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{CHECKIN_DAYS.map((d) => <button key={d} type="button" aria-pressed={setup.checkInDay === d} onClick={() => setSetup("checkInDay", d)} style={typeChipStyle(setup.checkInDay === d)}>{d.slice(0, 3)}</button>)}</div>
                  <div style={{ color: BRAND.muted, fontSize: 12.5, fontWeight: 600, margin: "14px 0 8px" }}>You review</div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{REVIEW_RHYTHMS.map((r) => <button key={r} type="button" aria-pressed={setup.reviewRhythm === r} onClick={() => setSetup("reviewRhythm", r)} style={typeChipStyle(setup.reviewRhythm === r)}>{r}</button>)}</div>
                  <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 10, lineHeight: 1.5 }}>Online clients get Check-ins and Payments instead of Schedule and Packages.</div>
                </>
              )}
              {type === "Self-guided" && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 12 }}>
                    <Field label="Access starts" value={setup.accessStart} onChange={(v) => setSetup("accessStart", v)} type="date" />
                    <Field label="Access length (weeks)" value={setup.accessWeeks} onChange={(v) => setSetup("accessWeeks", v)} type="number" placeholder="8" />
                  </div>
                  <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 10, lineHeight: 1.5 }}>No package sessions. They answer a few questions, get a recommended program, and can use, edit or create their own. You see everything.</div>
                </>
              )}
            </div>
            <div style={{ marginTop: 14 }}>
              <Button variant="dark" onClick={() => setShowColorPicker((v) => !v)}>{showColorPicker ? "Hide client color" : "Change client color"}</Button>
              {showColorPicker && <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>{CLIENT_COLORS.map((c) => <button key={c} type="button" aria-label={`Client colour ${c}`} aria-pressed={form.color === c} onClick={() => setForm({ ...form, color: c, profile: { ...form.profile, color: c } })} style={{ width: 44, height: 44, borderRadius: BRAND.radiusControl, border: form.color === c ? `2px solid ${BRAND.text}` : `${BRAND.hairline} solid ${BRAND.line}`, background: c, cursor: "pointer" }} />)}</div>}
            </div>
            <div style={{ marginTop: 14 }}>
              <div style={typeLabelStyle}>Goals</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{GOAL_OPTIONS.map((g) => <button key={g} onClick={() => toggleGoal(g)} style={{ fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${form.profile.goals.includes(g) ? "transparent" : BRAND.line}`, background: form.profile.goals.includes(g) ? BRAND.btnBg : BRAND.card2, color: form.profile.goals.includes(g) ? BRAND.btnInk : BRAND.text, borderRadius: 999, padding: "7px 12px", fontWeight: 500, fontSize: 12 }}>{g}</button>)}</div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 12, marginTop: 14 }}>
              <Field label="Injuries" value={form.profile.injuries} onChange={(v) => setProfile("injuries", v)} textarea />
              <Field label="Medical issues" value={form.profile.medicalIssues} onChange={(v) => setProfile("medicalIssues", v)} textarea />
              <Field label="Barriers" value={form.profile.barriers} onChange={(v) => setProfile("barriers", v)} textarea />
              <Field label="Sleep" value={form.profile.sleep} onChange={(v) => setProfile("sleep", v)} textarea />
              <Field label="NEAT / Daily Activity" value={form.profile.neat} onChange={(v) => setProfile("neat", v)} textarea />
              <Field label="Work Schedule" value={form.profile.workSchedule} onChange={(v) => setProfile("workSchedule", v)} textarea />
            </div>
            <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 14, lineHeight: 1.5 }}>Their email becomes their login. An invite code is created with the client. Send the invite by email or WhatsApp from their Invite tab. They open the link and choose a password.</div>
            {error && <div role="alert" style={{ color: "var(--red)", fontFamily: BRAND.sans, fontSize: 13, fontWeight: 600, marginTop: 12 }}>{error}</div>}
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={submit} style={{ flex: 1 }}>Create client</Button>
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
export function CoachSettingsModal({ user, trainer, onClose, onSaved }) {
  const coachLayout = useCoachLayout();
  const [form, setForm] = useState({
    name: trainer?.name || user?.user_metadata?.name || user?.email?.split("@")[0] || "",
    email: trainer?.email || user?.email || "",
    phone: trainer?.phone || "",
    photo: trainer?.photo || "",
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const photoUrl = usePhotoUrl(form.photo);
  async function pickPhoto(file) {
    if (!file) return;
    try {
      const blob = await compressImage(file);
      const previousPhoto = form.photo;
      const path = await uploadTrainerPhoto(user.id, "profile", blob);
      set("photo", path);
      if (isStoragePath(previousPhoto)) await deleteClientPhoto(previousPhoto);
    } catch (error) {
      showToast(error.message || "Couldn't upload that photo. Check your connection and try again.", "error");
    }
  }
  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const emailChanged = form.email && form.email !== user.email;
      if (emailChanged) {
        const { error: authErr } = await supabase.auth.updateUser({ email: form.email });
        if (authErr) throw authErr;
      }
      const payload = {
        id: user.id,
        name: form.name || user.email?.split("@")[0] || "Coach",
        email: form.email || user.email || "",
        phone: form.phone || "",
        photo: form.photo || "",
        role: "Coach",
      };
      const { error } = await supabase.from("trainers").upsert(payload, { onConflict: "id" });
      if (error) throw error;
      onSaved?.(payload);
      setMessage(emailChanged ? "Saved. Check your email to confirm the new login email." : "Settings saved.");
    } catch (e) {
      showToast(e.message || "Could not save coach settings", "error");
    }
    setSaving(false);
  }
  return (
    <div style={coachModalBackdrop(coachLayout)}>
      <Card style={coachPanelCard(coachLayout, 560)}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div>
            <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 500, letterSpacing: "-0.01em" }}>Coach settings</div>
            <div style={{ color: BRAND.muted, fontSize: 14, fontWeight: 400, marginTop: 4 }}>Edit your profile shown inside Forge.</div>
          </div>
          <CloseButton onClick={onClose} />
        </div>
        <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: BRAND.display, width: 84, height: 84, borderRadius: BRAND.radiusCard, background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, overflow: "hidden", display: "grid", placeItems: "center", color: BRAND.gold, fontWeight: 500 }}>
            {photoUrl ? <img src={photoUrl} alt="Coach" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(form.name)}
          </div>
          <label style={{ flex: 1 }}>
            <div style={{ color: BRAND.dim, fontSize: 11, fontWeight: 500, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 6 }}>Profile photo</div>
            <input type="file" accept="image/*" onChange={(e) => pickPhoto(e.target.files?.[0])} style={inputStyle()} />
          </label>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }}>
          <Field label="Coach name" value={form.name} onChange={(v) => set("name", v)} />
          <Field label="Email" value={form.email} onChange={(v) => set("email", v)} />
          <Field label="Phone number" value={form.phone} onChange={(v) => set("phone", v)} />
        </div>
        {message && <div style={{ color: BRAND.green, fontWeight: 500, fontSize: 13, marginTop: 12 }}>{message}</div>}
        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <Button disabled={saving} onClick={save} style={{ flex: 1 }}>{saving ? "Saving..." : "Save settings"}</Button>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </Card>
    </div>
  );
}
export function computeNotifications(clients) {
  const items = [];
  clients.forEach((c) => {
    const unreadFromClient = (c.messages || []).filter((m) => m.from === "client" && !m.read).length;
    if (unreadFromClient > 0) items.push({ id: `msg_${c.id}`, type: "message", severity: 2, client: c, text: `${c.name} sent you ${unreadFromClient} message${unreadFromClient === 1 ? "" : "s"}` });

    const bday = nextBirthdayDaysAway(c.profile?.birthday);
    if (bday !== null && bday <= 7) items.push({ id: `bday_${c.id}`, type: "birthday", severity: 3, client: c, text: bday === 0 ? `${c.name}'s birthday is today!` : `${c.name}'s birthday is in ${bday} day${bday === 1 ? "" : "s"}` });

    // Scoped to Online clients: they're the ones on the self-serve pay-in-app
    // + 5-day-grace-then-lockout flow this mirrors (see paymentLockout() in
    // lib/clientData.js). In-person clients are paid in person/cash and never
    // hit that flow, so they don't get these particular pings.
    if (c.clientType === "Online" && c.paymentDueDate && !c.paymentPaid) {
      const d = daysUntil(c.paymentDueDate);
      if (d < 0) {
        const overdueDays = -d;
        if (overdueDays >= 5) items.push({ id: `pay_locked_${c.id}`, type: "payment", severity: 0, client: c, text: `${c.name} is locked out of the app for a missed payment (${overdueDays} days overdue)` });
        else items.push({ id: `pay_over_${c.id}`, type: "payment", severity: 0, client: c, text: `${c.name}'s payment is ${overdueDays} day${overdueDays === 1 ? "" : "s"} overdue, locks out in ${5 - overdueDays} day${5 - overdueDays === 1 ? "" : "s"}` });
      } else if (d === 0) {
        items.push({ id: `pay_due_${c.id}`, type: "payment", severity: 1, client: c, text: `${c.name}'s payment is due today` });
      } else if (d === 3) {
        items.push({ id: `pay_3_${c.id}`, type: "payment", severity: 2, client: c, text: `${c.name}'s payment is due in 3 days` });
      } else if (d === 5) {
        items.push({ id: `pay_5_${c.id}`, type: "payment", severity: 2, client: c, text: `${c.name}'s payment is due in 5 days` });
      }
    }

    if (c.clientType === "Online") {
      const lastSession = (c.trainingLogs?.sessions || []).filter((s) => s.status === "completed").map((s) => s.date).sort().pop();
      const daysSinceExercise = lastSession ? daysSince(lastSession) : (c.joinDate ? daysSince(c.joinDate) : null);
      if (daysSinceExercise !== null && daysSinceExercise >= 7) items.push({ id: `ex_${c.id}`, type: "exercise", severity: 4, client: c, text: `${c.name} hasn't logged a workout in ${daysSinceExercise} days` });
    }

    // Nutrition redesign (DECISIONS.md): one unified check for every
    // client now, not split by the old tracking_mode - a no-log streak
    // matters just as much with no plan as with one (nutritionV2Math.js's
    // recentAlertSignals uses a longer, 7-day threshold with no plan,
    // same cadence the old food_log-only check used; a shorter 2-day
    // threshold once a plan is actually live, same as the old
    // prescribed_plan-only check). Low-adherence/heavy-extras only ever
    // fire when a plan exists, since both are plan-relative.
    const signals = recentAlertSignals(normalizePlans(c.nutritionV2Plans), normalizeLogs(c.nutritionV2Logs), normalizeMarks(c.nutritionV2Marks), isoDate());
    if (signals.noLogDays >= signals.noLogThreshold) {
      items.push({ id: `nutlog_${c.id}`, type: "no_nutrition_log", severity: 4, client: c, text: signals.hasCurrentPlan ? `${c.name} hasn't logged their plan in ${signals.noLogDays} days` : `${c.name} hasn't logged food in ${signals.noLogDays} days` });
    }
    if (signals.lowAdherence) items.push({ id: `nutadh_${c.id}`, type: "nutrition_adherence", severity: 3, client: c, text: `${c.name}'s plan adherence has averaged ${Math.round(signals.avgAdherence * 100)}% over the last ${LOW_ADHERENCE_WINDOW_DAYS} days` });
    if (signals.heavyExtrasDays >= HEAVY_EXTRAS_DAYS_OF_7) items.push({ id: `nutextra_${c.id}`, type: "heavy_extras", severity: 4, client: c, text: `${c.name} has logged heavy extras on ${signals.heavyExtrasDays} of the last 7 days` });
  });
  return items.sort((a, b) => a.severity - b.severity);
}
export const NOTIF_ICONS = { message: "\u{1F4AC}", birthday: "\u{1F382}", payment: "\u{1F4B0}", food: "\u{1F37D}", exercise: "\u{1F4AA}", nutrition_adherence: "\u{1F4C9}", no_nutrition_log: "\u{1F37D}", heavy_extras: "\u{26A0}" };
// severity 0 = overdue/urgent (red), 1-2 = payment reminder (green), 3 =
// celebratory (violet), 4 = food (yellow)/exercise (orange) - each type gets
// its own fixed category color rather than a shared brand accent.
function notifTone(n) {
  if (n.type === "payment" && n.severity === 0) return { fg: BRAND.red, bg: BRAND.redBg, border: "rgba(220,80,70,0.2)" };
  if (n.type === "birthday") return { fg: BRAND.violet, bg: BRAND.violetBg, border: "color-mix(in srgb, var(--violet) 25%, transparent)" };
  if (n.type === "payment") return { fg: BRAND.green, bg: BRAND.greenBg, border: "rgba(102,199,155,0.15)" };
  if (n.type === "food" || n.type === "no_nutrition_log" || n.type === "nutrition_adherence" || n.type === "heavy_extras") return { fg: BRAND.yellow, bg: BRAND.yellowBg, border: "rgba(240,190,60,0.18)" };
  return { fg: BRAND.orange, bg: BRAND.orangeBg, border: "rgba(255,159,69,0.18)" };
}
export function NotificationsTab({ notifications, selectClient }) {
  const isDesktop = useCoachLayout() !== "phone"; // tablet-wide grids, not desktop-only
  const [handled, setHandled] = useState(() => new Set());
  const [filter, setFilter] = useState("all");
  const unhandled = notifications.filter((n) => !handled.has(n.id));
  const urgent = unhandled.filter((n) => n.severity === 0).length;
  const shown = filter === "unhandled" ? unhandled : filter === "handled" ? notifications.filter((n) => handled.has(n.id)) : notifications;
  function markHandled(id) { setHandled((s) => new Set(s).add(id)); }
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <HeroCard
        eyebrow="Review"
        value={unhandled.length ? `${unhandled.length} waiting` : "All clear"}
        support={unhandled.length ? `${urgent ? `${urgent} urgent · ` : ""}Check-ins, messages, missed work and payments. Open a client or mark handled as you go.` : "Nothing needs you right now. New items land here first."}
        stats={[
          { label: "Unhandled", value: String(unhandled.length) },
          { label: "Urgent", value: String(urgent) },
          { label: "Handled", value: String(handled.size) },
        ]}
      />
      <SegmentedControl
        options={[{ key: "all", label: "All" }, { key: "unhandled", label: "Unhandled" }, { key: "handled", label: "Handled" }]}
        value={filter}
        onChange={setFilter}
      />
      {shown.length === 0 && (
        <SectionCard title={filter === "unhandled" ? "You're all caught up" : "Nothing here"} sub={filter === "unhandled" ? "No unhandled alerts." : "No alerts in this view."} />
      )}
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(auto-fit,minmax(320px,1fr))" : "minmax(0,1fr)", gap: 12, alignItems: "start" }}>
      {shown.map((n) => {
        const tone = notifTone(n);
        const isHandled = handled.has(n.id);
        return (
          <div key={n.id} style={{ background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: "var(--radius-card-v2)", padding: 15, opacity: isHandled ? 0.55 : 1, boxSizing: "border-box" }}>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 12 }}>
              <div style={{ width: 34, height: 34, borderRadius: 11, background: tone.bg, display: "grid", placeItems: "center", flexShrink: 0, fontSize: 16 }}>{NOTIF_ICONS[n.type]}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: BRAND.display, fontWeight: 700, fontSize: 14, letterSpacing: "-0.02em", color: BRAND.text }}>{n.client.name}</div>
                <div style={{ fontWeight: 500, fontSize: 11.5, color: BRAND.muted, marginTop: 3, lineHeight: 1.5 }}>{n.text}</div>
              </div>
              {n.severity === 0 && !isHandled && <span style={{ background: BRAND.redBg, color: BRAND.red, borderRadius: 999, padding: "5px 8px", fontSize: 10, fontWeight: 800, whiteSpace: "nowrap" }}>Urgent</span>}
            </div>
            <div style={{ display: "flex", gap: 7 }}>
              <button onClick={() => selectClient(n.client)} style={{ flex: 1, background: "var(--btn-bg)", border: "none", borderRadius: 15, padding: 11, fontFamily: BRAND.sans, fontWeight: 800, fontSize: 12, color: "var(--btn-ink)", cursor: "pointer" }}>Open client</button>
              {!isHandled && <button onClick={() => markHandled(n.id)} style={{ flex: 1, background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 15, padding: 11, fontFamily: BRAND.sans, fontWeight: 700, fontSize: 12, color: BRAND.muted, cursor: "pointer" }}>Mark handled</button>}
            </div>
          </div>
        );
      })}
      </div>
    </div>
  );
}
// ---------- Coach shell: Home · Clients · Alerts · Settings ----------
export function CoachPaymentsScreen({ clients, selectClient, onBack }) {
  const isDesktop = useCoachLayout() !== "phone"; // tablet-wide grids, not desktop-only
  const withDue = clients.filter((c) => c.paymentDueDate);
  const rank = (c) => { const s = paymentStatus(c); if (s.color === BRAND.red) return 0; if (s.color === BRAND.gold) return 1; if (s.color === BRAND.green) return 3; return 2; };
  const sorted = [...withDue].sort((a, b) => rank(a) - rank(b));
  const overdue = withDue.filter((c) => !c.paymentPaid && daysUntil(c.paymentDueDate) < 0).length;
  const dueSoon = withDue.filter((c) => !c.paymentPaid && daysUntil(c.paymentDueDate) >= 0 && daysUntil(c.paymentDueDate) <= 5).length;
  const paid = withDue.filter((c) => c.paymentPaid).length;
  const needsChase = overdue + dueSoon;
  return <div style={{ display: "grid", gap: 12 }}>
    <BackButton onClick={onBack} style={{ justifySelf: "start" }} />
    <HeroCard
      eyebrow="Payments"
      value={needsChase ? `${needsChase} to chase` : "All paid up"}
      support={withDue.length ? `${paid} of ${withDue.length} tracked client${withDue.length === 1 ? " is" : "s are"} paid. Overdue first, then due soon.` : "No payment dates set yet. Add a due date on a client to track it here."}
      stats={[
        { label: "Overdue", value: String(overdue) },
        { label: "Due soon", value: String(dueSoon) },
        { label: "Paid", value: String(paid) },
      ]}
    />
    {overdue > 0 && <InsightCard>{overdue} payment{overdue === 1 ? " is" : "s are"} overdue. Online clients lock out 5 days after the due date, chase these first.</InsightCard>}
    <SectionCard title="By client" sub="Tap a client to open their profile" pill={withDue.length ? `${withDue.length} tracked` : undefined}>
      {sorted.length === 0 && <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 8 }}>No payment dates set yet. Add a due date on a client to track it here.</div>}
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(auto-fit,minmax(280px,1fr))" : "minmax(0,1fr)", columnGap: 24, marginTop: 4 }}>
      {sorted.map((c, i) => { const st = paymentStatus(c); return (
        <ListRow
          key={c.id}
          icon={initials(c.name)}
          iconBg={st.color === BRAND.red ? BRAND.redBg : st.color === BRAND.green ? BRAND.greenBg : BRAND.yellowBg}
          iconColor={st.color}
          title={c.name}
          sub={`Due ${c.paymentDueDate}`}
          value={st.label}
          valueColor={st.color}
          onClick={() => selectClient(c)}
          last={!isDesktop && i === sorted.length - 1}
        />
      ); })}
      </div>
    </SectionCard>
  </div>;
}
export function CoachBroadcastScreen({ clients, refresh, onBack }) {
  const coachLayout = useCoachLayout();
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [sentCount, setSentCount] = useState(null);
  async function sendAll() {
    if (!msg.trim()) return;
    if (!await confirmDialog(`Send this message to all ${clients.length} clients?`, { confirmLabel: "Send" })) return;
    setSending(true);
    const text = msg.trim();
    for (const c of clients) {
      const entry = { id: uid(), from: "coach", text, date: new Date().toISOString(), read: false };
      const list = [...(c.messages || []), entry];
      await upsertSection(c.id, "messages", { list });
    }
    if (refresh) await refresh();
    setSentCount(clients.length); setMsg(""); setSending(false);
  }
  return <div style={{ display: "grid", gap: 14, maxWidth: coachLayout === "phone" ? "none" : 820 }}>
    <BackButton onClick={onBack} style={{ justifySelf: "start" }} />
    <div><div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 500, letterSpacing: "-0.01em" }}>Broadcast</div><div style={{ color: BRAND.muted, fontSize: 13, fontWeight: 400, marginTop: 3 }}>Send one message to every client. Each one receives it in their Messages.</div></div>
    {sentCount != null && <Card style={{ borderColor: BRAND.green }}><div style={{ color: BRAND.green, fontWeight: 500 }}>Sent to {sentCount} client{sentCount === 1 ? "" : "s"}.</div></Card>}
    <Card style={{ display: "grid", gap: 10 }}>
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Write your message to all clients..." style={inputStyle({ minHeight: 130, resize: "vertical" })} />
      <Button onClick={sendAll} disabled={sending || !clients.length} style={{ width: "100%" }}>{sending ? "Sending..." : `Send to all ${clients.length} client${clients.length === 1 ? "" : "s"}`}</Button>
    </Card>
  </div>;
}
function ClientIntakeAnswers({ client, selectClient }) {
  const [open, setOpen] = useState(false);
  const answers = client.intake?.answers || [];
  const submitted = answers.length > 0;
  return (
    <Card style={{ padding: 14 }}>
      <button onClick={() => submitted && setOpen((v) => !v)} style={{ width: "100%", background: "none", border: "none", padding: 0, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: submitted ? "pointer" : "default", fontFamily: BRAND.sans }}>
        <div style={{ textAlign: "left" }}>
          <div style={{ color: BRAND.text, fontWeight: 500, fontSize: 15 }}>{client.name}</div>
          <div style={{ color: submitted ? BRAND.green : BRAND.dim, fontSize: 12, fontWeight: 500, marginTop: 2 }}>{submitted ? `${answers.length} answer${answers.length === 1 ? "" : "s"}` : "Not submitted yet"}</div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span onClick={(e) => { e.stopPropagation(); selectClient(client); }} style={{ color: BRAND.gold, fontSize: 12, fontWeight: 500, cursor: "pointer" }}>Open client</span>
          {submitted && <span style={{ color: BRAND.dim, fontSize: 14 }}>{open ? "▾" : "▸"}</span>}
        </div>
      </button>
      {open && submitted && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}`, display: "grid", gap: 10 }}>
          {answers.map((a, i) => (
            <div key={i}>
              <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12, fontWeight: 500 }}>{a.question}</div>
              <div style={{ fontFamily: BRAND.sans, fontSize: 13, fontWeight: 500, color: BRAND.text, marginTop: 2 }}>{a.answer || "—"}</div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
export function CoachIntakeFormsScreen({ user: _user, clients, selectClient, onBack }) {
  const isDesktop = useCoachLayout() !== "phone"; // tablet-wide grids, not desktop-only
  const submitted = clients.filter((c) => c.intake?.answers?.length);
  const pending = clients.filter((c) => !c.intake?.answers?.length);
  return <div style={{ display: "grid", gap: 14 }}>
    <BackButton onClick={onBack} style={{ justifySelf: "start" }} />
    <div><div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 500, letterSpacing: "-0.01em" }}>Intake form</div><div style={{ color: BRAND.muted, fontSize: 13, fontWeight: 400, marginTop: 3 }}>The application every new client completes in-app. Tap a client below to see their answers.</div></div>

    {clients.length > 0 && (
      <div>
        <div style={{ color: BRAND.dim, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 8 }}>Client answers ({submitted.length} of {clients.length} submitted)</div>
        <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(auto-fit,minmax(320px,1fr))" : "minmax(0,1fr)", gap: 8, alignItems: "start" }}>
          {[...submitted, ...pending].map((c) => <ClientIntakeAnswers key={c.id} client={c} selectClient={selectClient} />)}
        </div>
      </div>
    )}

    <div>
      <div style={{ color: BRAND.dim, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 8 }}>Form questions</div>
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(auto-fit,minmax(320px,1fr))" : "minmax(0,1fr)", gap: 10, alignItems: "start" }}>
        {INTAKE_FORM.map((s) => <Card key={s.name}>
          <div style={{ color: BRAND.dim, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em" }}>{s.name}</div>
          <div style={{ display: "grid", gap: 8, marginTop: 10 }}>{s.fields.map((f) => <div key={f.id} style={{ borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}`, paddingTop: 8 }}><div style={{ fontWeight: 500, fontSize: 14 }}>{f.q}{f.req ? "" : "  (optional)"}</div>{f.options && <div style={{ color: BRAND.muted, fontSize: 12, fontWeight: 400, marginTop: 3 }}>{f.options.join("  ·  ")}</div>}{f.type === "rating" && <div style={{ color: BRAND.muted, fontSize: 12, fontWeight: 400, marginTop: 3 }}>Rating 1 to 5</div>}</div>)}</div>
        </Card>)}
      </div>
    </div>
  </div>;
}
export function CoachAutomationsScreen({ user, onBack }) {
  const DEFAULTS = { staleWorkout: true, staleWorkoutDays: 3, checkinReminder: true, paymentReminder: true, welcomeMessage: false };
  const [rules, setRules] = useState(null);
  useEffect(() => {
    supabase.from("trainer_data").select("data").eq("trainer_id", user.id).eq("section", "automations").maybeSingle().then(({ data }) => setRules({ ...DEFAULTS, ...(data?.data?.rules || {}) }));
  }, [user.id]);
  async function persist(next) { setRules(next); await upsertTrainerData(user.id, "automations", { rules: next }); }
  if (rules === null) return <div style={{ display: "grid", gap: 14 }}><BackButton onClick={onBack} style={{ justifySelf: "start" }} /><Skeleton /></div>;
  const Row = ({ k, title, desc }) => <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}`, paddingTop: 12, marginTop: 12 }}>
    <div><div style={{ fontWeight: 500, fontSize: 14 }}>{title}</div><div style={{ color: BRAND.muted, fontSize: 12, fontWeight: 400, marginTop: 2 }}>{desc}</div></div>
    <button onClick={() => persist({ ...rules, [k]: !rules[k] })} style={{ width: 46, height: 26, borderRadius: 999, border: "none", cursor: "pointer", background: rules[k] ? BRAND.green : BRAND.card2, position: "relative", flexShrink: 0 }}><span style={{ position: "absolute", top: 3, left: rules[k] ? 23 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left .2s" }} /></button>
  </div>;
  return <div style={{ display: "grid", gap: 14 }}>
    <BackButton onClick={onBack} style={{ justifySelf: "start" }} />
    <div><div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 500, letterSpacing: "-0.01em" }}>Automations</div><div style={{ color: BRAND.muted, fontSize: 13, fontWeight: 400, marginTop: 3 }}>Rules that keep clients on track in the background.</div></div>
    <Card style={{ paddingTop: 4 }}>
      <Row k="staleWorkout" title="Inactivity nudge" desc={`Remind clients who have not logged a workout in ${rules.staleWorkoutDays} days`} />
      <Row k="checkinReminder" title="Weekly check-in reminder" desc="Nudge clients whose weekly check-in is due" />
      <Row k="paymentReminder" title="Payment reminder" desc="Remind clients before a payment is due" />
      <Row k="welcomeMessage" title="Welcome message" desc="Auto-message new clients when they join" />
    </Card>
    <Card style={{ borderColor: `color-mix(in srgb, ${BRAND.blue} 40%, transparent)` }}><div style={{ color: BRAND.blue, fontWeight: 500, fontSize: 13 }}>Heads up</div><div style={{ color: BRAND.muted, fontSize: 12, fontWeight: 400, marginTop: 4, lineHeight: 1.5 }}>These rules are saved, but sending on a schedule needs a small Supabase scheduled function (cron), since the app cannot run timers while it is closed. Ask me to add it when you want automations to actually fire.</div></Card>
  </div>;
}


// Clients are a list, never cards (Denis, 2026-12-22): one grouped white
// list, hairline rows, 40px tiny picture. The big picture lives inside
// the client (ClientView coach header).
export function clientRowMeta(client, now = new Date()) {
  const pkg = activePackage(client);
  const type = client.clientType === "Online" ? "Online" : client.clientType === "Self-guided" ? "Self-guided" : "In person";
  const left = pkg ? `${packageLeft(pkg)} left` : null;
  const pay = paymentStatus(client);
  const next = upcomingSessions(client, now, 14)[0];
  let right = "";
  let rightColor = BRAND.muted;
  if (pay.color === BRAND.red || pay.color === BRAND.gold) { right = pay.label; rightColor = pay.color; }
  else if (next) {
    const today = isoDate(now);
    const tomorrow = isoDate(addDays(now, 1));
    const day = next.date === today ? "Today" : next.date === tomorrow ? "Tomorrow" : new Date(`${next.date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short" });
    right = `${day} ${next.time}`;
  } else if (pay.label !== "Not scheduled") right = pay.label;
  return { sub: [type, left].filter(Boolean).join(" · "), right, rightColor };
}
// One reason a client needs Denis, highest priority first. Used to sort
// Clients (needs-you first) and as the row's right-hand reason.
export function clientAttention(client, notifications = []) {
  const mine = notifications.filter((n) => n.client?.id === client.id).sort((a, b) => a.severity - b.severity)[0];
  if (mine) return { rank: mine.severity, reason: mine.type === "payment" ? "Payment due" : mine.type === "message" ? "Message" : mine.type === "birthday" ? "Birthday" : "Needs review", detail: mine.text };
  const pkg = activePackage(client);
  const left = pkg ? packageLeft(pkg) : null;
  if (left !== null && left <= 3) return { rank: 2, reason: left <= 0 ? "Renew now" : "Renew soon", detail: `${left} session${left === 1 ? "" : "s"} left` };
  const pay = paymentStatus(client);
  if (pay.color === BRAND.red || pay.color === BRAND.gold) return { rank: pay.color === BRAND.red ? 0 : 2, reason: pay.label, detail: pay.label };
  return null;
}
export function sortClientsNeedsFirst(clients, notifications = [], now = new Date()) {
  return [...clients].sort((a, b) => {
    const aa = clientAttention(a, notifications); const bb = clientAttention(b, notifications);
    if (aa && bb && aa.rank !== bb.rank) return aa.rank - bb.rank;
    if (aa && !bb) return -1;
    if (!aa && bb) return 1;
    const na = upcomingSessions(a, now, 30)[0]; const nb = upcomingSessions(b, now, 30)[0];
    if (na && nb) return `${na.date}${na.time}`.localeCompare(`${nb.date}${nb.time}`);
    if (na) return -1;
    if (nb) return 1;
    return a.name.localeCompare(b.name);
  });
}
export function ClientListRow({ client, onClick, last = false, attention = null }) {
  const meta = clientRowMeta(client);
  if (attention) { meta.right = attention.reason; meta.rightColor = attention.rank === 0 ? BRAND.red : BRAND.gold; }
  return (
    <button type="button" onClick={onClick} aria-label={`Open ${client.name}`} style={{
      fontFamily: BRAND.sans, width: "100%", minHeight: 62, display: "flex", alignItems: "center", gap: 12,
      padding: "10px 14px", background: "transparent", border: "none",
      borderBottom: last ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`,
      color: BRAND.text, cursor: "pointer", textAlign: "left", boxSizing: "border-box",
    }}>
      <ClientAvatar client={client} size={40} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontFamily: BRAND.display, fontSize: 14.5, fontWeight: 700, letterSpacing: "-0.02em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{client.name}</span>
        <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5, fontWeight: 500, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{meta.sub}</span>
      </span>
      {meta.right && <span style={{ color: meta.rightColor, fontSize: 11.5, fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0 }}>{meta.right}</span>}
      <span aria-hidden="true" style={{ color: BRAND.dim, fontSize: 16, lineHeight: 1, flexShrink: 0 }}>›</span>
    </button>
  );
}

function DestinationList({ title, sub, items, onOpen }) {
  const isMobile = useIsMobile(520);
  return <div style={{ display: "grid", gap: 12 }}>
    <div>
      <div style={{ fontFamily: BRAND.display, fontSize: 22, fontWeight: 800, letterSpacing: "-0.03em", color: BRAND.text }}>{title}</div>
      <div style={{ color: BRAND.muted, fontSize: 12.5, fontWeight: 500, marginTop: 3 }}>{sub}</div>
    </div>
    <div style={{ background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: "var(--radius-card-v2)", overflow: "hidden" }}>
      {items.map((t, i) => (
        <button key={t.key} onClick={() => onOpen(t.key)} aria-label={`Open ${t.name}`} style={{ fontFamily: BRAND.sans, width: "100%", minHeight: 62, display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: "transparent", border: "none", borderBottom: i === items.length - 1 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`, color: BRAND.text, cursor: "pointer", textAlign: "left", boxSizing: "border-box" }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: `color-mix(in srgb, ${t.color} 16%, transparent)`, display: "grid", placeItems: "center", flexShrink: 0 }}><CoachIcon name={t.icon} size={19} color={t.color} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontFamily: BRAND.display, fontSize: 14.5, fontWeight: 700, letterSpacing: "-0.02em" }}>{t.name}</span>
            <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5, fontWeight: 500, marginTop: 2 }}>{t.meta}</span>
          </span>
          <span aria-hidden="true" style={{ color: BRAND.dim, fontSize: 16 }}>›</span>
        </button>
      ))}
    </div>
    {isMobile && <div style={{ color: BRAND.dim, fontSize: 11.5 }}>Settings is the gear at the top.</div>}
  </div>;
}
export function CoachResourcesTab({ onOpen }) {
  return <DestinationList title="Resources" sub="Design programs and nutrition here, save them, assign to clients. You can also design inside each client." items={RESOURCE_ITEMS} onOpen={onOpen} />;
}
export function CoachBusinessTab({ clients, notifications, selectClient, onOpen }) {
  const renewals = sortClientsNeedsFirst(clients, notifications).filter((c) => clientAttention(c, notifications)).slice(0, 8);
  return <div style={{ display: "grid", gap: 14 }}>
    <DestinationList title="Business" sub="Money, packages and renewals. Coaching stays in Clients." items={BUSINESS_ITEMS} onOpen={onOpen} />
    {renewals.length > 0 && (
      <SectionCard title="Renewals and due" sub="Tap a client to open them">
        <div style={{ marginTop: 4 }}>
          {renewals.map((c, i) => <ClientListRow key={c.id} client={c} attention={clientAttention(c, notifications)} onClick={() => selectClient(c)} last={i === renewals.length - 1} />)}
        </div>
      </SectionCard>
    )}
  </div>;
}
// Legacy name kept for any old import; Tools is now Resources.
export const CoachToolsTab = CoachResourcesTab;

export function CoachBottomNav({ tab, setTab, unread }) {
  const activeIndex = COACH_NAV.findIndex((i) => i.key === tab);
  return (
    <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 90, display: "flex", justifyContent: "center", padding: "28px 14px max(12px, env(safe-area-inset-bottom))", background: "linear-gradient(to top, var(--page) 45%, transparent)", pointerEvents: "none" }}>
      <div className="glass-dock" style={{ position: "relative", flex: 1, maxWidth: 520, height: 64, borderRadius: 999, display: "flex", padding: 5, pointerEvents: "auto", boxSizing: "border-box", }}>
        {activeIndex >= 0 && <div aria-hidden="true" data-nav-bubble="true" className="glass-dock-pill liquid-dock-bubble" style={{ "--seg-count": COACH_NAV.length, transform: `translateX(${activeIndex * 100}%)` }} />}
        {COACH_NAV.map((item) => {
          const active = tab === item.key;
          const color = active ? BRAND.gold : BRAND.dim;
          return (
            <button key={item.key} onClick={() => setTab(item.key)} aria-current={active ? "page" : undefined} style={{ position: "relative", zIndex: 1, fontFamily: BRAND.sans, background: "transparent", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, flex: 1, minWidth: 0, padding: 0 }}>
              {item.icon === "gear" || item.icon === "home" ? <NavIcon name={item.icon} color={color} /> : <CoachIcon name={item.icon} size={21} color={color} />}
              {item.key === "review" && unread > 0 && <div style={{ position: "absolute", top: 2, right: "calc(50% - 20px)", minWidth: 16, height: 16, padding: "0 4px", borderRadius: 999, background: BRAND.yellow, color: "#000", fontSize: 9, fontWeight: 500, display: "grid", placeItems: "center", border: "2px solid var(--shell)" }}>{unread > 9 ? "9+" : unread}</div>}
              <div style={{ fontSize: 10, fontWeight: active ? 700 : 400, color: active ? BRAND.text : BRAND.dim, whiteSpace: "nowrap" }}>{item.label}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
export function CoachTile({ icon, name, meta, count, quiet, wide, isTablet, color = BRAND.gold, onClick }) {
  return (
    <button onClick={onClick} style={{
      fontFamily: BRAND.sans, background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: "var(--radius-card-v2)", color: BRAND.text,
      gridColumn: wide ? "1 / -1" : "auto",
      padding: isTablet ? 24 : 18, minHeight: wide ? (isTablet ? 110 : 96) : (isTablet ? 172 : 136), cursor: "pointer", position: "relative",
      display: "flex", flexDirection: wide ? "row" : "column", alignItems: wide ? "center" : "flex-start",
      justifyContent: wide ? "flex-start" : "space-between", gap: wide ? 16 : 0, textAlign: "left", minWidth: 0,
    }}>
      {count != null && !wide && (
        <div style={{ position: "absolute", top: isTablet ? 20 : 16, right: isTablet ? 20 : 16, minWidth: isTablet ? 26 : 22, height: isTablet ? 26 : 22, padding: "0 7px", borderRadius: 999, background: quiet ? "transparent" : color, border: quiet ? `${BRAND.hairline} solid ${BRAND.line}` : "none", color: quiet ? BRAND.dim : "var(--btn-ink)", fontSize: isTablet ? 13 : 11, fontWeight: 500, display: "grid", placeItems: "center" }}>{count}</div>
      )}
      <div style={{ width: isTablet ? 66 : 52, height: isTablet ? 66 : 52, borderRadius: isTablet ? BRAND.radiusCard : BRAND.radiusControl, background: `color-mix(in srgb, ${color} 18%, transparent)`, display: "grid", placeItems: "center", flexShrink: 0 }}>
        <CoachIcon name={icon} size={isTablet ? 32 : 26} color={color} />
      </div>
      <div style={{ flex: wide ? 1 : "none", width: wide ? "auto" : "100%", minWidth: 0, marginTop: wide ? 0 : "auto" }}>
        <div style={{ fontWeight: 500, fontSize: 15, color: BRAND.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</div>
        <div style={{ color: BRAND.muted, fontSize: 12, fontWeight: 400, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{meta}</div>
      </div>
      {wide && <NavIcon name="back" size={18} color={BRAND.dim} rotate={180} />}
    </button>
  );
}
export function coachStats(clients) {
  const lastSessionOf = (c) => (c.trainingLogs?.sessions || []).filter((s) => s.status === "completed" && s.date).map((s) => s.date).sort().pop();
  const cold = clients.filter((c) => {
    const last = lastSessionOf(c);
    const d = last ? daysSince(last) : (c.joinDate ? daysSince(c.joinDate) : null);
    return d !== null && d >= 7;
  });
  const scored = clients.map((c) => overallAdherence(c.program, c.trainingLogs)).filter((a) => a.total > 0);
  const adherence = scored.length ? Math.round(scored.reduce((s, a) => s + a.pct, 0) / scored.length) : null;
  const todayISO = isoDate(new Date());
  const sessionsToday = clients.reduce((n, c) => {
    const days = buildProgramDays(c.program, c.trainingLogs);
    return n + days.filter((d) => d.dateISO === todayISO && !d.isRest).length;
  }, 0);
  return { cold, adherence, sessionsToday, lastSessionOf };
}
export function CoachHome({ user, clients, notifications, onTile, onOpenClients, selectClient, updateClient }) {
  const isTablet = useCoachLayout() !== "phone";
  const { adherence } = coachStats(clients);
  const [agenda, setAgenda] = useState(null);
  useEffect(() => { let active = true; loadTodaysAgenda(clients, user.id).then((a) => { if (active) setAgenda(a); }); return () => { active = false; }; }, [clients, user.id]);
  const sessions = agenda?.sessions || [];
  const needsYou = notifications.slice(0, 6);
  const dateLabel = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const clientFor = (b) => clients.find((c) => c.id === b.clientId);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div>
        <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 800, letterSpacing: "-0.03em", color: BRAND.text }}>Today</div>
        <div style={{ color: BRAND.muted, fontSize: 12.5, fontWeight: 500, marginTop: 3 }}>{dateLabel} · {agenda ? `${sessions.length} session${sessions.length === 1 ? "" : "s"}` : "Loading sessions"} · {notifications.length} to review</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: isTablet ? "1fr 1fr" : "minmax(0,1fr)", gap: 12, alignItems: "start" }}>
        <SectionCard title="On today" sub="Tap a session to open the client" pill={agenda ? String(sessions.length) : undefined}>
          {agenda && sessions.length === 0 && <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 8 }}>No sessions today.</div>}
          {!agenda && <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 8 }}>Loading…</div>}
          <div style={{ marginTop: 4 }}>
            {sessions.map((b, i) => { const c = clientFor(b); return (
              <ListRow key={b.id} icon={initials(b.title || "?")} title={`${b.time || ""}  ${b.title || "Session"}`.trim()} sub={b.hasInjury ? "Watch injury note" : (b.type || "Client session")} value={c ? "Open" : ""} onClick={c ? () => selectClient(c) : undefined} last={i === sessions.length - 1} />
            ); })}
          </div>
          <button onClick={() => onTile("calendar")} style={{ marginTop: 10, background: "none", border: "none", padding: 0, color: BRAND.gold, fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>Open calendar ›</button>
        </SectionCard>
        <SectionCard title="Needs you" sub="Highest priority first, tap to open that client" pill={notifications.length ? String(notifications.length) : undefined}>
          {needsYou.length === 0 && <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 8 }}>Nothing needs you right now.</div>}
          <div style={{ marginTop: 4 }}>
            {needsYou.map((n, i) => (
              <ListRow key={n.id} icon={initials(n.client.name)} iconBg={n.severity === 0 ? BRAND.redBg : BRAND.yellowBg} iconColor={n.severity === 0 ? BRAND.red : BRAND.yellow} title={n.client.name} sub={n.text} value="Review" onClick={() => selectClient(n.client)} last={i === needsYou.length - 1} />
            ))}
          </div>
          {notifications.length > 0 && <button onClick={() => onTile("review")} style={{ marginTop: 10, background: "none", border: "none", padding: 0, color: BRAND.gold, fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>Open Review ›</button>}
        </SectionCard>
      </div>
      <SectionCard title="This week" sub="Quiet numbers, detail lives in Business">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 12, marginTop: 8 }}>
          {[
            { label: "Clients", value: String(clients.length), onClick: onOpenClients },
            { label: "Sessions today", value: agenda ? String(sessions.length) : "…", onClick: () => onTile("calendar") },
            { label: "Adherence", value: adherence != null ? `${adherence}%` : "—" },
            { label: "To review", value: String(notifications.length), onClick: () => onTile("review") },
          ].map((x) => (
            <button key={x.label} onClick={x.onClick} disabled={!x.onClick} style={{ fontFamily: BRAND.sans, textAlign: "left", background: "transparent", border: "none", padding: 0, cursor: x.onClick ? "pointer" : "default", color: BRAND.text }}>
              <div style={{ color: BRAND.dim, fontSize: 10.5, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>{x.label}</div>
              <div style={{ fontFamily: BRAND.display, fontSize: 22, fontWeight: 800, marginTop: 3 }}>{x.value}</div>
            </button>
          ))}
        </div>
      </SectionCard>
      <WhatsAppHomeCard trainerId={user.id} clients={clients} onOpen={() => onTile("whatsapp")} />
      <CoachSessionsToday clients={clients} updateClient={updateClient} />
    </div>
  );
}
export function CoachTemplates({ user, clients, refresh, onBack }) {
  const isDesktop = useCoachLayout() !== "phone"; // tablet-wide grids, not desktop-only
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [assigningTemplate, setAssigningTemplate] = useState(null);
  const [assignClientId, setAssignClientId] = useState("");
  const [assigning, setAssigning] = useState(false);
  useEffect(() => {
    let active = true;
    loadTrainerTemplates(user.id).then((list) => { if (active) { setTemplates(list); setLoading(false); } });
    return () => { active = false; };
  }, [user.id]);
  async function save(next) { setTemplates(next); await upsertTrainerData(user.id, "templates", { templates: next }); }
  async function remove(t) {
    if (!await confirmDialog(`Delete the template "${t.name}"? Programs already assigned to clients are not affected.`, { danger: true, confirmLabel: "Delete" })) return;
    save(templates.filter((x) => x.id !== t.id));
  }
  async function saveEditedTemplate(updatedProgram) {
    if (editingTemplate.builtin) {
      // Built-in designed templates stay clean: edits save as your copy.
      const copy = { id: uid(), name: updatedProgram.name || editingTemplate.name, goal: updatedProgram.goal || editingTemplate.goal, weeks: updatedProgram.weeks.length, program: updatedProgram, savedAt: isoDate(), sourceTemplateId: editingTemplate.sourceTemplateId };
      await save([...templates, copy]);
      showToast(`Saved "${copy.name}" to your templates.`, "success");
    } else {
      const next = templates.map((t) => (t.id === editingTemplate.id ? { ...t, name: updatedProgram.name || t.name, goal: updatedProgram.goal, weeks: updatedProgram.weeks.length, program: updatedProgram } : t));
      await save(next);
    }
    setEditingTemplate(null);
  }
  const builtinTemplates = useMemo(() => SELF_GUIDED_TEMPLATES.map((t) => ({
    id: `builtin-${t.id}`, sourceTemplateId: t.id, builtin: true,
    name: t.name, goal: t.goal, days: t.days, level: t.level,
    equipment: t.equipment, duration: t.duration, description: t.description, weeks: 8,
    program: programFromSelfGuidedTemplate(t, {}),
  })), []);
  function startAssign(t) { setAssigningTemplate(t); setAssignClientId(""); }
  async function confirmAssign() {
    const client = clients.find((c) => c.id === assignClientId);
    if (!client) return;
    if (!await confirmDialog(`Assign "${assigningTemplate.name}" to ${client.name}? ${client.program ? "This replaces their current program." : ""} Logged history is never touched.`, { confirmLabel: "Assign" })) return;
    setAssigning(true);
    const nextProgram = { ...cloneWithNewIds(assigningTemplate.program), id: uid(), name: programNameForClient(assigningTemplate.program?.name, client.name), startDate: isoDate(), templateId: assigningTemplate.sourceTemplateId || assigningTemplate.id };
    const { error } = await upsertSection(client.id, "program", nextProgram);
    setAssigning(false);
    if (error) { showToast(error.message || "Couldn't assign that template. Check your connection and try again.", "error"); return; }
    showToast(`Assigned "${assigningTemplate.name}" to ${client.name}.`, "success");
    setAssigningTemplate(null);
    await refresh?.();
  }
  if (editingTemplate) {
    return <ProgramBuilder
      client={{ id: null, trainer_id: user.id, name: editingTemplate.name, goal: editingTemplate.goal }}
      program={editingTemplate.program}
      onClose={() => setEditingTemplate(null)}
      onSave={saveEditedTemplate}
    />;
  }
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <BackButton onClick={onBack} style={{ justifySelf: "start" }} />
      <div>
        <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 500, letterSpacing: "-0.01em" }}>Templates</div>
        <div style={{ color: BRAND.muted, fontSize: 13, fontWeight: 400, marginTop: 3 }}>{builtinTemplates.length} designed programs · {templates.length} saved by you</div>
      </div>
      <div style={{ fontFamily: BRAND.display, fontSize: 17, fontWeight: 600 }}>Designed templates</div>
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(auto-fit,minmax(320px,1fr))" : "minmax(0,1fr)", gap: 14, alignItems: "start" }}>
      {builtinTemplates.map((t) => {
        const isAssigning = assigningTemplate?.id === t.id;
        return (
          <Card key={t.id} flat style={{ padding: 14 }}>
            <div style={{ fontWeight: 500, fontSize: 16 }}>{t.name}</div>
            <div style={{ color: BRAND.muted, fontSize: 12, marginTop: 3 }}>{t.days} days a week · 8 weeks · {t.goal} · {t.level} · {t.equipment}</div>
            <div style={{ color: BRAND.muted, fontSize: 13, lineHeight: 1.55, marginTop: 8 }}>{t.description}</div>
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <Button onClick={() => (isAssigning ? setAssigningTemplate(null) : startAssign(t))} style={{ fontSize: 12, padding: "8px 14px" }}>{isAssigning ? "Cancel" : "Assign to client"}</Button>
              <Button variant="dark" onClick={() => setEditingTemplate(t)} style={{ fontSize: 12, padding: "8px 14px" }}>View / Edit</Button>
            </div>
            {isAssigning && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, paddingTop: 12, borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}` }}>
                <select value={assignClientId} onChange={(e) => setAssignClientId(e.target.value)} style={inputStyle({ maxWidth: 280, flex: 1 })}>
                  <option value="">Choose a client...</option>
                  {[...clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}{c.program ? " (has a program)" : ""}</option>)}
                </select>
                <Button disabled={!assignClientId || assigning} onClick={confirmAssign}>{assigning ? "Assigning..." : "Confirm assign"}</Button>
              </div>
            )}
          </Card>
        );
      })}
      </div>
      <div style={{ fontFamily: BRAND.display, fontSize: 17, fontWeight: 600, marginTop: 6 }}>Your saved templates</div>
      {loading && <Skeleton />}
      {!loading && templates.length === 0 && (
        <Card>
          <div style={{ color: BRAND.text, fontWeight: 500, marginBottom: 6 }}>No saved templates yet</div>
          <div style={{ color: BRAND.muted, fontSize: 13, lineHeight: 1.55 }}>
            Edit a designed template above and save it as your copy, or open a client, build a program, then hit <b style={{ color: BRAND.gold, fontWeight: 500 }}>Save as Template</b> in the builder.
          </div>
        </Card>
      )}
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "repeat(auto-fit,minmax(320px,1fr))" : "minmax(0,1fr)", gap: 14, alignItems: "start" }}>
      {templates.map((t) => {
        const usedBy = clients.filter((c) => c.program?.templateId === t.id).length;
        const isAssigning = assigningTemplate?.id === t.id;
        return (
          <Card key={t.id} flat style={{ padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 500, fontSize: 16 }}>{t.name}</div>
                <div style={{ color: BRAND.muted, fontSize: 12, fontWeight: 400, marginTop: 3 }}>
                  {[t.goal, `${t.weeks} week${t.weeks === 1 ? "" : "s"}`, t.savedAt ? `saved ${String(t.savedAt).slice(0, 10)}` : null].filter(Boolean).join(" · ")}
                  {usedBy > 0 ? ` · used by ${usedBy}` : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Button onClick={() => (isAssigning ? setAssigningTemplate(null) : startAssign(t))} style={{ fontSize: 12, padding: "8px 14px" }}>{isAssigning ? "Cancel" : "Assign"}</Button>
                <Button variant="dark" onClick={() => setEditingTemplate(t)} style={{ fontSize: 12, padding: "8px 14px" }}>Edit</Button>
                <Button variant="red" onClick={() => remove(t)} style={{ fontSize: 12, padding: "8px 14px" }}>Delete</Button>
              </div>
            </div>
            {isAssigning && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, paddingTop: 12, borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}` }}>
                <select value={assignClientId} onChange={(e) => setAssignClientId(e.target.value)} style={inputStyle({ maxWidth: 280, flex: 1 })}>
                  <option value="">Choose a client...</option>
                  {[...clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}{c.program ? " (has a program)" : ""}</option>)}
                </select>
                <Button disabled={!assignClientId || assigning} onClick={confirmAssign}>{assigning ? "Assigning..." : "Confirm assign"}</Button>
              </div>
            )}
          </Card>
        );
      })}
      </div>
      <Card style={{ background: BRAND.card2 }}>
        <div style={{ color: BRAND.muted, fontSize: 12, fontWeight: 400, lineHeight: 1.55 }}>
          Hit <b style={{ color: BRAND.gold, fontWeight: 500 }}>Assign</b> above to send a template straight to a client, or open a client → Program → Edit Program → <b style={{ color: BRAND.gold, fontWeight: 500 }}>Load from template</b> to load it into a program you're already editing.
        </div>
      </Card>
    </div>
  );
}
export function CoachAnalytics({ clients, selectClient, onBack }) {
  const isMobile = useIsMobile(520);
  const isDesktop = useCoachLayout() !== "phone"; // tablet-wide grids, not desktop-only
  const { cold, adherence, lastSessionOf } = coachStats(clients);
  const thisMonth = new Date().toISOString().slice(0, 7);
  const pbsThisMonth = clients.reduce((n, c) => n + recentPBsAcrossHistory(c.trainingLogs, 20).filter((pb) => pb.date && pb.date.slice(0, 7) === thisMonth).length, 0);
  const overduePayments = clients.filter((c) => c.clientType === "Online" && paymentStatus(c).label?.toLowerCase().includes("overdue")).length;
  // Completed sessions bucketed into the last 8 calendar weeks, across every client.
  const weeks = [];
  const thisMonday = startOfWeek(new Date());
  for (let i = 7; i >= 0; i--) {
    const start = addDays(thisMonday, -i * 7);
    weeks.push({ start, startISO: isoDate(start), endISO: isoDate(addDays(start, 6)), count: 0 });
  }
  clients.forEach((c) => {
    (c.trainingLogs?.sessions || []).forEach((s) => {
      if (s.status !== "completed" || !s.date) return;
      const bucket = weeks.find((w) => s.date >= w.startISO && s.date <= w.endISO);
      if (bucket) bucket.count += 1;
    });
  });
  const maxWeek = Math.max(1, ...weeks.map((w) => w.count));
  const total = weeks.reduce((n, w) => n + w.count, 0);
  const rows = clients
    .map((c) => ({ client: c, adherence: overallAdherence(c.program, c.trainingLogs), last: lastSessionOf(c) }))
    .sort((a, b) => (a.adherence.pct || 0) - (b.adherence.pct || 0));
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <BackButton onClick={onBack} style={{ justifySelf: "start" }} />
      <HeroCard
        eyebrow="Analytics · last 8 weeks"
        value={`${total} sessions`}
        support={`Completed across ${clients.length} client${clients.length === 1 ? "" : "s"}${cold.length ? ` · ${cold.length} going cold` : " · nobody going cold"}.`}
        stats={[
          { label: "Adherence", value: adherence != null ? `${adherence}%` : "—" },
          { label: "PBs this month", value: String(pbsThisMonth) },
          { label: "Overdue", value: String(overduePayments) },
        ]}
      />
      <KpiRow columns={isMobile ? 2 : 4} items={[
        { label: "Sessions", value: String(total), delta: "Last 8 weeks" },
        { label: "Avg adherence", value: adherence != null ? `${adherence}%` : "—", delta: adherence != null ? "Program average" : "No program data yet" },
        { label: "Going cold", value: String(cold.length), delta: cold.length ? "7+ days quiet" : "All active", deltaTone: cold.length ? "warn" : "good" },
        { label: "Payments overdue", value: String(overduePayments), delta: overduePayments ? "Chase first" : "All paid up", deltaTone: overduePayments ? "warn" : "good" },
      ]} />
      <div style={{ display: "grid", gridTemplateColumns: isDesktop ? "1fr 1fr" : "minmax(0,1fr)", gap: 14, alignItems: "start" }}>
      <SectionCard title="Sessions per week" sub="Completed, last 8 weeks" pill={weeks.length ? `${weeks[weeks.length - 1].count} this week` : undefined}>
          <div style={{ marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 110 }}>
            {weeks.map((w, i) => {
              const isLast = i === weeks.length - 1;
              return (
                <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 4 }}>
                  <div style={{ fontFamily: BRAND.display, color: isLast ? BRAND.text : BRAND.dim, fontSize: 11, fontWeight: 700 }}>{w.count}</div>
                  <div style={{ width: "100%", height: `${Math.max(3, (w.count / maxWeek) * 70)}%`, background: isLast ? "var(--btn-bg)" : "var(--chip)", borderRadius: "6px 6px 0 0" }} />
                  <div style={{ color: BRAND.dim, fontSize: 9, fontWeight: 400 }}>{isLast ? "Now" : `-${weeks.length - 1 - i}`}</div>
                </div>
              );
            })}
          </div>
          </div>
      </SectionCard>
      <SectionCard title="Adherence by client" sub="Lowest first, tap to open">
          <div style={{ marginTop: 4 }}>
          {rows.length === 0 && <div style={{ color: BRAND.muted, fontSize: 13 }}>No clients yet.</div>}
          {rows.map(({ client, adherence: a, last }, i) => {
            const pct = a.total ? a.pct : 0;
            const days = last ? daysSince(last) : null;
            const warn = pct < 70 || (days !== null && days >= 7);
            return (
              <div key={client.id} role="button" tabIndex={0} aria-label={`Open ${client.name}`} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); selectClient(client); } }} onClick={() => selectClient(client)} style={{ padding: "10px 0", borderTop: i === 0 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}`, cursor: "pointer" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  <span style={{ fontWeight: 500, fontSize: 13 }}>{client.name}</span>
                  <span style={{ color: warn ? BRAND.yellow : BRAND.muted, fontSize: 12, fontWeight: 500 }}>
                    {a.total ? `${pct}%` : "No program"}{days !== null ? ` · ${days}d ago` : ""}
                  </span>
                </div>
                <ProgressBar value={pct} color={warn ? BRAND.yellow : BRAND.green} height={8} />
              </div>
            );
          })}
          </div>
      </SectionCard>
      </div>
    </div>
  );
}
export function CoachSettingsTab({ user, trainer, onEditProfile, clientsCount, syncStatus, onOpenTool }) {
  const coachLayout = useCoachLayout();
  const [busy, setBusy] = useState(false);
  const trainerPhotoUrl = usePhotoUrl(trainer?.photo);
  async function logout() { setBusy(true); await supabase.auth.signOut(); }
  const syncLabel = syncStatus === "offline" ? "Offline" : syncStatus === "syncing" ? "Syncing" : "Synced";
  return (
    <div style={{ display: "grid", gap: 14, gridTemplateColumns: coachLayout === "phone" ? "minmax(0,1fr)" : "repeat(auto-fit,minmax(320px,1fr))", alignItems: "start" }}>
      <div style={{ gridColumn: "1 / -1", display: "grid", gap: 14 }}>
      <SettingsTitle>Settings</SettingsTitle>
      <SettingsProfileHeader
        onClick={onEditProfile}
        name={trainer?.name || user.email?.split("@")[0]}
        lines={["Online Fitness Coach", user.email]}
        avatar={(
          <span style={{ fontFamily: BRAND.display, width: 54, height: 54, borderRadius: "50%", background: `linear-gradient(135deg, ${BRAND.accentDeep}, ${BRAND.gold})`, overflow: "hidden", display: "grid", placeItems: "center", color: BRAND.btnInk, fontWeight: 700, fontSize: 18, flexShrink: 0 }}>
            {trainerPhotoUrl ? <img src={trainerPhotoUrl} alt="Coach" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(trainer?.name || user.email)}
          </span>
        )}
      />
      </div>
      <SettingsGroup label="Appearance">
        <SettingsRow icon="moon" color={BRAND.gold} title="Theme" right={<ThemeToggle />} last />
      </SettingsGroup>
      <SettingsGroup label="Business">
        <SettingsRow coachIcon="payments" color={BRAND.yellow} title="Payments" sub="Cash · client payments" onClick={() => onOpenTool?.("payments")} />
        <SettingsRow icon="progress" color={BRAND.muted} title="Finances" sub="Income, burn, owner pay" onClick={() => onOpenTool?.("finances")} />
        <SettingsRow coachIcon="automations" color={BRAND.blue} title="Automations" sub="Reminders & follow-ups" onClick={() => onOpenTool?.("automations")} last />
      </SettingsGroup>
      <SettingsGroup label="Account">
        <SettingsRow coachIcon="clients" color={BRAND.orange} title="Active clients" value={String(clientsCount)} />
        <SettingsRow icon="checkcircle" color={BRAND.muted} title="Sync" value={syncLabel} last />
      </SettingsGroup>
      <div style={{ gridColumn: "1 / -1" }}><SettingsLogout onClick={logout} busy={busy} /></div>
    </div>
  );
}

// `tab`/`setTab` and `screen`/`setScreen` are optionally controlled: pass
// them (e.g. from a router route) to drive navigation externally, or omit
// them to fall back to this component's own internal state - unchanged
// from how it always worked before routes existed.
export function CoachDashboard({ user, trainer, setTrainer, clients: allClients, setClients, selectClient, refresh, syncStatus = "online", tab: tabProp, setTab: setTabProp, screen: screenProp, setScreen: setScreenProp }) {
  const trainerPhotoUrl = usePhotoUrl(trainer?.photo);
  // Private mode now only locks personal finances (5 taps on the
  // "Clients" title). Every client type is always visible and creatable.
  const privateOn = usePrivateUnlocked();
  const clients = allClients;
  const [secretTap] = useState(() => makeSecretTap(() => setPrivateUnlocked(!isPrivateUnlocked())));
  const [showAdd, setShowAdd] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [tabState, setTabState] = useState("today");
  const tab = tabProp !== undefined ? tabProp : tabState;
  const setTab = setTabProp || setTabState;
  const [clientTypeFilter, setClientTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("needs");
  const [screenState, setScreenState] = useState(null); // templates | calendar | analytics | trials
  const TOOL_KEYS = ["templates","calendar","analytics","trials","exercise_library","content","payments","forms","broadcast","automations","challenges","buddypairs","packages","finances","foods","whatsapp","nutrition_dashboard"];
  const screen = screenProp !== undefined ? screenProp : (screenState || (TOOL_KEYS.includes(tab) ? tab : null));
  const setScreen = setScreenProp || setScreenState;
  const [toolOrigin, setToolOrigin] = useState("resources");
  const [navStack, setNavStack] = useState([]);
  function openTool(k, origin) {
    setToolOrigin(origin);
    setNavStack((stack) => pushHistory(stack, origin, `tool:${k}`));
    setScreen(k);
    setTab(k);
  }
  const [query, setQuery] = useState("");
  const [templatesCount, setTemplatesCount] = useState(0);
  const [trialsCount, setTrialsCount] = useState(0);
  const isMobile = useIsMobile(520);
  const coachLayout = useCoachLayout();
  const isPhoneShell = coachLayout === "phone";
  const isTablet = coachLayout === "rail";
  // Dedicated desktop web layout at computer width only (>=1180px);
  // phone/tablet render exactly as before.
  const isDesktopWeb = useCoachDesktop();
  const typeFilter = clientTypeFilter;
  function adherenceSortValue(c) { const a = overallAdherence(c.program, c.trainingLogs); return a.total > 0 ? a.pct : 101; }
  const notifications = computeNotifications(clients);
  const mainTab = tab === "home" ? "today" : tab === "tools" ? "resources" : tab === "alerts" ? "review" : tab;
  const filtered = clients.filter((c) => c.name.toLowerCase().includes(query.toLowerCase())
    && (query.trim() || typeFilter === "all" || (typeFilter === "needs" ? !!clientAttention(c, notifications) : (c.clientType || "1:1") === typeFilter)));
  const sorted = sortBy === "name" ? [...filtered].sort((a, b) => a.name.localeCompare(b.name))
    : sortBy === "adherence" ? [...filtered].sort((a, b) => adherenceSortValue(a) - adherenceSortValue(b))
    : sortClientsNeedsFirst(filtered, notifications);
  // Used by the buddy pair slot view, which mounts two ProgramTab instances
  // (one per member) side by side - each needs its own updateClient so a
  // set logged for one member never touches the other's local state.
  function updateClientLocal(updated) { setClients((prev) => prev.map((c) => (c.id === updated.id ? updated : c))); }
  useEffect(() => {
    let active = true;
    loadTrainerTemplates(user.id).then((list) => { if (active) setTemplatesCount(list.length); });
    supabase.from("trainer_data").select("data").eq("trainer_id", user.id).eq("section", "trials").maybeSingle()
      .then(({ data }) => { if (active) setTrialsCount((data?.data?.trials || []).length); });
    return () => { active = false; };
  }, [user.id, screen]);
  async function createClient(form) {
    const problem = validateClientSetup(form);
    if (problem) { showToast(problem, "warn"); return; }
    if (typeof navigator !== "undefined" && !navigator.onLine) { showToast("You're offline. Creating a new client needs an internet connection - please try again once you're back online.", "warn"); return; }
    const color = form.color || getClientColor(uid(), clients.length);
    const invite_code = makeInviteCode();
    const payload = { trainer_id: user.id, name: form.name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim(), age: ageFromBirthday(form.profile.birthday) || 0, weight_kg: Number(form.weight || 0), goal: form.profile.goals?.[0] || "General Fitness", color, invite_code, invite_status: "not_sent" };
    const { data, error } = await supabase.from("clients").insert(payload).select("*").single();
    if (error) { showToast(error.message, "error"); return; }
    let profile = applyClientType(form.profile, form.profile.clientType);
    try {
      if (form.photoFile) {
        const blob = await compressImage(form.photoFile);
        const path = await uploadClientPhoto(data.id, "profile", blob);
        profile = { ...profile, photo: path };
      }
      await upsertSection(data.id, "profile", profile);
      const pkg = initialPackage({ ...form, profile }, uid());
      if (pkg) await upsertSection(data.id, "packages", [pkg]);
    } catch (error) {
      showToast(`${form.name} was created, but saving their photo/profile details failed: ${error.message || "please add them from the client's Profile tab."}`, "error");
    }
    setShowAdd(false);
    showToast(`${form.name} created. Invite code ${invite_code}, send it from their Invite tab.`);
    await refresh();
  }
  async function convertTrialToClient(trial) {
    if (typeof navigator !== "undefined" && !navigator.onLine) { showToast("You're offline. Converting a trial needs an internet connection - please try again once you're back online.", "warn"); return null; }
    const color = getClientColor(uid(), clients.length);
    const invite_code = makeInviteCode();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(trial.email || "").trim())) { showToast("Add the client email first. It becomes their login.", "warn"); return null; }
    const payload = { trainer_id: user.id, name: trial.name, email: trial.email.trim().toLowerCase(), phone: (trial.phone || "").trim(), age: 0, weight_kg: 0, goal: trial.goal ? trial.goal.slice(0, 60) : "General Fitness", color, invite_code, invite_status: "not_sent" };
    const { data, error } = await supabase.from("clients").insert(payload).select("*").single();
    if (error) { showToast(error.message, "error"); return null; }
    const profile = {
      ...emptyProfile(),
      injuries: trial.injuries || "",
      medicalIssues: trial.medicalIssues || "",
      barriers: trial.barriers || "",
      sleep: trial.sleep || "",
      neat: trial.neat || "",
    };
    await upsertSection(data.id, "profile", profile);
    await upsertSection(data.id, "trial", trial);
    await refresh();
    return data.id;
  }
  // Back = previous screen (origin tab), fallback Tools on deep link.
  function goHome() {
    const { target, stack } = popHistory(navStack, toolOrigin || "resources");
    setNavStack(stack);
    setScreen(null);
    setTab(target);
  }
  let body;
  if (screen === "templates") body = <CoachTemplates user={user} clients={clients} refresh={refresh} onBack={goHome} />;
  else if (screen === "calendar") body = <><BackButton onClick={goHome} style={{ marginBottom: 12 }} /><Calendar clients={clients} user={user} updateClient={updateClientLocal} /></>;
  else if (screen === "analytics") body = <CoachAnalytics clients={clients} selectClient={selectClient} onBack={goHome} />;
  else if (screen === "trials") body = <><BackButton onClick={goHome} style={{ marginBottom: 12 }} /><Trials user={user} onConvert={convertTrialToClient} /></>;
  else if (screen === "exercise_library") body = <ExerciseLibraryScreen trainerId={user.id} onBack={goHome} />;
  else if (screen === "content") body = <CoachContentScreen user={user} onBack={goHome} />;
  else if (screen === "payments") body = <CoachPaymentsScreen clients={clients} selectClient={selectClient} onBack={goHome} />;
  else if (screen === "forms") body = <CoachIntakeFormsScreen user={user} clients={clients} selectClient={selectClient} onBack={goHome} />;
  else if (screen === "broadcast") body = <CoachBroadcastScreen clients={clients} refresh={refresh} onBack={goHome} />;
  else if (screen === "automations") body = <CoachAutomationsScreen user={user} onBack={goHome} />;
  else if (screen === "challenges") body = <CoachChallengesScreen clients={clients} updateClient={updateClientLocal} coachName={trainer?.name ? `Coach ${String(trainer.name).split(" ")[0]}` : ""} onBack={goHome} />;
  else if (screen === "buddypairs") body = <BuddyPairsScreen user={user} clients={clients} updateClient={updateClientLocal} onBack={goHome} />;
  else if (screen === "packages") body = <PackageDesigner user={user} clients={clients} updateClient={updateClientLocal} onBack={goHome} />;
  else if (screen === "finances") body = <FinancesScreen user={user} clients={clients} privateUnlocked={privateOn} selectClient={selectClient} onBack={goHome} />;
  else if (screen === "foods") body = <FoodsLibraryScreen trainerId={user.id} onBack={goHome} />;
  else if (screen === "whatsapp") body = <WhatsAppMessagesScreen trainerId={user.id} clients={clients} updateClient={updateClientLocal} onBack={goHome} />;
  else if (screen === "nutrition_dashboard") body = <CoachNutritionDashboard clients={clients} selectClient={selectClient} updateClient={updateClientLocal} onBack={goHome} />;
  else if (mainTab === "today" && isDesktopWeb) body = (
    <DesktopToday
      user={user} trainerName={trainer?.name || "Denis"} clients={clients} notifications={notifications}
      attentionFor={(c) => clientAttention(c, notifications)}
      onTile={(k) => (k === "review" || k === "calendar" || k === "business" ? setTab(k) : openTool(k, "today"))}
      onOpenClients={() => setTab("clients")}
      selectClient={selectClient} updateClient={updateClientLocal}
    />
  );
  else if (mainTab === "today") body = (
    <CoachHome
      updateClient={updateClientLocal}
      trainer={trainer} user={user} clients={clients} notifications={notifications}
      templatesCount={templatesCount} trialsCount={trialsCount}
      onTile={(k) => (k === "review" || k === "calendar" ? setTab(k) : openTool(k, "today"))} onOpenClients={() => setTab("clients")}
      selectClient={selectClient}
    />
  );
  else if (mainTab === "clients" && isDesktopWeb) body = (
    <DesktopClients
      clients={clients} notifications={notifications}
      attentionFor={(c) => clientAttention(c, notifications)}
      selectClient={selectClient} onAddClient={() => setShowAdd(true)}
      onTitleClick={secretTap} privateOn={privateOn} onLock={() => setPrivateUnlocked(false)}
    />
  );
  else if (mainTab === "clients") body = (
    <div style={{ display: "grid", gap: 14 }}>
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div onClick={secretTap} style={{ fontFamily: BRAND.display, fontSize: 19, fontWeight: 700, letterSpacing: "-0.03em", color: BRAND.text, userSelect: "none", WebkitUserSelect: "none", WebkitTapHighlightColor: "transparent" }}>Clients</div>
          {privateOn && (
            <button type="button" aria-label="Lock" title="Lock personal finances" onClick={() => setPrivateUnlocked(false)}
              style={{ width: 36, height: 36, borderRadius: 999, border: `${BRAND.hairline} solid ${BRAND.line}`, background: BRAND.card2, color: BRAND.muted, display: "grid", placeItems: "center", cursor: "pointer" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            </button>
          )}
        </div>
        <div style={{ color: BRAND.muted, fontSize: 12.5, fontWeight: 500, marginTop: 3 }}>{filtered.length} shown · sorted by who needs you</div>
      </div>
      <SegmentedControl options={[{ key: "needs", label: "Needs you" }, { key: "all", label: "All" }, { key: "1:1", label: "In person" }, { key: "Online", label: "Online" }, { key: "Self-guided", label: "Self-guided" }]} value={clientTypeFilter} onChange={setClientTypeFilter} />
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr auto auto", gap: 10 }}>
        <input className="liquid-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search clients..." style={inputStyle()} />
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={inputStyle({ width: "auto" })}>
          <option value="needs">Sort: Needs you</option>
          <option value="name">Sort: Name</option>
          <option value="adherence">Sort: Adherence</option>
        </select>
        <Button onClick={() => setShowAdd(true)}>+ Add client</Button>
      </div>
      {sorted.length > 0 && (
        <div data-clients-list="true" style={{ background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: "var(--radius-card-v2)", overflow: "hidden" }}>
          {sorted.map((c, i) => <ClientListRow key={c.id} client={c} attention={clientAttention(c, notifications)} onClick={() => selectClient(c)} last={i === sorted.length - 1} />)}
        </div>
      )}
      {filtered.length === 0 && <SectionCard title="No clients here" sub={query ? "Nothing matches that search." : "Add your first client to get started."} />}
    </div>
  );
  else if (mainTab === "resources" && isDesktopWeb) body = <DesktopResources onOpen={(k) => openTool(k, "resources")} templatesCount={templatesCount} />;
  else if (mainTab === "resources") body = <CoachResourcesTab onOpen={(k) => openTool(k, "resources")} />;
  else if (mainTab === "business" && isDesktopWeb) body = <DesktopBusiness clients={clients} notifications={notifications} attentionFor={(c) => clientAttention(c, notifications)} selectClient={selectClient} onOpen={(k) => openTool(k, "business")} />;
  else if (mainTab === "business") body = <CoachBusinessTab clients={clients} notifications={notifications} selectClient={selectClient} onOpen={(k) => openTool(k, "business")} />;
  else if (mainTab === "calendar") body = <Calendar clients={clients} user={user} updateClient={updateClientLocal} />;
  else if (mainTab === "review" && isDesktopWeb) body = <DesktopReview notifications={notifications} selectClient={selectClient} onOpen={(k) => openTool(k, "review")} />;
  else if (mainTab === "review") body = <div style={{ display: "grid", gap: 14 }}><NotificationsTab notifications={notifications} selectClient={selectClient} /><DestinationList title="Messages" sub="WhatsApp queue and broadcast" items={REVIEW_ITEMS} onOpen={(k) => openTool(k, "review")} /></div>;
  else body = <CoachSettingsTab user={user} trainer={trainer} onEditProfile={() => setShowSettings(true)} clientsCount={clients.length} syncStatus={syncStatus} onOpenTool={(k) => openTool(k, "settings")} />;
  return (
    <CoachSidebarShell clientsCount={clients.length} reviewCount={notifications.length} coachName={trainer?.name || "Denis"} activeKey={screen ? coachNavHome(screen) : mainTab}>
    <div data-app="coach" data-coach-desktop={isDesktopWeb ? "true" : undefined} style={{ minHeight: "100dvh", background: BRAND.bg, color: BRAND.text, fontFamily: BRAND.sans, paddingBottom: isPhoneShell ? 96 : 0 }}>
      <header className={isDesktopWeb ? "desktop-header" : undefined} style={{ position: "sticky", top: 0, zIndex: 50, background: "color-mix(in srgb, var(--page) 93%, transparent)", backdropFilter: "blur(16px)", borderBottom: `${BRAND.hairline} solid ${BRAND.line}`, padding: isMobile ? "10px 12px" : "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ display: isDesktopWeb ? "none" : "flex", alignItems: "center", gap: 10 }}>
          <div style={{ fontFamily: BRAND.display, width: isMobile ? 38 : 44, height: isMobile ? 38 : 44, borderRadius: "50%", background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, overflow: "hidden", display: "grid", placeItems: "center", color: BRAND.gold, fontWeight: 500 }}>
            {trainerPhotoUrl ? <img src={trainerPhotoUrl} alt="Coach" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(trainer?.name || user.email)}
          </div>
          <div>
            <div style={{ fontFamily: BRAND.display, fontSize: isMobile ? 22 : 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text, lineHeight: 1 }}>Forge</div>
            <div style={{ color: BRAND.muted, fontSize: 11, fontWeight: 500 }}>Coach {trainer?.name || user.email?.split("@")[0]}</div>
          </div>
        </div>
        {isDesktopWeb && (
          <DesktopTopBar clients={clients} selectClient={selectClient} onAddClient={() => setShowAdd(true)} syncStatus={syncStatus} trainerName={trainer?.name || "Denis"} reviewCount={notifications.length} onQuickAction={(k) => (k === "calendar" ? setTab("calendar") : openTool(k, "today"))} onMessages={() => openTool("whatsapp", "today")} onReview={() => setTab("review")} />
        )}
        <span style={{ display: isDesktopWeb ? "none" : "flex", alignItems: "center", gap: 10 }}>
          <span style={{ color: syncStatus === "offline" ? BRAND.yellow : syncStatus === "syncing" ? BRAND.blue : BRAND.green, fontSize: 12, fontWeight: 500 }}>
            {syncStatus === "offline" ? "Offline" : syncStatus === "syncing" ? "Syncing" : "Synced"}
          </span>
          {isPhoneShell && <button type="button" aria-label="Settings" onClick={() => { setScreen(null); setTab("settings"); }} style={{ width: 40, height: 40, borderRadius: 999, border: `${BRAND.hairline} solid ${BRAND.line}`, background: BRAND.card, color: BRAND.muted, display: "grid", placeItems: "center", cursor: "pointer" }}><NavIcon name="gear" size={19} color="currentColor" /></button>}
        </span>
      </header>
      <main style={{ width: "100%", maxWidth: isPhoneShell ? 480 : isDesktopWeb ? "none" : isTablet ? "none" : 1280, margin: "0 auto", padding: isPhoneShell ? 12 : isDesktopWeb ? "20px 28px 32px" : isTablet ? 20 : 24, boxSizing: "border-box", overflowX: "clip" }}>
        <div key={screen || tab} className={screen ? "fx-push" : "fx-screen"}>{body}</div>
      </main>
      {isPhoneShell && <CoachBottomNav tab={screen ? coachNavHome(screen) : mainTab} setTab={(t) => { setScreen(null); setNavStack([]); setTab(t); }} unread={notifications.length} />}
      {showAdd && <AddClientModal onClose={() => setShowAdd(false)} onCreate={createClient} />}
      {showSettings && <CoachSettingsModal user={user} trainer={trainer} onClose={() => setShowSettings(false)} onSaved={(next) => { setTrainer?.(next); setShowSettings(false); refresh(); }} />}
    </div>
    </CoachSidebarShell>
  );
}
export function Kpi({ title, value, icon, color, onClick, compact = false }) {
  return <Card onClick={onClick} style={{ cursor: onClick ? "pointer" : "default", borderColor: onClick ? `color-mix(in srgb, ${color} 45%, transparent)` : BRAND.line, minHeight: compact ? 92 : 128, padding: compact ? 12 : 16 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
      <div><div style={{ color: BRAND.dim, fontSize: compact ? 11 : 12, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em" }}>{title}</div><div style={{ fontFamily: BRAND.display, fontSize: compact ? 24 : 30, fontWeight: 500, color, lineHeight: 1.05, letterSpacing: "-0.01em" }}>{value}</div></div>
      <div style={{ fontSize: compact ? 20 : 26, opacity: 0.85 }}>{icon}</div>
    </div>
    <div style={{ marginTop: 8, color: BRAND.dim, fontSize: 11, fontWeight: 400 }}>{onClick ? "Tap to open" : ""}</div>
  </Card>;
}
