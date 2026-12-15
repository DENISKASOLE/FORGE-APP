import { useState } from "react";
import { TRAIN } from "./trainTheme.js";
import { exerciseCategory } from "./exerciseCategory.js";

// Exercise imagery at Fuel's standard. Fuel cards carry a real plate
// photo; Train cards carry the real YouTube thumbnail when the exercise
// has a video, and otherwise a category illustration in the same warm
// palette - never the old beige play placeholder. The illustrations are
// inline SVG equipment still-lifes: zero Supabase storage/egress, no
// binary assets to push, instant on the phone, and they sit beside the
// plate photos without looking like a different app.

const SCENE_BG = {
  cardio: ["#EAF2EC", "#DCE9DC"],
  stretch: ["#F3EDE2", "#E9DFCE"],
  press: ["#F6EBDD", "#EFDFC8"],
  back: ["#E8F0EE", "#D8E6E1"],
  pull: ["#E9F0E9", "#DAE7DA"],
  legs: ["#F4E9DC", "#ECDCC4"],
  hinge: ["#F1E7DA", "#E6D5BC"],
  shoulders: ["#EAF0F2", "#DAE6EA"],
  arms: ["#F6ECE4", "#EFDCD0"],
  core: ["#EEF0E4", "#E1E5CC"],
  conditioning: ["#F7EAD9", "#F0D9B8"],
  generic: ["#F2EDE3", "#E7DCC8"],
};

// YouTube-style play badge (Denis 2026-12-15): red rounded rectangle,
// wider than tall, white play triangle centred - instantly reads as
// "tap to watch the video" on every exercise thumbnail. Kept very
// small (Denis: "It's big make it very small") so the thumbnail stays
// the star and the badge is just a discreet cue.
export function PlayBadge({ width = 16, style }) {
  const height = Math.max(9, Math.round(width * 0.7));
  const triangle = Math.max(6, Math.round(height * 0.75));
  return (
    <span data-testid="yt-play-badge" aria-hidden="true" style={{ width, height, borderRadius: Math.max(3, Math.round(height * 0.28)), background: "#FF0000", boxShadow: "0 1px 4px rgba(0,0,0,.28)", display: "grid", placeItems: "center", flexShrink: 0, ...style }}>
      <svg viewBox="0 0 24 24" width={triangle} height={triangle} aria-hidden="true" style={{ display: "block", marginLeft: Math.max(1, Math.round(width * 0.04)) }}>
        <path d="M8 5v14l11-7z" fill="#FFFFFF" />
      </svg>
    </span>
  );
}

const INK = "#22332F";
const DEEP = "#0E5E5A";
const SAGE = "#9DBEAF";
const SAND = "#D9C29A";
const AMBER = "#D9A441";
const CLAY = "#C98A6B";

function Barbell({ x = 60, y = 52, w = 76, plate = 17 }) {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinecap="round">
      <line x1={x - w / 2} y1={y} x2={x + w / 2} y2={y} />
      <rect x={x - w / 2 + 2} y={y - plate} width="8" height={plate * 2} rx="3" fill={DEEP} stroke="none" />
      <rect x={x - w / 2 + 12} y={y - plate * 0.72} width="6" height={plate * 1.44} rx="3" fill={SAND} stroke="none" />
      <rect x={x + w / 2 - 10} y={y - plate} width="8" height={plate * 2} rx="3" fill={DEEP} stroke="none" />
      <rect x={x + w / 2 - 18} y={y - plate * 0.72} width="6" height={plate * 1.44} rx="3" fill={SAND} stroke="none" />
    </g>
  );
}

