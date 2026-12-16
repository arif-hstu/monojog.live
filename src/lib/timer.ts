// Shared Pomodoro: every room runs the same 25/5 cycle derived from wall-clock time,
// so everyone is in sync without the server storing any timer state.
export const FOCUS_MIN = 25;
export const BREAK_MIN = 5;
const CYCLE_MS = (FOCUS_MIN + BREAK_MIN) * 60_000;
// Cycles start on the hour and half hour (Dhaka is UTC+6, a whole number of hours).
const EPOCH = 0;

export type Phase = { kind: "focus" | "break"; remainingMs: number; totalMs: number; cycleIndex: number };

export function phaseAt(nowMs: number): Phase {
  const sinceEpoch = nowMs - EPOCH;
  const cycleIndex = Math.floor(sinceEpoch / CYCLE_MS);
  const inCycle = sinceEpoch - cycleIndex * CYCLE_MS;
  const focusMs = FOCUS_MIN * 60_000;
  if (inCycle < focusMs) return { kind: "focus", remainingMs: focusMs - inCycle, totalMs: focusMs, cycleIndex };
  return { kind: "break", remainingMs: CYCLE_MS - inCycle, totalMs: BREAK_MIN * 60_000, cycleIndex };
}
