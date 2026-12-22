import { useEffect, useRef, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { inputStyle } from "../../components/ui/Field.jsx";
import { useIsMobile, useCoachLayout } from "../../lib/browser.js";
import { uid } from "../../lib/uid.js";
import { upsertSection } from "../../lib/clientData.js";
import { inkOn } from "../../lib/colorUtils.js";

export function MessagesTab({ client, updateClient, isCoach }) {
  const isMobile = useIsMobile(520);
  const coachLayout = useCoachLayout(); const coachWide = isCoach && coachLayout !== "phone";
  const [messages, setMessages] = useState(client.messages || []);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  useEffect(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; }, [messages.length]);
  useEffect(() => {
    const unread = messages.filter((m) => (isCoach ? m.from === "client" : m.from === "coach") && !m.read);
    if (unread.length > 0) {
      const marked = messages.map((m) => (unread.some((u) => u.id === m.id) ? { ...m, read: true } : m));
      setMessages(marked);
      upsertSection(client.id, "messages", { list: marked });
      updateClient({ ...client, messages: marked });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function send() {
    if (!text.trim()) return;
    setSending(true);
    const entry = { id: uid(), from: isCoach ? "coach" : "client", text: text.trim(), date: new Date().toISOString(), read: false };
    const next = [...messages, entry];
    setMessages(next);
    setText("");
    await upsertSection(client.id, "messages", { list: next });
    updateClient({ ...client, messages: next });
    setSending(false);
  }
  return (
    <Card style={{ padding: isMobile ? 12 : 16, display: "flex", flexDirection: "column", height: isMobile ? "calc(100dvh - 220px)" : coachWide ? "calc(100dvh - 280px)" : "65dvh", minHeight: 380, maxWidth: coachWide ? 860 : "none" }}>
      <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text, marginBottom: 12 }}>Messages</div>
      <div ref={listRef} style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch", display: "flex", flexDirection: "column", gap: 8, paddingRight: 4 }}>
        {messages.length === 0 && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14, textAlign: "center", marginTop: 30 }}>No messages yet. Say hello.</div>}
        {messages.map((m) => {
          const mine = (isCoach && m.from === "coach") || (!isCoach && m.from === "client");
          const senderName = m.from === "coach" ? "Coach" : client.name;
          return (
            <div key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%", minWidth: 0 }}>
              <div style={{ fontFamily: BRAND.sans, background: mine ? client.color : BRAND.card2, color: mine ? inkOn(client.color) : BRAND.text, borderRadius: 16, padding: "10px 13px", fontWeight: 400, fontSize: 14, lineHeight: 1.5, overflowWrap: "break-word" }}>{m.text}</div>
              <div style={{ fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, marginTop: 4, textAlign: mine ? "right" : "left" }}>
                <span style={{ fontWeight: 600 }}>{senderName}</span> &middot; {new Date(m.date).toLocaleString()}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Type a message..." style={inputStyle({ flex: 1, minWidth: 0 })} />
        <Button onClick={send} disabled={sending}>Send</Button>
      </div>
    </Card>
  );
}
