// Pure helpers for the design system v2 components (unit-tested).
export function clampPct(value, max) {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
}

// Normalise a series of numbers into SVG polyline points inside a
// width x height box with padding. Flat/empty series stay safe.
export function chartPoints(values, width = 320, height = 110, pad = 12, domain = null) {
  const nums = (values || []).filter((v) => Number.isFinite(v));
  if (nums.length === 0) return [];
  if (nums.length === 1) return [{ x: width / 2, y: height / 2 }];
  const min = domain ? domain.min : Math.min(...nums);
  const max = domain ? domain.max : Math.max(...nums);
  const span = max - min || 1;
  return nums.map((v, i) => ({
    x: pad + (i / (nums.length - 1)) * (width - pad * 2),
    y: pad + (1 - (v - min) / span) * (height - pad * 2),
  }));
}

export function pointsToPath(points) {
  if (!points.length) return "";
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}

