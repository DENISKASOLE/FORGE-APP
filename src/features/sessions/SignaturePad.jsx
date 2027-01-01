import { useEffect, useRef } from "react";
import { BRAND } from "../../theme/tokens.js";

// Finger/stylus signature pad, same pattern as ScreeningForm. Exports a
// small half-size transparent PNG data URL through onChange.
export function SignaturePad({ label, onChange, height = 120 }) {
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const drawing = useRef(false);
  const hasRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, rect.width * ratio);
    canvas.height = Math.max(1, rect.height * ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111";
    ctxRef.current = ctx;
  }, []);

  const pos = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function exportSig() {
    const canvas = canvasRef.current;
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(canvas.width / 2));
    out.height = Math.max(1, Math.round(canvas.height / 2));
    out.getContext("2d").drawImage(canvas, 0, 0, out.width, out.height);
    onChange?.(out.toDataURL("image/png"));
  }
  function clear() {
    const c = canvasRef.current;
    ctxRef.current?.clearRect(0, 0, c.width, c.height);
    hasRef.current = false;
    onChange?.("");
  }
  return (
    <div style={{ display: "grid", gap: 6, minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: BRAND.muted }}>{label}</div>
      <canvas
        ref={canvasRef}
        aria-label={label}
        style={{ width: "100%", height, background: "#fff", border: `1px dashed ${BRAND.line}`, borderRadius: 14, touchAction: "none", cursor: "crosshair" }}
        onPointerDown={(e) => { e.preventDefault(); canvasRef.current.setPointerCapture?.(e.pointerId); drawing.current = true; const p = pos(e); ctxRef.current?.beginPath(); ctxRef.current?.moveTo(p.x, p.y); ctxRef.current?.lineTo(p.x + 0.1, p.y + 0.1); ctxRef.current?.stroke(); hasRef.current = true; }}
        onPointerMove={(e) => { if (!drawing.current) return; e.preventDefault(); const p = pos(e); ctxRef.current?.lineTo(p.x, p.y); ctxRef.current?.stroke(); if (!hasRef.current) hasRef.current = true; }}
        onPointerUp={() => { drawing.current = false; if (hasRef.current) exportSig(); }}
        onPointerCancel={() => { drawing.current = false; }}
      />
      <button type="button" onClick={clear} style={{ justifySelf: "start", border: "none", background: "none", color: BRAND.muted, fontSize: 12, cursor: "pointer", padding: 0, fontFamily: BRAND.sans }}>Clear</button>
    </div>
  );
}
