import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanTaskXp, levelFor, levelProgress, levelsToRecord, levelUpId, taskCompletedEvent, adjustmentEvent, xpBalance, XP_TASK_MAX } from "./xp.mjs";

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
