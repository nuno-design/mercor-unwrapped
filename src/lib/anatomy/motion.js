// Motion primitives from wheresryan22/anatomy, kit/gl.mjs (MIT).
// Keep velocity continuous when a pointer target or a mechanism changes.
export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const burst = (age, rise, fall) => age > 0
  ? smooth(0, rise, age) * Math.exp(-Math.max(0, age - rise) / fall)
  : 0;

export function settle(state, target, dt, seconds, calm = false) {
  if (calm) { state.x = target; state.v = 0; return false; }
  const w = 1 / seconds;
  for (let index = 0; index < 4; index++) {
    const h = dt / 4;
    state.v += (w * w * (target - state.x) - 2 * w * state.v) * h;
    state.x += state.v * h;
  }
  if (Math.abs(target - state.x) < 1e-4 && Math.abs(state.v) < 1e-4) {
    state.x = target; state.v = 0; return false;
  }
  return true;
}
