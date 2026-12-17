import { useRef, useState } from "react";
import { haptic } from "./haptics.js";

// Draggable liquid-glass bubble (Denis, 2026-12-17): press the tab
// bar and slide, the glass bubble follows the finger like the iPhone
// tab bar, the tab under it highlights with a haptic tick per tab
// crossed, release opens that tab. A plain tap still taps: selection
// on release only happens after a real drag, and the click that
// follows a drag is swallowed so it cannot select twice.

// Fractional bubble position (0 = first tab centred) for a pointer x.
export function bubblePosFromX(x, rectLeft, rectWidth, count, padding = 0) {
  if (!count || count < 1 || !(rectWidth > padding * 2)) return 0;
  const segW = (rectWidth - padding * 2) / count;
  const pos = (x - rectLeft - padding) / segW - 0.5;
  return Math.min(count - 1, Math.max(0, pos));
}

export function indexFromPos(pos, count) {
  if (!count || count < 1 || !Number.isFinite(pos)) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(pos)));
}

export function indexFromX(x, rectLeft, rectWidth, count, padding = 0) {
  return indexFromPos(bubblePosFromX(x, rectLeft, rectWidth, count, padding), count);
}

const DRAG_THRESHOLD_PX = 6;

export function useDragBubble({ count, activeIndex, padding = 0, onSelect }) {
  const [drag, setDrag] = useState(null); // { pos, index } while sliding
  const gesture = useRef(null);
  const suppressClick = useRef(false);

  const highlightIndex = drag ? drag.index : activeIndex;
  const bubblePos = drag ? drag.pos : Math.max(0, activeIndex);

  function posFor(e) {
    const rect = gesture.current?.rect;
    if (!rect) return null;
    return bubblePosFromX(e.clientX, rect.left, rect.width, count, padding);
  }

  const handlers = {
    onPointerDown(e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      suppressClick.current = false;
      gesture.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        rect: e.currentTarget.getBoundingClientRect(),
        dragging: false,
        index: activeIndex,
      };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* older browsers */ }
    },
    onPointerMove(e) {
      const g = gesture.current;
      if (!g || e.pointerId !== g.pointerId) return;
      if (!g.dragging && Math.abs(e.clientX - g.startX) < DRAG_THRESHOLD_PX) return;
      const pos = posFor(e);
      if (pos == null) return;
      const index = indexFromPos(pos, count);
      if (g.dragging && index !== g.index) haptic("tick");
      g.dragging = true;
      g.index = index;
      setDrag({ pos, index });
    },
    onPointerUp(e) {
      const g = gesture.current;
      gesture.current = null;
      if (!g || e.pointerId !== g.pointerId || !g.dragging) return;
      const pos = posFor(e) ?? g.index;
      const index = indexFromPos(pos, count);
      setDrag(null); // CSS spring takes the bubble the rest of the way
      suppressClick.current = true;
      if (index !== activeIndex) onSelect?.(index);
    },
    onPointerCancel() {
      gesture.current = null;
      setDrag(null);
    },
    // Swallow the click a drag leaves behind; real taps (and keyboard
    // Enter/Space, which fire click with no pointer gesture) pass.
    onClickCapture(e) {
      if (suppressClick.current) {
        suppressClick.current = false;
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };

  return { drag, highlightIndex, bubblePos, handlers };
}
