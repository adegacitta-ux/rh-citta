import test from "node:test";
import assert from "node:assert/strict";
import { SWAP_STATUS, canRequestSwap, buildSwapRequest, swapsICanCover, swapView, approvedShiftPatch } from "./trocas.mjs";

const shift = { id: "s1", uid: "ana", date: "2026-12-28", start: "19:00", end: "23:00", role: "Garçom", status: "scheduled", responseStatus: "confirmed" };

test("quem pode pedir troca", () => {
  assert.equal(canRequestSwap(shift, "ana", "2026-12-21"), true);
  assert.equal(canRequestSwap(shift, "bia", "2026-12-21"), false);
  assert.equal(canRequestSwap({ ...shift, status: "cancelled" }, "ana", "2026-12-21"), false);
  assert.equal(canRequestSwap({ ...shift, responseStatus: "declined" }, "ana", "2026-12-21"), false);
  assert.equal(canRequestSwap({ ...shift, responseStatus: undefined }, "ana", "2026-12-21"), true);
  assert.equal(canRequestSwap(shift, "ana", "2026-12-29"), false);
  assert.equal(canRequestSwap(null, "ana", "2026-12-21"), false);
});

test("pedido copia a escala e corta o recado", () => {
  const t = { server: true };
  const r = buildSwapRequest(shift, { fullName: "Ana Souza" }, "  " + "x".repeat(200), t);
  assert.equal(r.shiftId, "s1"); assert.equal(r.date, "2026-12-28"); assert.equal(r.start, "19:00"); assert.equal(r.role, "Garçom");
  assert.equal(r.fromId, "ana"); assert.equal(r.fromName, "Ana Souza"); assert.equal(r.toId, null); assert.equal(r.toName, null);
  assert.equal(r.note.length, 120); assert.equal(r.status, SWAP_STATUS.open); assert.equal(r.createdAt, t); assert.equal(r.updatedAt, t);
  assert.deepEqual(Object.keys(r).sort(), ["createdAt", "date", "end", "fromId", "fromName", "note", "role", "shiftId", "start", "status", "toId", "toName", "updatedAt"]);
});

test("pedidos que posso cobrir", () => {
  const swaps = [
    { shiftId: "a", fromId: "bia", date: "2026-12-30", start: "19:00", status: "open" },
    { shiftId: "b", fromId: "ana", date: "2026-12-30", start: "19:00", status: "open" },
    { shiftId: "c", fromId: "bia", date: "2026-12-28", start: "19:00", status: "open" },
    { shiftId: "d", fromId: "bia", date: "2026-12-20", start: "19:00", status: "open" },
    { shiftId: "e", fromId: "bia", date: "2026-12-29", start: "19:00", status: "accepted" },
    { shiftId: "f", fromId: "caio", date: "2026-12-29", start: "18:00", status: "open" },
  ];
  assert.deepEqual(swapsICanCover(swaps, "ana", ["2026-12-28"], "2026-12-21").map((s) => s.shiftId), ["f", "a"]);
});

test("como a troca aparece para cada um", () => {
  const s = { fromId: "ana", fromName: "Ana", toId: "bia", toName: "Bia" };
  assert.equal(swapView({ ...s, status: "open", toId: null }, "ana").canCancel, true);
  assert.equal(swapView({ ...s, status: "open", toId: null }, "bia"), null);
  assert.match(swapView({ ...s, status: "accepted" }, "ana").label, /Bia vai cobrir/);
  assert.equal(swapView({ ...s, status: "accepted" }, "bia").canWithdraw, true);
  assert.equal(swapView({ ...s, status: "accepted" }, "caio"), null);
  assert.match(swapView({ ...s, status: "approved" }, "bia").label, /você cobre Ana/);
  assert.equal(swapView({ ...s, status: "rejected" }, "ana").canReopen, true);
  assert.equal(swapView({ ...s, status: "cancelled" }, "ana").canReopen, true);
  assert.equal(swapView({ ...s, status: "rejected" }, "bia"), null);
  assert.equal(swapView(null, "ana"), null);
});

test("aprovação passa a escala para quem cobre", () => {
  const t = { server: true };
  assert.deepEqual(approvedShiftPatch({ shiftId: "s1", fromId: "ana", toId: "bia" }, t),
    { uid: "bia", responseStatus: "confirmed", responseAt: t, swappedFromUid: "ana", swapId: "s1", updatedAt: t });
});
