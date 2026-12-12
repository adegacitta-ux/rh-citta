import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanTaskXp, levelFor, levelProgress, levelsToRecord, levelUpId, taskCompletedEvent, adjustmentEvent, xpBalance, XP_TASK_MAX, brasiliaParts, punctualityDay, punctualityEvent, recognitionEvent, unseenRecognitions } from "./xp.mjs";

const item = { id: "t_T1_emp_sS1", employeeId: "emp", title: "Repor vinhos", xpPoints: 10 };

test("níveis da capivara nos limites da tabela", () => {
  assert.deepEqual([0, 99, 100, 249, 250, 499, 500, 5000].map((x) => levelFor(x).name),
    ["Filhote", "Filhote", "Aprendiz", "Aprendiz", "Parceiro", "Parceiro", "Lenda do Boteco", "Lenda do Boteco"]);
  assert.equal(levelFor(-5).level, 1);
});

test("barra até o próximo nível", () => {
  assert.deepEqual([levelProgress(50).percent, levelProgress(50).toNext], [50, 50]);
  assert.deepEqual([levelProgress(175).percent, levelProgress(175).next.name], [50, "Parceiro"]);
  assert.equal(levelProgress(600).percent, 100);
  assert.equal(levelProgress(600).next, null);
});

test("evolução registrada uma vez só (inclusive pulando nível)", () => {
  assert.deepEqual(levelsToRecord(90, []), []);
  assert.deepEqual(levelsToRecord(120, []), [2]);
  assert.deepEqual(levelsToRecord(120, [2]), []);
  assert.deepEqual(levelsToRecord(300, [2]), [3]);
  assert.deepEqual(levelsToRecord(520, []), [2, 3, 4]);
  assert.equal(levelUpId("emp", 3), "emp_3");
});

test("XP por tarefa: limite e valores inválidos", () => {
  assert.equal(cleanTaskXp(999), XP_TASK_MAX);
  assert.equal(cleanTaskXp(-3), 0);
  assert.equal(cleanTaskXp("12.6"), 13);
  assert.equal(cleanTaskXp(undefined), 0);
});

test("crédito: usa os pontos gravados na tarefa e a chave é sempre a mesma", () => {
  const a = taskCompletedEvent(item, "emp");
  const b = taskCompletedEvent({ ...item }, "emp");
  assert.equal(a.data.points, 10);
  assert.equal(a.id, "emp_task_completed_checklist_t_T1_emp_sS1");
  assert.equal(a.id, b.id);
  assert.equal(a.data.idempotencyKey, a.id);
  assert.equal(xpBalance([a.data, b.data]), 10); // sincronizar de novo não duplica
  assert.equal(taskCompletedEvent({ ...item, xpPoints: 0 }, "emp"), null);
});

test("correção do RH exige motivo e tem limite; saldo pelo histórico", () => {
  assert.equal(adjustmentEvent({ employeeId: "emp", points: 20, reason: "", actorUid: "adm" }), null);
  assert.equal(adjustmentEvent({ employeeId: "emp", points: 0, reason: "Motivo ok", actorUid: "adm" }), null);
  assert.equal(adjustmentEvent({ employeeId: "emp", points: 9999, reason: "Motivo ok", actorUid: "adm" }), null);
  const adj = adjustmentEvent({ employeeId: "emp", points: -10, reason: "Marcou sem fazer", actorUid: "adm", nonce: "n1" });
  assert.equal(adj.id, "emp_task_adjustment_admin_n1");
  assert.equal(adj.data.validatedBy, "adm");
  const ev = taskCompletedEvent(item, "emp");
  assert.equal(xpBalance([ev.data, adj.data]), 0);
  assert.equal(xpBalance([{ ...ev.data, status: "reverted" }]), 0);
});

test("separação financeira: checklist e XP não usam dados de pagamento", () => {
  for (const file of ["./xp.mjs", "./checklist.mjs", "./checklist.js", "./capivara.mjs"]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    for (const word of ["daily_payments", "service_shares", "service_nights", "goal_bonus_payments", "payroll", "hourlyRate"]) {
      assert.equal(src.includes(word), false, file + " usa " + word);
    }
  }
});

