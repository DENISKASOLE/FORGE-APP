// BRAND/T hold the app's color values as CSS var() references rather than
// hex literals, so every component that already imports them (nearly all
// of them - this predates the CSS variable system) picks up the central
// token system in src/styles/theme.css automatically. See DECISIONS.md for
// the mapping from the old hex palette to the new tokens.
export const BRAND = {
  bg: "var(--page)",
  panel: "var(--card-soft)",
  card: "var(--card)",
  card2: "var(--chip)",
  line: "var(--line)",
  lineSoft: "var(--line-soft)",
  lineStrong: "var(--line-strong)",
  text: "var(--ink)",
  muted: "var(--ink-2)",
  dim: "var(--ink-3)",
  accent: "var(--accent)", // teal, full strength only where it matters
  gold: "var(--accent)", // legacy alias, misleading name, use accent in new code
  accentDeep: "var(--accent-deep)",
  red: "var(--red)",
  redBg: "var(--red-bg)",
  green: "var(--green)",
  greenBg: "var(--green-bg)",
  cyan: "var(--blue)",
  blue: "var(--blue)",
  blueBg: "var(--blue-bg)",
  yellow: "var(--yellow)",
  yellowBg: "var(--yellow-bg)",
  violet: "var(--violet)",
  violetBg: "var(--violet-bg)",
  purple: "var(--violet)",
  orange: "var(--orange)",
  orangeBg: "var(--orange-bg)",
  btnBg: "var(--btn-bg)",
  btnInk: "var(--btn-ink)",
  display: "var(--display)",
  sans: "var(--sans)",
  radiusCard: "var(--radius-card)",
  radiusControl: "var(--radius-control)",
  radiusSm: "var(--radius-sm)", radiusMd: "var(--radius-md)", radiusLg: "var(--radius-lg)", radiusXl: "var(--radius-xl)", radiusPill: "var(--radius-pill)",
  space1: "var(--space-1)", space2: "var(--space-2)", space3: "var(--space-3)", space4: "var(--space-4)", space5: "var(--space-5)", space6: "var(--space-6)",
  textXs: "var(--text-xs)", textSm: "var(--text-sm)", textBase: "var(--text-base)", textLg: "var(--text-lg)", textXl: "var(--text-xl)",
  hairline: "var(--hairline)",
};

export const T = {
  bg: "var(--page)", panel: "var(--card-soft)", card: "var(--card)", card2: "var(--chip)",
  line: "var(--line)", lineSoft: "var(--line-soft)", lineStrong: "var(--line-strong)",
  muted: "var(--ink-2)", dim: "var(--ink-3)", accent: "var(--ink)",
  gold: "var(--accent)", accentDeep: "var(--accent-deep)",
  meal: { breakfast: "var(--orange)", lunch: "var(--blue)", dinner: "var(--violet)", snacks: "var(--green)" },
  good: "var(--green)", goodBg: "var(--green-bg)",
  warn: "var(--yellow)", warnBg: "var(--yellow-bg)",
  bad: "var(--red)", badBg: "var(--red-bg)",
  blue: "var(--blue)", blueBg: "var(--blue-bg)",
  violet: "var(--violet)", violetBg: "var(--violet-bg)",
  orange: "var(--orange)", orangeBg: "var(--orange-bg)",
  btnBg: "var(--btn-bg)", btnInk: "var(--btn-ink)",
  display: "var(--display)", sans: "var(--sans)",
  radiusCard: "var(--radius-card)", radiusControl: "var(--radius-control)", hairline: "var(--hairline)",
};
