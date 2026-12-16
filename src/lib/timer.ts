// Personal Pomodoro timers: everyone in a room runs their own. Others only see the mode.
export const PRESETS = [
  { f: 25, b: 5 },
  { f: 50, b: 10 },
  { f: 90, b: 20 },
] as const;

/** i = not started, f = focus, b = break, p = focus paused */
export type TimerMode = "i" | "f" | "b" | "p";

export type TimerState = {
  m: TimerMode;
  /** Server-clock ms when the current focus/break ends (f, b). */
  e: number | null;
  /** Remaining focus ms while paused (p). */
  r: number | null;
  /** Preset index. */
  p: number;
};

export const IDLE_TIMER: TimerState = { m: "i", e: null, r: null, p: 0 };

const MIN = 60_000;

/** Advance a timer to `now`: focus rolls into its break, a finished break returns to idle. */
export function advance(s: TimerState, now: number): { state: TimerState; event: "break" | "done" | null } {
  const preset = PRESETS[s.p] ?? PRESETS[0];
  if (s.m === "f" && s.e !== null && now >= s.e) {
    const breakEnd = s.e + preset.b * MIN;
    if (now >= breakEnd) return { state: { ...s, m: "i", e: null, r: null }, event: "done" };
    return { state: { ...s, m: "b", e: breakEnd, r: null }, event: "break" };
  }
  if (s.m === "b" && s.e !== null && now >= s.e) return { state: { ...s, m: "i", e: null, r: null }, event: "done" };
  return { state: s, event: null };
}

/** Server-side validation of a timer state sent by a client. */
export function sanitizeTimer(x: unknown, now: number): TimerState | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const p = typeof o.p === "number" && Number.isInteger(o.p) && o.p >= 0 && o.p < PRESETS.length ? o.p : null;
  if (p === null) return null;
  const preset = PRESETS[p];
  const slack = 5 * MIN; // tolerate clock skew
  if (o.m === "i") return { m: "i", e: null, r: null, p };
  if (o.m === "f" || o.m === "b") {
    const len = (o.m === "f" ? preset.f : preset.b) * MIN;
    if (typeof o.e !== "number" || o.e < now - slack || o.e > now + len + slack) return null;
    return { m: o.m, e: Math.round(o.e), r: null, p };
  }
  if (o.m === "p") {
    if (typeof o.r !== "number" || o.r < 0 || o.r > preset.f * MIN) return null;
    return { m: "p", e: null, r: Math.round(o.r), p };
  }
  return null;
}
