import { useEffect, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { inputStyle } from "../../components/ui/Field.jsx";
import { useIsMobile } from "../../lib/browser.js";
import { uid } from "../../lib/uid.js";
import { upsertSection } from "../../lib/clientData.js";

export function MessagesTab({ client, updateClient, isCoach }) {
  const isMobile = useIsMobile(520);
  const [messages, setMessages] = useState(client.messages || []);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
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
    <Card style={{ padding: isMobile ? 14 : 16, borderRadius: "var(--radius-card-v2)", display: "flex", flexDirection: "column", height: isMobile ? "60vh" : "65vh" }}>
      <div style={{ fontFamily: BRAND.display, fontSize: 27, fontWeight: 700, letterSpacing: "-0.03em", color: BRAND.text, marginBottom: 2 }}>Messages</div><div style={{ color: BRAND.muted, fontSize: 12.5, fontWeight: 500, marginBottom: 12 }}>{isCoach ? `Chat with ${client.name}` : "Chat with your coach"}</div>
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, paddingRight: 4 }}>
        {messages.length === 0 && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14, textAlign: "center", marginTop: 30 }}>No messages yet. Say hello.</div>}
        {messages.map((m) => {
          const mine = (isCoach && m.from === "coach") || (!isCoach && m.from === "client");
          const senderName = m.from === "coach" ? "Coach" : client.name;
          return (
            <div key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%", minWidth: 0 }}>
              <div style={{ fontFamily: BRAND.sans, background: mine ? "var(--accent)" : BRAND.card2, color: mine ? "#fff" : BRAND.text, borderRadius: 19, padding: "10px 13px", fontWeight: 400, fontSize: 14, lineHeight: 1.5, overflowWrap: "break-word" }}>{m.text}</div>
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
