import test from "node:test";
import assert from "node:assert/strict";
import { shiftDayLabel, recentNewShifts, escalaNotice, ESCALA_JANELA_MS } from "./functions/escala-aviso.mjs";

const now = Date.UTC(2026, 11, 22, 15, 0, 0);
const today = "2026-12-22";
const sh = (date, extra = {}) => ({ date, start: "18:00", end: "23:00", role: "Salão", status: "scheduled", responseStatus: "pending", createdAt: now - 1000, ...extra });

test("escala: dia da semana em português", () => {
  assert.equal(shiftDayLabel("2026-12-27"), "dom 27/12");
  assert.equal(shiftDayLabel("2026-12-26"), "sáb 26/12");
  assert.equal(shiftDayLabel("x"), "");
});

test("escala: uma escala nova mostra dia, horário e função", () => {
  const s = sh("2026-12-26");
  const n = escalaNotice(s, [s], today);
  assert.equal(n.title, "📅 Nova escala: sáb 26/12");
  assert.equal(n.body, "18:00 às 23:00 · Salão. Toque para confirmar se vai.");
  assert.equal(n.tag, "rh-citta-escala");
});

test("escala: sem horário nem função continua legível", () => {
  const s = sh("2026-12-26", { start: "", end: "", role: "" });
  assert.equal(escalaNotice(s, [s], today).body, "Toque para confirmar se vai.");
});

test("escala fixa (já confirmada) não pede confirmação", () => {
  const s = sh("2026-12-26", { responseStatus: "confirmed", autoConfirmed: true });
  assert.match(escalaNotice(s, [s], today).body, /ver na Agenda/);
});

test("escala: mês montado de uma vez vira um aviso só", () => {
  const list = ["2026-12-30", "2026-12-23", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29"].map((d) => sh(d));
  const recent = recentNewShifts(list, { today, now });
  assert.deepEqual(recent.map((s) => s.date), ["2026-12-23", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30"]);
  const n = escalaNotice(list[0], recent, today);
  assert.equal(n.title, "📅 6 escalas novas");
  assert.equal(n.body, "23/12, 26/12, 27/12, 28/12 e mais 2. Toque para confirmar se vai.");
});

test("escala: antigas, passadas e canceladas ficam de fora", () => {
  const list = [
    sh("2026-12-26"),
    sh("2026-12-27", { createdAt: now - ESCALA_JANELA_MS - 1 }),
    sh("2026-12-20"),
    sh("2026-12-28", { status: "cancelled" }),
    sh("2026-12-29", { createdAt: null }),
    sh("2026-12-30", { createdAt: { toMillis: () => now - 500 } }),
  ];
  assert.deepEqual(recentNewShifts(list, { today, now }).map((s) => s.date), ["2026-12-26", "2026-12-30"]);
});

test("escala: dia que já passou ou cancelada não avisa", () => {
  assert.equal(escalaNotice(sh("2026-12-21"), [], today), null);
  assert.equal(escalaNotice(sh("2026-12-26", { status: "cancelled" }), [], today), null);
  assert.equal(escalaNotice(null, [], today), null);
});

test("escala: sem lista de recentes usa a própria escala", () => {
  assert.equal(escalaNotice(sh("2026-12-26"), [], today).title, "📅 Nova escala: sáb 26/12");
});
