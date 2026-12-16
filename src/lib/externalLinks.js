// External apps (Denis, 2026-12-16): WhatsApp must open in the
// WhatsApp app, leaving Forge exactly where it was underneath.
// wa.me inside the installed PWA navigated the app itself to a blank
// white page, so the app scheme goes first and wa.me is only a
// fallback (new tab) when the scheme does not take the user away.
export function whatsappDigits(phone) {
  let d = String(phone || "").replace(/[^\d]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("05")) d = `971${d.slice(1)}`;
  if (d.length === 9 && d.startsWith("5")) d = `971${d}`;
  return d.length >= 8 ? d : "";
}

export function whatsappAppHref(phone, text = "") {
  const n = whatsappDigits(phone);
  if (!n) return "";
  return `whatsapp://send?phone=${n}${text ? `&text=${encodeURIComponent(text)}` : ""}`;
}

export function whatsappWebHref(phone, text = "") {
  const n = whatsappDigits(phone);
  if (!n) return "";
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function openWhatsApp(phone, { text = "", win = typeof window !== "undefined" ? window : null, fallbackMs = 1400 } = {}) {
  const app = whatsappAppHref(phone, text);
  if (!app || !win) return false;
  let left = false;
  const doc = win.document;
  const markLeft = () => { left = true; };
  const onVisibility = () => { if (doc?.visibilityState === "hidden") left = true; };
  win.addEventListener?.("pagehide", markLeft, { once: true });
  doc?.addEventListener?.("visibilitychange", onVisibility);
  win.location.href = app;
  win.setTimeout(() => {
    doc?.removeEventListener?.("visibilitychange", onVisibility);
    if (!left && doc?.visibilityState !== "hidden") {
      win.open(whatsappWebHref(phone, text), "_blank", "noopener,noreferrer");
    }
  }, fallbackMs);
  return true;
}
