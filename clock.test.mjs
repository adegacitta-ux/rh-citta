import test from "node:test";
import assert from "node:assert/strict";
import { clockExitReminderAt, validateClockExit } from "./clock.mjs";

test("schedules the forgotten-exit reminder for 02:30 São Paulo time", () => {
  const eveningEntry = new Date("2026-12-10T19:00:00-03:00");
  const earlyEntry = new Date("2026-12-11T01:00:00-03:00");

  assert.equal(clockExitReminderAt(eveningEntry).toISOString(), "2026-12-11T05:30:00.000Z");
  assert.equal(clockExitReminderAt(earlyEntry).toISOString(), "2026-12-11T05:30:00.000Z");
});

test("validates an overnight shift using the actual dates", () => {
  const entry = new Date("2026-12-10T19:00:00-03:00");
  const exit = new Date("2026-12-11T00:30:00-03:00");
  const now = new Date("2026-12-11T08:00:00-03:00");

  assert.deepEqual(validateClockExit(entry, exit, now), { valid: true, durationMinutes: 330 });
});

test("rejects an exit before its entry", () => {
  const entry = new Date("2026-12-10T19:00:00-03:00");
  const exit = new Date("2026-12-10T18:59:00-03:00");

  assert.equal(validateClockExit(entry, exit, new Date("2026-12-11T08:00:00-03:00")).reason, "exit-before-entry");
});

test("rejects future exits and shifts longer than the supported limit", () => {
  const entry = new Date("2026-12-10T19:00:00-03:00");
  const now = new Date("2026-12-11T08:00:00-03:00");

  assert.equal(validateClockExit(entry, new Date("2026-12-11T09:00:00-03:00"), now).reason, "exit-in-future");
  assert.equal(validateClockExit(entry, new Date("2026-12-11T11:01:00-03:00"), new Date("2026-12-11T12:00:00-03:00")).reason, "shift-too-long");
});