// Horário de Brasília = UTC-3. 15/12/2026 é terça; 13/12 domingo; 14/12 segunda; 19/12 sábado.
const br = (date, hhmm) => new Date(date + "T" + hhmm + ":00-03:00");
test("pontualidade: terça a sábado, entrada entre 12h e 19h10 (Brasília)", () => {
  assert.deepEqual(brasiliaParts(br("2026-12-15", "18:55")), { date: "2026-12-15", weekday: 2, minutes: 18 * 60 + 55 });
  assert.equal(punctualityDay(br("2026-12-15", "18:55")), "2026-12-15");
  assert.equal(punctualityDay(br("2026-12-15", "19:00")), "2026-12-15");
  assert.equal(punctualityDay(br("2026-12-15", "19:10")), "2026-12-15");
  assert.equal(punctualityDay(br("2026-12-15", "19:11")), null);   // atrasado
  assert.equal(punctualityDay(br("2026-12-15", "11:59")), null);   // cedo demais (não é o turno da noite)
  assert.equal(punctualityDay(br("2026-12-19", "18:40")), "2026-12-19"); // sábado
  assert.equal(punctualityDay(br("2026-12-13", "18:40")), null);   // domingo
  assert.equal(punctualityDay(br("2026-12-14", "18:40")), null);   // segunda
  assert.equal(punctualityDay(null), null);
  // Timestamp do Firestore (toMillis) também serve
  assert.equal(punctualityDay({ toMillis: () => br("2026-12-16", "19:05").getTime() }), "2026-12-16");
});

test("pontualidade: +1 XP, um evento por noite (id fixo pela data)", () => {
  const a = punctualityEvent({ employeeId: "emp", entryId: "E1", entryAt: br("2026-12-15", "18:58"), actorUid: "emp" });
  const b = punctualityEvent({ employeeId: "emp", entryId: "E2", entryAt: br("2026-12-15", "19:02"), actorUid: "emp" });
  assert.equal(a.id, "emp_punctuality_punctuality_2026-12-15");
  assert.equal(a.id, b.id); // segunda entrada na mesma noite não dá XP de novo
  assert.equal(a.data.points, 1);
  assert.equal(a.data.timeEntryId, "E1");
  assert.equal(a.data.validatedBy, null);
  assert.equal(a.data.reason, "Pontualidade");
  assert.equal(xpBalance([a.data, b.data]), 1);
  assert.equal(punctualityEvent({ employeeId: "emp", entryId: "E3", entryAt: br("2026-12-15", "19:30"), actorUid: "emp" }), null);
});

test("reconhecimento: RH envia de 1 a 50 XP com motivo", () => {
  const ev = recognitionEvent({ employeeId: "emp", points: 10, reason: "  Ajudou   além do combinado ", actorUid: "adm", nonce: "r1" });
  assert.equal(ev.id, "emp_recognition_admin_r1");
  assert.equal(ev.data.points, 10);
  assert.equal(ev.data.reason, "Ajudou além do combinado");
  assert.equal(ev.data.validatedBy, "adm");
  assert.equal(recognitionEvent({ employeeId: "emp", points: 0, reason: "Motivo ok", actorUid: "adm" }), null);
  assert.equal(recognitionEvent({ employeeId: "emp", points: -5, reason: "Motivo ok", actorUid: "adm" }), null);
  assert.equal(recognitionEvent({ employeeId: "emp", points: 51, reason: "Motivo ok", actorUid: "adm" }), null);
  assert.equal(recognitionEvent({ employeeId: "emp", points: 5, reason: "oi", actorUid: "adm" }), null);
  assert.equal(recognitionEvent({ employeeId: "emp", points: 5, reason: "x".repeat(121), actorUid: "adm" }), null);
});

test("reconhecimento: aviso só dos não vistos e recentes, mais antigo primeiro", () => {
  const now = Date.parse("2026-12-20T12:00:00Z");
  const mk = (k, iso, extra = {}) => ({ eventType: "recognition", status: "active", idempotencyKey: k, createdAt: new Date(iso), points: 5, reason: "Ajudou", ...extra });
  const list = unseenRecognitions([
    mk("b", "2026-12-19T22:00:00Z"),
    mk("a", "2026-12-18T22:00:00Z"),
    mk("visto", "2026-12-19T22:00:00Z"),
    mk("velho", "2026-11-01T22:00:00Z"),
    mk("outro", "2026-12-19T22:00:00Z", { eventType: "task_adjustment" }),
  ], ["visto"], now);
  assert.deepEqual(list.map((e) => e.idempotencyKey), ["a", "b"]);
});
