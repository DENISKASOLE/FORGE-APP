// Previous-screen history (Denis, 2026-12-16): Back returns to the
// screen you actually came from, not always Home. Pure stack helpers so
// client and coach shells share one behaviour and it stays testable.
export function pushHistory(stack, from, to) {
  if (!from || !to || from === to) return stack || [];
  const next = [...(stack || [])];
  if (next[next.length - 1] !== from) next.push(from);
  return next.slice(-30);
}

export function popHistory(stack, fallback) {
  const next = [...(stack || [])];
  const target = next.pop() || fallback || null;
  return { target, stack: next };
}