function Dumbbell({ x, y, s = 1, rotate = 0, fill = DEEP }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${s})`}>
      <rect x="-22" y="-3.5" width="44" height="7" rx="3.5" fill={INK} />
      <rect x="-26" y="-14" width="9" height="28" rx="3.5" fill={fill} />
      <rect x="-15" y="-10" width="7" height="20" rx="3" fill={SAND} />
      <rect x="17" y="-14" width="9" height="28" rx="3.5" fill={fill} />
      <rect x="8" y="-10" width="7" height="20" rx="3" fill={SAND} />
    </g>
  );
}

function Scene({ category }) {
  switch (category) {
    case "cardio":
      return (
        <g>
          <circle cx="34" cy="84" r="17" fill="none" stroke={INK} strokeWidth="4.5" />
          <circle cx="88" cy="84" r="17" fill="none" stroke={INK} strokeWidth="4.5" />
          <path d="M34 84 L56 56 L88 84 M56 56 L46 84 M56 56 L82 58 L88 84" fill="none" stroke={DEEP} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M44 50 h16 M80 48 l8 8" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M14 42 h18 M10 56 h14" stroke={AMBER} strokeWidth="4" strokeLinecap="round" />
          <circle cx="56" cy="56" r="5" fill={AMBER} />
        </g>
      );
    case "stretch":
      return (
        <g>
          <rect x="18" y="86" width="84" height="10" rx="5" fill={SAGE} />
          <path d="M28 82 Q60 34 92 82" fill="none" stroke={DEEP} strokeWidth="4.5" strokeLinecap="round" strokeDasharray="1 9" />
          <circle cx="60" cy="42" r="10" fill={AMBER} />
          <rect x="78" y="66" width="26" height="13" rx="6.5" fill={CLAY} transform="rotate(-18 91 72)" />
          <path d="M30 66 q8-10 18-8" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "press":
      return (
        <g>
          <Barbell x={60} y={40} w={82} plate={16} />
          <rect x="26" y="72" width="68" height="9" rx="4.5" fill={INK} />
          <path d="M36 81 v14 M84 81 v14 M30 95 h14 M76 95 h14" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M60 48 v18" stroke={AMBER} strokeWidth="4" strokeLinecap="round" strokeDasharray="1 7" />
        </g>
      );
    case "back":
      return (
        <g>
          <rect x="86" y="22" width="14" height="76" rx="5" fill={INK} />
          <rect x="90" y="30" width="6" height="34" rx="3" fill={SAGE} />
          <circle cx="93" cy="28" r="6" fill={AMBER} />
          <path d="M90 34 L48 62" stroke={DEEP} strokeWidth="4" strokeLinecap="round" />
          <rect x="36" y="58" width="16" height="8" rx="4" fill={DEEP} transform="rotate(28 44 62)" />
          <rect x="20" y="78" width="52" height="8" rx="4" fill={INK} />
          <path d="M30 86 v10 M62 86 v10" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        </g>
      );
    case "pull":
      return (
        <g>
          <path d="M26 98 V30 M94 98 V30" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M18 30 h84" stroke={DEEP} strokeWidth="6" strokeLinecap="round" />
          <path d="M44 30 v18 M76 30 v18" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M44 48 q16 10 32 0" fill="none" stroke={AMBER} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M18 98 h20 M82 98 h20" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        </g>
      );
    case "legs":
      return (
        <g>
          <path d="M30 98 V26 M90 98 V26" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M22 98 h18 M80 98 h18" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          <Barbell x={60} y={42} w={88} plate={18} />
          <path d="M42 78 q18-12 36 0" fill="none" stroke={AMBER} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="60" cy="66" r="6" fill={SAGE} />
        </g>
      );
    case "hinge":
      return (
        <g>
          <rect x="14" y="92" width="92" height="8" rx="4" fill={SAND} />
          <Barbell x={60} y={72} w={86} plate={20} />
          <path d="M34 40 q26-16 52 0" fill="none" stroke={DEEP} strokeWidth="4.5" strokeLinecap="round" strokeDasharray="1 9" />
          <path d="M86 40 l-2-10 M86 40 l-10 2" stroke={DEEP} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "shoulders":
      return (
        <g>
          <path d="M26 88 Q60 22 94 88" fill="none" stroke={SAGE} strokeWidth="4.5" strokeLinecap="round" strokeDasharray="1 9" />
          <Dumbbell x={34} y={52} s={0.92} rotate={-24} />
          <Dumbbell x={86} y={52} s={0.92} rotate={24} fill={CLAY} />
          <circle cx="60" cy="84" r="11" fill={AMBER} />
          <path d="M42 100 h36" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        </g>
      );
    case "arms":
      return (
        <g>
          <path d="M30 92 Q38 48 66 40" fill="none" stroke={SAGE} strokeWidth="4.5" strokeLinecap="round" strokeDasharray="1 9" />
          <Dumbbell x={72} y={44} s={1.18} rotate={-18} />
          <Dumbbell x={38} y={88} s={0.82} rotate={10} fill={CLAY} />
        </g>
      );
    case "core":
      return (
        <g>
          <rect x="16" y="84" width="88" height="10" rx="5" fill={SAGE} />
          <path d="M28 78 L78 62" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <circle cx="86" cy="59" r="8" fill={AMBER} />
          <path d="M34 78 v6 M72 65 l6 15" stroke={DEEP} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="38" cy="38" r="15" fill="none" stroke={DEEP} strokeWidth="4" />
          <path d="M38 38 V28 M38 38 l8 5" stroke={DEEP} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "conditioning":
      return (
        <g>
          <path d="M14 92 q14-14 28 0 q14 14 28 0 q14-14 28 0" fill="none" stroke={CLAY} strokeWidth="5" strokeLinecap="round" />
          <path d="M46 58 a14 14 0 1 1 28 0" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <circle cx="60" cy="76" r="19" fill={DEEP} />
          <circle cx="53" cy="69" r="5" fill="#FFFFFF" opacity=".28" />
          <path d="M22 34 h16 M84 28 h14" stroke={AMBER} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    default:
      return (
        <g>
          <Dumbbell x={42} y={66} s={1.05} rotate={-14} />
          <Dumbbell x={80} y={50} s={0.9} rotate={16} fill={CLAY} />
          <path d="M24 96 h72" stroke={SAND} strokeWidth="5" strokeLinecap="round" />
        </g>
      );
  }
}

export function ExerciseArtwork({ name, muscleGroup }) {
  const category = exerciseCategory(name, muscleGroup);
  const [from, to] = SCENE_BG[category] || SCENE_BG.generic;
  const gid = `exart-${category}`;
  return (
    <svg viewBox="0 0 120 120" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{ display: "block" }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${gid})`} />
      <circle cx="94" cy="24" r="30" fill="#FFFFFF" opacity=".34" />
      <circle cx="16" cy="104" r="24" fill="#FFFFFF" opacity=".22" />
      <ellipse cx="60" cy="102" rx="42" ry="7" fill="#8A6D45" opacity=".16" />
      <Scene category={category} />
    </svg>
  );
}

