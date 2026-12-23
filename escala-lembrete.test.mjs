import test from "node:test";
import assert from "node:assert/strict";
import { pendingShiftsByEmployee, lembreteNotice, enviarLembretes } from "./functions/escala-lembrete.mjs";

const date = "2026-12-26";
const sh = (uid, extra = {}) => ({ uid, date, start: "18:00", end: "23:00", role: "Salão", status: "scheduled", responseStatus: "pending", ...extra });

test("lembrete: só quem não respondeu à escala do dia", () => {
  const list = [
    sh("ana"),
    sh("bia", { responseStatus: undefined }), // escala vinda da agenda do Google não tem o campo
    sh("caio", { responseStatus: "confirmed" }),
    sh("duda", { responseStatus: "declined" }),
    sh("eva", { status: "cancelled" }),
    sh("fabio", { date: "2026-12-27" }),
    sh(""),
  ];
  assert.deepEqual([...pendingShiftsByEmployee(list, date).keys()], ["ana", "bia"]);
});

test("lembrete: texto com dia, horário e função", () => {
  const n = lembreteNotice([sh("ana")]);
  assert.equal(n.title, "⏰ Você vem amanhã, sáb 26/12?");
  assert.equal(n.body, "18:00 às 23:00 · Salão. Toque para responder Vou ou Não vou.");
  assert.notEqual(n.tag, "rh-citta-escala"); // não apaga o aviso de escala nova
  assert.equal(lembreteNotice([sh("ana", { start: "", end: "", role: "" })]).body, "Toque para responder Vou ou Não vou.");
  assert.equal(lembreteNotice([]), null);
});

test("lembrete: dois turnos no dia viram um aviso só, em ordem", () => {
  const list = pendingShiftsByEmployee([sh("ana"), sh("ana", { start: "11:00", end: "15:00" })], date).get("ana");
  assert.equal(lembreteNotice(list).body, "11:00 às 15:00 e 18:00 às 23:00. Toque para responder Vou ou Não vou.");
});

function fakeEnv(shifts, tokens, fail = {}, closedDates = null) {
  const sent = [], updates = [];
  const db = {
    collection: () => ({ where: (f, op, v) => ({ get: async () => ({ docs: shifts.filter((s) => s[f] === v).map((s) => ({ data: () => s })) }) }) }),
    doc: (path) => {
      if (path === "reservation_public/config") return { get: async () => {
        if (fail.config) throw new Error("sem leitura");
        return { data: () => (closedDates ? { closedDates } : undefined) };
      } };
      const uid = path.split("/")[1];
      return { get: async () => {
        if (fail.read === uid) throw new Error("sem leitura");
        return { exists: uid in tokens, data: () => ({ tokens: tokens[uid] }), ref: { update: async (u) => updates.push([uid, u]) } };
      } };
    },
  };
  const messaging = { sendEachForMulticast: async (m) => {
    sent.push(m);
    const responses = m.tokens.map((t) => (t === "morto" ? { success: false, error: { code: "messaging/registration-token-not-registered" } } : { success: true }));
    return { responses, successCount: responses.filter((r) => r.success).length, failureCount: responses.filter((r) => !r.success).length };
  } };
  return { db, messaging, sent, updates };
}

test("lembrete: envia a quem ligou os avisos e limpa aparelho morto", async () => {
  const env = fakeEnv([sh("ana"), sh("bia"), sh("caio", { responseStatus: "confirmed" })], { ana: ["a1", "morto"], caio: ["c1"] });
  const total = await enviarLembretes({ ...env, date, arrayRemove: (...t) => t });
  assert.deepEqual(total, { pending: 2, withoutPush: 1, sent: 1, failed: 1, removed: 1 });
  assert.equal(env.sent.length, 1);
  assert.deepEqual(env.updates, [["ana", { tokens: ["morto"] }]]);
});

test("lembrete: erro com uma pessoa não impede as outras", async () => {
  const env = fakeEnv([sh("ana"), sh("bia")], { ana: ["a1"], bia: ["b1"] }, { read: "ana" });
  const errors = [];
  const total = await enviarLembretes({ ...env, date, arrayRemove: (...t) => t, onError: (uid) => errors.push(uid) });
  assert.equal(total.sent, 1);
  assert.deepEqual(errors, ["ana"]);
});

test("lembrete: dia sem expediente não avisa ninguém; outra data fechada não atrapalha", async () => {
  const closed = fakeEnv([sh("ana")], { ana: ["a1"] }, {}, { [date]: "" });
  assert.deepEqual(await enviarLembretes({ ...closed, date, arrayRemove: (...t) => t }), { closed: true, pending: 0, withoutPush: 0, sent: 0, failed: 0, removed: 0 });
  assert.equal(closed.sent.length, 0);
  const other = fakeEnv([sh("ana")], { ana: ["a1"] }, {}, { "2020-01-01": "Natal" });
  assert.equal((await enviarLembretes({ ...other, date, arrayRemove: (...t) => t })).sent, 1);
});

test("lembrete: falha ao ler os dias sem expediente não impede o aviso", async () => {
  const env = fakeEnv([sh("ana")], { ana: ["a1"] }, { config: true });
  assert.equal((await enviarLembretes({ ...env, date, arrayRemove: (...t) => t })).sent, 1);
});
