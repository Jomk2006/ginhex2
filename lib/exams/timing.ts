/** Shared exam-clock rules. `durationMinutes == null` means the exam is UNTIMED. */
export const GRACE_MS = 30_000;

export function isTimed(durationMinutes: number | null | undefined): durationMinutes is number {
  return typeof durationMinutes === "number" && durationMinutes > 0;
}

/** Hard server deadline (start + duration + grace) in ms, or null when untimed. */
export function attemptDeadlineMs(startedAt: string, durationMinutes: number | null | undefined): number | null {
  if (!isTimed(durationMinutes)) return null;
  return new Date(startedAt).getTime() + durationMinutes * 60_000 + GRACE_MS;
}

/** True only for timed exams whose deadline has passed. Untimed attempts never expire. */
export function isAttemptExpired(startedAt: string, durationMinutes: number | null | undefined, nowMs: number): boolean {
  const d = attemptDeadlineMs(startedAt, durationMinutes);
  return d !== null && nowMs > d;
}

/** Seconds the student still has on the visible clock (no grace), or null when untimed. */
export function secondsRemaining(startedAt: string, durationMinutes: number | null | undefined, nowMs: number): number | null {
  if (!isTimed(durationMinutes)) return null;
  return Math.max(0, Math.round((new Date(startedAt).getTime() + durationMinutes * 60_000 - nowMs) / 1000));
}
