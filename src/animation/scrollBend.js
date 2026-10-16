const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };

/** Bend only near the viewport edges; the reading area stays completely flat. */
export function getScrollBend({ top, height, viewportHeight, scroll, maxScroll, compact = false }) {
  const zone = Math.min(120, viewportHeight * 0.12);
  const surfaceTop = top - scroll;
  const surfaceBottom = surfaceTop + height;
  // Start only when the visible fragment is entirely inside an edge band.
  // Using the center here would tilt content that is still in the reading area.
  const upper = smooth((zone - surfaceBottom) / zone) * smooth(scroll / 240);
  const lower = smooth((surfaceTop - (viewportHeight - zone)) / zone) * smooth((maxScroll - scroll) / 240);
  const amount = Math.max(upper, lower);
  return {
    // Concave: the upper edge lifts from its bottom hinge, and the lower
    // edge lifts from its top hinge. Both move toward the viewer (+Z).
    angle: (lower - upper) * (compact ? 36 : 46),
    scale: 1 - amount * 0.035,
    origin: upper > 0 ? 100 : lower > 0 ? 0 : 50,
  };
}
