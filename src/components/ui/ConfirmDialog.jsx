import { useEffect, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "./Button.jsx";
import { inputStyle } from "./Field.jsx";
import { modalBackdrop } from "./modal.js";

// Promise-based replacements for window.confirm()/window.prompt(): await
// confirmDialog("...") resolves true/false, await promptDialog("...", "default")
// resolves the typed string or null, once the user acts in the in-app modal
// rendered by <ConfirmHost />. Both fall back to the native dialog if the
// host isn't mounted yet, so neither is a hard dependency.
let listener = null;
export function confirmDialog(message, opts = {}) {
  return new Promise((resolve) => {
    if (!listener) { resolve(window.confirm(message)); return; }
    listener({ mode: "confirm", message, opts, resolve });
  });
}
export function promptDialog(message, defaultValue = "", opts = {}) {
  return new Promise((resolve) => {
    if (!listener) { resolve(window.prompt(message, defaultValue)); return; }
    listener({ mode: "prompt", message, defaultValue, opts, resolve });
  });
}

export function ConfirmHost() {
  const [pending, setPending] = useState(null);
  const [text, setText] = useState("");
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && pending) choose(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pending]);
  useEffect(() => {
    listener = (p) => { setPending(p); setText(p.mode === "prompt" ? (p.defaultValue || "") : ""); };
    return () => { listener = null; };
  }, []);
  if (!pending) return null;
  const isPrompt = pending.mode === "prompt";
  function choose(result) {
    pending.resolve(isPrompt ? (result ? text.trim() || null : null) : result);
    setPending(null);
  }
  const { message, opts } = pending;
  return (
    <div style={modalBackdrop()} onClick={() => choose(false)}>
      <div role="alertdialog" aria-modal="true" aria-label={opts.title || message} onClick={(e) => e.stopPropagation()} className="glass fx-modal" style={{ width: "100%", maxWidth: 380, padding: 22, background: "var(--sheet)" }}>
        {opts.title && <h2 style={{ fontFamily: BRAND.display, fontSize: 19, fontWeight: 700, letterSpacing: "-0.02em", marginBottom: 8 }}>{opts.title}</h2>}
        <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13.5, fontWeight: 500, lineHeight: 1.55 }}>{message}</div>
        {isPrompt && <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") choose(true); }} style={{ ...inputStyle(), marginTop: 12 }} />}
        <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
          <Button variant="dark" onClick={() => choose(false)} style={{ flex: 1 }}>{opts.cancelLabel || "Cancel"}</Button>
          <Button variant={opts.danger ? "red" : "gold"} onClick={() => choose(true)} style={{ flex: 1 }}>{opts.confirmLabel || (isPrompt ? "Save" : "Confirm")}</Button>
        </div>
      </div>
    </div>
  );
}
