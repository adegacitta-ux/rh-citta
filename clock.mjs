export const MAX_CLOCK_SHIFT_HOURS = 16;

export function clockExitReminderAt(entryAt) {
  if (!(entryAt instanceof Date) || !Number.isFinite(entryAt.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(entryAt);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  let deadline = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), 5, 30);
  if (deadline <= entryAt.getTime()) deadline += 24 * 60 * 60 * 1000;
  return new Date(deadline);
}

export function validateClockExit(entryAt, exitAt, now = new Date()) {
  const start = entryAt instanceof Date ? entryAt.getTime() : NaN;
  const end = exitAt instanceof Date ? exitAt.getTime() : NaN;
  const current = now instanceof Date ? now.getTime() : NaN;

  if (![start, end, current].every(Number.isFinite)) return { valid: false, reason: "invalid-date" };
  if (end <= start) return { valid: false, reason: "exit-before-entry" };
  if (end > current) return { valid: false, reason: "exit-in-future" };

  const durationMinutes = Math.floor((end - start) / 60000);
  if (durationMinutes > MAX_CLOCK_SHIFT_HOURS * 60) return { valid: false, reason: "shift-too-long" };
  return { valid: true, durationMinutes };
}

// "Noite de trabalho": até as 06h ainda vale a noite anterior (turnos passam da meia-noite).
export const WORK_DAY_CUTOFF_HOUR = 6;
export function workDayKeyAt(now = new Date(), cutoffHour = WORK_DAY_CUTOFF_HOUR) {
  const shifted = new Date(now.getTime() - cutoffHour * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(shifted);
  const v = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return v.year + "-" + v.month + "-" + v.day;
}
