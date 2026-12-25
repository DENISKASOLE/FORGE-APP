import { useState, useEffect } from "react";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { showToast } from "../../components/ui/Toast.jsx";
import { confirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { NotFound } from "../../components/NotFound.jsx";
import { InjuryBanner } from "../../components/ui/InjuryBanner.jsx";
import { useIsMobile, useCoachLayout, useCoachDesktop } from "../../lib/browser.js";
import { paymentStatus } from "../../lib/clientData.js";
import { CheckInsTab } from "../checkin/CheckInsTab.jsx";
import { MessagesTab } from "../messages/MessagesTab.jsx";
import { CoachNotesTab } from "../messages/CoachNotesTab.jsx";
import { ClientAIChat } from "../coach/ClientAIChat.jsx";
import { ScheduleTab, InviteTab } from "../scheduling/ScheduleTab.jsx";
import { PackagesTab } from "../scheduling/PackagesTab.jsx";
import { PaymentsTab } from "../payments/PaymentsTab.jsx";
import { LearnTab } from "../learn/LearnTab.jsx";
import { ProfileTab } from "../profile/ProfileTab.jsx";
import { ParqGate } from "../screening/ParqGate.jsx";
import { CoachingPoliciesSheet } from "../screening/CoachingPolicies.jsx";
import { TermsPrivacyPage } from "../legal/TermsPrivacy.jsx";
import { IntakeForm } from "../profile/IntakeForm.jsx";
import { ProgressHub, ProgressTab } from "../progress/ProgressTab.jsx";
import { TransformPhotos } from "../progress/TransformPhotos.jsx";
import { ProgramTab } from "../train/TrainScreens.jsx";
import { NutritionFlow } from "../nutrition/NutritionFlow.jsx";
import { ChallengeScreen } from "../challenges/ChallengeScreens.jsx";
import { SessionsScreen } from "../sessions/SessionsScreens.jsx";
import { activePackage, packageLeft, upcomingSessions } from "../../lib/sessionLedger.js";
import { ClientBottomNav, HubScreen, ClientAvatar, ClientSettingsModal } from "./ClientShellUI.jsx";
import { SettingsProfileHeader, SettingsGroup, SettingsRow, SettingsLogout } from "../../components/ui/SettingsList.jsx";
import { MainTabTitle } from "../../components/ui/MainTabTitle.jsx";
import { ThemeToggle } from "../../components/ui/ThemeToggle.jsx";
import { QuickLogMenu } from "../quicklog/QuickLogMenu.jsx";
import { HomeDaily } from "../home/HomeDaily.jsx";
import { NotificationsScreen, useClientNotifications } from "../home/NotificationBell.jsx";
import { useEdgeSwipeBack, useTabScrollMemory } from "../../lib/gestures.js";
import { CoachSidebarShell } from "../coach/CoachSidebarShell.jsx";
import { HeroCard } from "../../components/ui/DesignSystem.jsx";
import { BackButton, CloseButton } from "../../components/ui/BubbleButton.jsx";
import { pushHistory, popHistory } from "../../lib/navHistory.js";
import { openWhatsApp } from "../../lib/externalLinks.js";

// `tab`/`setTab` are optionally controlled: pass them (e.g. from a router
// route) to drive navigation externally, or omit them to fall back to
// this component's own internal state - unchanged from how it always
// worked before routes existed.
const MAIN_TABS = ["home", "program", "train_hub", "nutrition", "progress_hub", "me_hub"];
const FALLBACK_PARENT = { payments: "me_hub", terms: "me_hub", profile: "me_hub", ai_coach: "me_hub", sessions: "me_hub", notifications: "me_hub", photos: "home", progress: "home", checkins: "home", messages: "home", learn: "home", intake: "home", challenge: "home" };

function sessionsSub(client) {
  const p = activePackage(client);
  const next = upcomingSessions(client, new Date(), 14)[0];
  const left = p ? `${packageLeft(p)} of ${p.total} left` : "Upcoming sessions";
  return next ? `${left} · next ${new Date(`${next.date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short" })} ${next.time}` : left;
}

export function ClientView({ client, updateClient, back, refresh, isCoach = true, tab: tabProp, setTab: setTabProp }) {
  const [tabState, setTabState] = useState(isCoach ? "overview" : "home");
  const tab = tabProp !== undefined ? tabProp : tabState;
  const setTabRaw = setTabProp || setTabState;
  // Previous-screen stack (Denis, 2026-12-16): Back returns where you
  // came from - Me > Notifications > Payments backs to Notifications,
  // a notification tapped on Home backs to Home. Deep links with no
  // history fall back to the sensible parent hub.
  const [navStack, setNavStack] = useState([]);
  function setTab(next) {
    if (next && next !== tab) setNavStack((stack) => pushHistory(stack, tab, next));
    setTabRaw(next);
  }
  function goBack() {
    const { target, stack } = popHistory(navStack, FALLBACK_PARENT[tab] || "home");
    setNavStack(stack);
    setDeepLink(null);
    if (target) setTabRaw(target);
  }
  const [showSettings, setShowSettings] = useState(false);
  const [showPolicies, setShowPolicies] = useState(false);
  // Training screens (workout preview, logger, finish, report) slide
  // the bottom nav away; ProgramTab reports when one is open. Train
  // home keeps it. The main bar is persistent everywhere else,
  // Progress included (Denis, 2026-12-16: the Progress dock replacing
  // it was annoying; Progress options are a sticky menu at the top).
  const [trainImmersive, setTrainImmersive] = useState(false);
  const trainHideNav = tab === "program" && trainImmersive;
  const [quickView, setQuickView] = useState(null);
  // Notification deep link (Denis, 2026-12-16): tapping a notification
  // lands on the exact place - that session preview/logger, Progress
  // Check-in/Trends/Photos, Nutrition Log/Plan, Payments.
  const [deepLink, setDeepLink] = useState(null);
  const { unread: unreadNotifications } = useClientNotifications(client);
  function openNotification(n) {
    const link = n?.link || { tab: n?.target || "home" };
    setDeepLink({ ...link, origin: tab, nonce: Date.now() });
    setTab(link.tab);
  }
  // Native navigation feel (client side): swipe from the left edge to go
  // back from a sub-screen, and each tab remembers where you scrolled to.
  const backTarget = isCoach ? null : FALLBACK_PARENT[tab] || null;
  const swipeRef = useEdgeSwipeBack(() => backTarget && goBack(), !!backTarget);
  useTabScrollMemory(tab, MAIN_TABS);
  const isMobile = useIsMobile(520);
  // Coach shell ladder; client branch below never reads this.
  const coachLayout = useCoachLayout();
  const coachDesktopWeb = useCoachDesktop();
  const coachWide = isCoach && coachLayout !== "phone";
  const isDesktop = coachLayout === "sidebar";
  const isOnline = client.clientType === "Online";
  const isSelfGuided = client.clientType === "Self-guided";
  const isInPerson = !isOnline && !isSelfGuided;
  const forbiddenTab = (!isCoach && ["notes", "invite", "schedule", "packages"].includes(tab))
    || (!isCoach && isSelfGuided && tab === "checkins")
    || (isCoach && isOnline && ["schedule", "packages", "sessions"].includes(tab))
    || (isCoach && isSelfGuided && ["schedule", "packages", "sessions", "checkins"].includes(tab))
    || (isCoach && isInPerson && ["checkins", "payments"].includes(tab));
  if (forbiddenTab) return <NotFound home={isCoach ? "/coach/clients" : "/"} label={isCoach ? "Back to clients" : "Back to home"} />;
  // Coach redesign phase 2 (Denis 2026-12-22): one client, five
  // sections. Legacy tab values keep working as sub-screens inside
  // their section, so deep links never break.
  const coachSections = [
    ["overview", "Overview"], ["program", "Train"], ["nutrition", "Fuel"], ["progress", "Progress"], ["notes", "Notes"],
  ];
  const coachSubTabs = {
    overview: [["overview", "Summary"], ["profile", "Profile"],
      ...(isInPerson ? [["schedule", "Schedule"], ["sessions", "Sessions"], ["packages", "Packages"]] : [["payments", "Payments"]]),
      ["invite", "Invite"]],
    progress: [["progress", "Trends"], ["photos", "Photos"], ...(isOnline ? [["checkins", "Check-ins"]] : [])],
  };
  const coachSectionOf = (t) => t === "program" ? "program" : t === "nutrition" ? "nutrition" : t === "notes" ? "notes"
    : ["progress", "photos", "checkins", "progress_hub"].includes(t) ? "progress" : "overview";
  const coachSection = coachSectionOf(tab);
  const tabs = isCoach ? coachSections : [
    ["home", "Home"], ["nutrition", "Nutrition"], ["program", "Program"], ["progress", "Progress"], ["photos", "Photos"],
    ...(isOnline ? [["checkins", "Check-ins"], ["payments", "Payments"]] : []),
    ["messages", "Messages"], ["ai_coach", "AI Coach"], ["profile", "Profile"],
  ];
  async function delClient() {
    const ok = await confirmDialog(`Delete ${client.name}? This cannot be undone.`, { danger: true, confirmLabel: "Delete" });
    if (!ok) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) { showToast("You're offline. Deleting a client needs an internet connection - please try again once you're back online.", "warn"); return; }
    await supabase.from("client_data").delete().eq("client_id", client.id);
    await supabase.from("clients").delete().eq("id", client.id);
    back(); refresh();
  }
  // ---- content block shared by both coach (tab bar) and client (bottom nav) ----
  const content = <>
    {tab === "home" && !isCoach && <InstallPrompt color={client.color} />}
    {tab === "home" && <HomeDaily client={client} updateClient={updateClient} goTo={!isCoach ? setTab : undefined} onOpenNotification={!isCoach ? openNotification : undefined} unread={(client.messages || []).filter((m) => m.from === "coach" && !m.read).length} openLog={!isCoach ? setQuickView : undefined} />}
    {tab === "overview" && isCoach && (
      <div data-coach-overview="true" style={{ display: "grid", gridTemplateColumns: coachWide ? "1fr 1fr" : "1fr", gap: 12 }}>
        <Card style={{ padding: 16 }}>
          <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>This week</div>
          <div style={{ marginTop: 10, display: "grid", gap: 8, fontSize: 14, fontWeight: 600 }}>
            <div>Training <span style={{ float: "right", color: BRAND.muted }}>{client.program ? (client.program.goal || "Program set") : "No program yet"}</span></div>
            <div>Fuel <span style={{ float: "right", color: BRAND.muted }}>{client.nutritionPlan || client.nutrition ? "Plan set" : "No plan yet"}</span></div>
            <div>Sessions <span style={{ float: "right", color: BRAND.muted }}>{sessionsSub(client)}</span></div>
            <div>Payment <span style={{ float: "right", color: BRAND.muted }}>{paymentStatus(client).label}</span></div>
          </div>
        </Card>
        <Card style={{ padding: 16 }}>
          <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>Manage</div>
          <div style={{ marginTop: 10, display: "grid", gap: 2 }}>
            {[["profile", "Profile, intake & PAR-Q"], ...(isInPerson ? [["schedule", "Schedule"], ["packages", "Package"]] : [["payments", "Payments"]]), ["invite", "Invite & password"]].map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} style={{ display: "flex", justifyContent: "space-between", padding: "10px 2px", background: "none", border: "none", borderBottom: `${BRAND.hairline} solid ${BRAND.line}`, color: BRAND.text, fontFamily: BRAND.sans, fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left" }}>{l}<span style={{ color: BRAND.dim }}>›</span></button>
            ))}
            <button onClick={delClient} style={{ display: "flex", justifyContent: "space-between", padding: "10px 2px", background: "none", border: "none", color: "var(--red)", fontFamily: BRAND.sans, fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left" }}>Delete client</button>
          </div>
        </Card>
      </div>
    )}
    {tab === "profile" && <ProfileTab client={client} updateClient={updateClient} isCoach={isCoach} wide={coachWide} />}
    {tab === "program" && <ProgramTab key={deepLink?.nonce || "program"} client={client} updateClient={updateClient} isCoach={isCoach} onImmersiveChange={!isCoach ? setTrainImmersive : null} deepLink={deepLink} onBackToOrigin={!isCoach && deepLink?.origin && deepLink.origin !== "program" ? goBack : null} />}
    {tab === "nutrition" && <NutritionFlow key={deepLink?.nonce || "nutrition"} client={client} updateClient={updateClient} isCoach={isCoach} initialView={deepLink?.fuelView || "log"} />}
    {tab === "progress" && <ProgressTab client={client} updateClient={updateClient} isCoach={isCoach} />}
    {tab === "progress_hub" && <ProgressHub key={deepLink?.nonce || "progress"} client={client} updateClient={updateClient} isCoach={isCoach} initialSub={deepLink?.sub || "trends"} />}
    {tab === "notifications" && !isCoach && <NotificationsScreen client={client} onOpen={openNotification} />}
    {tab === "photos" && <TransformPhotos client={client} updateClient={updateClient} isCoach={isCoach} />}
    {tab === "schedule" && <ScheduleTab client={client} updateClient={updateClient} />}
    {tab === "packages" && <PackagesTab client={client} updateClient={updateClient} isCoach={isCoach} />}
    {tab === "sessions" && <SessionsScreen client={client} updateClient={updateClient} isCoach={isCoach} />}
    {tab === "challenge" && <ChallengeScreen client={client} updateClient={updateClient} isCoach={isCoach} onBack={goBack} />}
    {tab === "checkins" && <CheckInsTab client={client} updateClient={updateClient} isCoach={isCoach} />}
    {tab === "learn" && <LearnTab client={client} />}
    {tab === "intake" && <IntakeForm client={client} updateClient={updateClient} goTo={setTab} />}
    {tab === "payments" && <PaymentsTab client={client} updateClient={updateClient} isCoach={isCoach} onOpenTerms={!isCoach ? () => setTab("terms") : undefined} />}
    {tab === "terms" && !isCoach && <TermsPrivacyPage />}
    {tab === "invite" && <InviteTab client={client} updateClient={updateClient} />}
    {tab === "notes" && isCoach && <CoachNotesTab client={client} updateClient={updateClient} />}
    {tab === "messages" && <MessagesTab client={client} updateClient={updateClient} isCoach={isCoach} />}
    {tab === "ai_coach" && !isCoach && <ClientAIChat client={client} updateClient={updateClient} />}
  </>;

  // ---- COACH: horizontal tab bar below 1180px, persistent sidebar at
  // real desktop width (CoachSidebarShell - DECISIONS.md "Coach desktop
  // web layout") ----
  if (isCoach) {
    return (
      <CoachSidebarShell>
      <div data-app="coach" data-coach-desktop={coachDesktopWeb ? "true" : undefined} style={{ minHeight: "100dvh", width: "100%", maxWidth: "100%", overflowX: "clip", background: BRAND.bg, color: BRAND.text, fontFamily: BRAND.sans }}>
        <header className={coachDesktopWeb ? "desktop-header" : undefined} style={{ borderBottom: `${BRAND.hairline} solid ${BRAND.line}`, padding: isMobile ? "8px 10px" : 14, display: "flex", gap: 9, alignItems: "center", position: "sticky", top: 0, background: "color-mix(in srgb, var(--page) 96%, transparent)", backdropFilter: "blur(16px)", zIndex: 80, maxWidth: "100%", overflow: "hidden" }}>
          <BackButton onClick={back} />
          {!coachWide && <ClientAvatar client={client} size={isMobile ? 44 : 56} />}
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontFamily: BRAND.display, fontSize: isMobile ? 17 : 19, fontWeight: 700, letterSpacing: "-0.03em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{client.name}</div><div style={{ color: BRAND.muted, fontWeight: 600, fontSize: 11.5 }}>{client.goals?.join(" + ") || client.goal}</div></div>
        </header>
        <InjuryBanner client={client} />
        <main style={{ width: "100%", maxWidth: coachLayout === "phone" ? 430 : coachDesktopWeb ? "none" : isDesktop ? 1280 : "none", margin: "0 auto", padding: coachLayout === "phone" ? "6px 8px 12px" : coachDesktopWeb ? "20px 28px 32px" : isDesktop ? 24 : 20, boxSizing: "border-box", overflowX: "clip" }}>
          {coachWide && (
            <div data-client-detail-header="true" style={{ display: "flex", gap: 20, alignItems: "center", marginBottom: 16, flexWrap: "wrap" }}>
              <ClientAvatar client={client} size={isDesktop ? 150 : 120} />
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ fontFamily: BRAND.display, fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em", color: BRAND.text }}>{client.name}</div>
                <div style={{ color: BRAND.muted, fontSize: 13, fontWeight: 600, marginTop: 4 }}>{isOnline ? "Online client" : isSelfGuided ? "Self-guided client" : "In-person client"}{client.goals?.length || client.goal ? ` · ${client.goals?.join(" + ") || client.goal}` : ""}</div>
                <div style={{ display: "flex", gap: 28, marginTop: 14, flexWrap: "wrap" }}>
                  {[["Sessions", sessionsSub(client).split(" · ")[0]], ["Payment", paymentStatus(client).label], ["Age / weight", `${client.age || "—"} yrs · ${client.weight || "—"}kg`]].map(([label, value]) => (
                    <div key={label}>
                      <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>{label}</div>
                      <div style={{ fontFamily: BRAND.display, fontSize: 15, fontWeight: 700, color: BRAND.text, marginTop: 3 }}>{value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          {tab === "overview" && !coachWide && (
            <div style={{ marginBottom: 12 }}>
              <HeroCard
                eyebrow={isOnline ? "Online client" : "In-person client"}
                value={client.name}
                support={client.goals?.join(" + ") || client.goal || "General Fitness"}
                stats={[
                  { label: "Sessions", value: sessionsSub(client).split(" · ")[0] },
                  { label: "Payment", value: paymentStatus(client).label },
                  { label: "Age / weight", value: `${client.age || "—"} yrs · ${client.weight || "—"}kg` },
                ]}
              />
            </div>
          )}
          <div style={{
            display: "flex",
            gap: 3,
            flexWrap: coachWide ? "wrap" : "nowrap",
            overflowX: coachWide ? "visible" : "auto",
            marginBottom: isMobile ? 8 : 14,
            padding: 3,
            background: "var(--seg-track)",
            borderRadius: 13,
            WebkitOverflowScrolling: "touch",
            scrollbarWidth: "none",
          }}>
            {tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} style={{
              fontFamily: BRAND.sans,
              minWidth: isMobile ? 64 : 96,
              height: isMobile ? 34 : 40,
              borderRadius: 10,
              border: "none",
              background: coachSection === k ? "var(--btn-bg)" : "transparent",
              color: coachSection === k ? "#fff" : BRAND.muted,
              fontSize: isMobile ? 11 : 12.5,
              fontWeight: 800,
              whiteSpace: "nowrap",
              flex: coachWide ? "1 1 96px" : "0 0 auto",
              cursor: "pointer",
            }}>{l}</button>)}
          </div>
          {coachSubTabs[coachSection] && (
            <div data-coach-subtabs={coachSection} style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
              {coachSubTabs[coachSection].map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} aria-current={tab === k ? "page" : undefined} style={{ padding: "7px 14px", borderRadius: 999, cursor: "pointer", fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 700, background: tab === k ? "color-mix(in srgb, var(--accent) 14%, transparent)" : "transparent", border: `1px solid ${tab === k ? "color-mix(in srgb, var(--accent) 45%, transparent)" : BRAND.line}`, color: tab === k ? BRAND.text : BRAND.muted }}>{l}</button>
              ))}
            </div>
          )}
          {content}
        </main>
      </div>
      </CoachSidebarShell>
    );
  }

  // ---- CLIENT: bottom nav (Home / Train / Fuel / Progress / Me), full-bleed
  // content, no top bar. Main tabs have no Back button (the bottom bar is
  // the navigation); only sub-screens opened from Me go back to Me.
  const parentHub = FALLBACK_PARENT[tab] || null;
  const unreadMessages = (client.messages || []).filter((m) => m.from === "coach" && !m.read).length;
  // Photo top-right on every main screen except Home (which has its own in
  // the greeting) and the Me screens themselves.

  const trainCards = [
    { key: "program", icon: "program", color: BRAND.gold, title: "Program", sub: client.program ? `${client.program.goal || "Training"} · Week ${client.program.weeks?.[0]?.weekNum || 1}` : "No program yet" },
    { key: "progress", icon: "progress", color: BRAND.blue, title: "Progress", sub: "See your trends and personal bests" },
    { key: "photos", icon: "photo", color: BRAND.dim, title: "Photos", sub: client.transformPhotos?.length ? `${client.transformPhotos.length} photo${client.transformPhotos.length === 1 ? "" : "s"} saved` : "No photos yet" },
  ];
  function handleMeOpen(key) { if (key === "settings") setShowSettings(true); else if (key === "whatsapp") openWhatsApp("971567088638"); else setTab(key); }
  // PAR-Q first (Denis, 2026-12-16): a client without a signed PAR-Q
  // signs it before entering the app; signed clients pass straight in.
  return (
    <ParqGate client={client} updateClient={updateClient}>
    <div data-app="client" style={{ minHeight: "100dvh", width: "100%", maxWidth: "100%", overflowX: "clip", background: BRAND.bg, color: BRAND.text, fontFamily: BRAND.sans, paddingBottom: trainHideNav ? "calc(10px + env(safe-area-inset-bottom, 0px))" : "calc(92px + env(safe-area-inset-bottom, 0px))" }}>
      <main style={{ width: "100%", maxWidth: isMobile ? 430 : 760, margin: "0 auto", padding: isMobile ? "calc(14px + env(safe-area-inset-top, 0px)) 10px 0" : "18px 16px 0", boxSizing: "border-box", overflowX: "clip" }}>
        {parentHub && (
          <BackButton onClick={goBack} style={{ marginBottom: 4 }} />
        )}
        {/* Each tab change replays a short entrance; screens opened from a
            hub (Me > Profile, Train > Photos...) slide in like a pushed page. */}
        <div key={tab} ref={swipeRef} className={parentHub || ["checkins", "messages", "photos", "progress", "learn", "intake", "measurements"].includes(tab) ? "fx-push" : "fx-fade"}>
        {tab === "train_hub" && <HubScreen title="Train" subtitle="Program, progress, and photos" cards={trainCards} onOpen={setTab} />}
        {tab === "me_hub" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* Title reads Settings (Denis, 2026-12-16); the bottom
                bar still says Me. */}
            <MainTabTitle title="Settings" />
            <SettingsProfileHeader
              onClick={() => setTab("profile")}
              name={client.name}
              goal={client.goals?.[0] || client.goal}
              badge={client.clientType === "Online" ? "ONLINE" : client.clientType === "Self-guided" ? "SELF-GUIDED" : "IN-PERSON"}
              avatar={<ClientAvatar client={client} size={54} />}
            />
            <SettingsGroup label="Your coaching">
              {isSelfGuided && <SettingsRow icon="program" color={BRAND.green} title="My program" sub={client.program ? `${client.program.name || "Current program"} · Change anytime` : "Find a program that fits you"} onClick={() => { setDeepLink({ tab: "program", selfGuidedScreen: "questions", origin: "me_hub", nonce: Date.now() }); setTab("program"); }} />}
              {!isCoach && <SettingsRow icon="msg" color={BRAND.green} title="Message your coach" sub="Opens WhatsApp" onClick={() => handleMeOpen("whatsapp")} />}
              {!isCoach && <SettingsRow icon="sparkle" color={BRAND.blue} title="AI Coach" sub="Chat anytime" onClick={() => setTab("ai_coach")} />}
              {isInPerson && <SettingsRow icon="calendar" color={BRAND.yellow} title="My sessions" sub={sessionsSub(client)} onClick={() => setTab("sessions")} />}
              <SettingsRow icon="bell" color={BRAND.green} title="Notifications" sub="Check-ins, sessions, payments" onClick={() => setTab("notifications")} last
                right={<span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>{unreadNotifications > 0 && <span data-notification-badge="true" style={{ background: "var(--red)", color: "#fff", borderRadius: 999, fontSize: 11, fontWeight: 800, padding: "3px 8px" }}>{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>}<span style={{ color: BRAND.dim, fontSize: 17, lineHeight: 1 }}>›</span></span>} />
            </SettingsGroup>
            {/* One Account group (Denis, 2026-12-16): Payments,
                Appearance, Privacy & security. No separate App group. */}
            <SettingsGroup label="Account">
              <SettingsRow icon="card" color={BRAND.yellow} title="Payments" value={paymentStatus(client).label} onClick={() => setTab("payments")} />
              <SettingsRow icon="moon" color={BRAND.gold} title="Appearance" right={<ThemeToggle />} />
              <SettingsRow icon="key" color={BRAND.muted} title="Privacy & security" sub="Password & security" onClick={() => setShowSettings(true)} last />
            </SettingsGroup>
            {/* Coaching policies live in Settings (Denis, 2026-12-16),
                not in the profile Health screening section. */}
            <SettingsGroup label="Policies">
              <SettingsRow icon="book" color={BRAND.green} title="Coaching policies" sub="Cancellation, expiry, payments, pauses" onClick={() => setShowPolicies(true)} />
              <SettingsRow icon="book" color={BRAND.muted} title="Terms & privacy" sub="How Forge works, your data, your rights" onClick={() => setTab("terms")} last />
            </SettingsGroup>
            <SettingsLogout onClick={() => supabase.auth.signOut()} />
          </div>
        )}
        {tab !== "train_hub" && tab !== "me_hub" && content}
        </div>
      </main>
      {showSettings && <ClientSettingsModal client={client} onClose={() => setShowSettings(false)} />}
      {showPolicies && <CoachingPoliciesSheet onClose={() => setShowPolicies(false)} />}
      <QuickLogMenu client={client} updateClient={updateClient} open={false} onClose={() => {}} view={quickView} setView={setQuickView} />
      <ClientBottomNav tab={tab} setTab={(next) => { setDeepLink(null); setTab(next); }} client={client} unread={unreadMessages} hidden={trainHideNav} />
    </div>
    </ParqGate>
  );
}
function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
}
function isStandalone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator?.standalone === true;
}
function InstallPrompt({ color = BRAND.gold }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(() => (typeof localStorage !== "undefined" ? localStorage.getItem("forge_install_dismissed") === "1" : false));
  const [showIOSHelp, setShowIOSHelp] = useState(false);
  useEffect(() => {
    function onPrompt(e) { e.preventDefault(); setDeferredPrompt(e); }
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  if (isStandalone() || dismissed) return null;
  if (!deferredPrompt && !isIOS()) return null; // Android/Chrome that hasn't fired the prompt yet, or an unsupported desktop browser - nothing useful to offer
  function dismiss() { setDismissed(true); localStorage.setItem("forge_install_dismissed", "1"); }
  async function install() {
    if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; setDeferredPrompt(null); dismiss(); }
    else setShowIOSHelp(true);
  }
  return (
    <Card style={{ padding: 14, borderLeft: `3px solid ${color}`, marginBottom: 4 }}>
      {!showIOSHelp ? (
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 22 }}>&#128241;</div>
          <div style={{ flex: 1 }}>
            <div style={{ color: BRAND.text, fontWeight: 500, fontSize: 14 }}>Add Forge to your home screen</div>
            <div style={{ color: BRAND.muted, fontSize: 12, fontWeight: 400, marginTop: 2 }}>One tap, and you'll never need the link again.</div>
          </div>
          <CloseButton onClick={dismiss} />
        </div>
      ) : (
        <div>
          <div style={{ color: BRAND.text, fontWeight: 500, fontSize: 14, marginBottom: 6 }}>Add to home screen</div>
          <div style={{ color: BRAND.muted, fontSize: 12.5, fontWeight: 400, lineHeight: 1.6 }}>Tap the Share button <span style={{ color, fontWeight: 500 }}>&#9633;&#8593;</span> at the bottom of Safari, then choose "Add to Home Screen".</div>
        </div>
      )}
      {!showIOSHelp && <Button onClick={install} style={{ width: "100%", marginTop: 12 }}>Add to home screen</Button>}
    </Card>
  );
}
// Home-screen-specific accent palette: exact values from the approved
// redesign mockup, used for the momentum rings and nutrition color system.
// Deliberately not run through the app-wide BRAND accent tokens (which are
// close but not identical) - these four hex values are THE spec here, and
// their meaning (Train/Fuel/Streak/Dinner) is specific to this screen. Base
// surfaces (card bg/text/muted) still use BRAND tokens so Home stays
// theme-aware (light/dark) and visually consistent with the rest of the
// app, per "reuse the app's existing dark styling." See DECISIONS.md.