// The card image: real video thumbnail when there is one, category
// artwork otherwise. A small play badge only when a video exists; a
// deep-teal tick badge when the exercise is done. Thumbnail loading
// falls back mq -> hq -> illustration (mq is true 16:9, no black
// letterbox bars; hq is scaled to crop its baked-in bars out), and
// the failure state resets whenever the thumbnail changes (library
// arriving late, a swap, ...). priority = hero / NEXT exercise: load
// eagerly at high priority; everything below the fold stays lazy.
// fill = image spans its container width at 16:9 (superset A/B switch
// cards, Denis 2026-12-15: "make them fit the screen"). width/height
// override the square size for a bigger selected-exercise visual.
export function ExerciseVisual({ name, muscleGroup, thumb, size = 80, width = null, height = null, radius = 16, done = false, onTap = null, large = false, fill = false, fillAspect = "16 / 9", priority = false, hidePlayBadge = false }) {
  const chain = large && thumb?.thumbsLarge?.length ? thumb.thumbsLarge : thumb?.thumbs;
  const srcs = chain?.length ? chain : thumb?.thumb ? [thumb.thumb] : [];
  const srcKey = srcs.join("|");
  const [failed, setFailed] = useState({ key: "", idx: 0 });
  const idx = failed.key === srcKey ? failed.idx : 0;
  const src = srcs[idx] || null;
  const showPhoto = !!src;
  // hqdefault is 4:3 with the 16:9 frame letterboxed inside it; scale
  // up so the black bars fall outside the frame. mq/maxres need none.
  const cropBars = !!src && src.includes("hqdefault");
  const style = {
    width: large || fill ? "100%" : width || size,
    height: large ? 190 : fill ? undefined : height || size,
    aspectRatio: fill ? fillAspect : undefined,
    borderRadius: radius,
    overflow: "visible",
    position: "relative",
    flexShrink: 0,
    display: "block",
    padding: 0,
    border: "none",
    background: "transparent",
    cursor: onTap ? "pointer" : "default",
  };
  const inner = (
    <>
      <span style={{ position: "absolute", inset: 0, borderRadius: radius, overflow: "hidden", display: "block", border: fill ? "none" : `1px solid ${TRAIN.hairline}`, boxSizing: "border-box" }}>
        {showPhoto
          ? <img src={src} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed({ key: srcKey, idx: idx + 1 })} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", transform: cropBars ? "scale(1.34)" : undefined }} />
          : <ExerciseArtwork name={name} muscleGroup={muscleGroup} />}
        {showPhoto && !hidePlayBadge && (
          <PlayBadge width={large ? 22 : fill ? 19 : (width || size) >= 88 ? 19 : (width || size) >= 72 ? 16 : (width || size) >= 48 ? 14 : 12} style={{ position: "absolute", right: large || fill ? 7 : 5, bottom: large || fill ? 7 : 5 }} />
        )}
      </span>
      {done && (
        <span aria-label="Done" style={{ position: "absolute", top: fill ? 7 : -6, right: fill ? 7 : -6, width: 22, height: 22, borderRadius: "50%", background: TRAIN.deep, border: `2px solid ${TRAIN.surface}`, color: "#FFFFFF", fontSize: 11, fontWeight: 800, display: "grid", placeItems: "center", lineHeight: 1, zIndex: 2 }}>✓</span>
      )}
    </>
  );
  if (!onTap) return <span style={style}>{inner}</span>;
  return (
    <button type="button" onClick={onTap} aria-label={`${name} details${showPhoto ? " and video" : ""}`} style={style}>
      {inner}
    </button>
  );
}
