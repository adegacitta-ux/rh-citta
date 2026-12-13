import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanTaskXp, levelFor, levelProgress, levelsToRecord, levelUpId, taskCompletedEvent, adjustmentEvent, xpBalance, XP_TASK_MAX, brasiliaParts, punctualityDay, punctualityEvent, recognitionEvent, unseenRecognitions, LEVELS } from "./xp.mjs";
import { capivaraSVG, CAPIVARA_LEVEL_TEXT } from "./capivara.mjs";

const item = { id: "t_T1_emp_sS1", employeeId: "emp", title: "Repor vinhos", xpPoints: 10 };

test("níveis da capivara nos limites da tabela", () => {
  assert.deepEqual([0, 149, 150, 599, 600, 1999, 2000, 5999, 6000, 99999].map((x) => levelFor(x).name),
    ["Filhote", "Filhote", "Aprendiz", "Aprendiz", "Parceiro", "Parceiro", "Lenda do Boteco", "Lenda do Boteco", "Ícone do Città", "Ícone do Città"]);
  assert.equal(levelFor(-5).level, 1);
});

test("barra até o próximo nível", () => {
  assert.deepEqual([levelProgress(75).percent, levelProgress(75).toNext], [50, 75]);
  assert.deepEqual([levelProgress(375).percent, levelProgress(375).next.name], [50, "Parceiro"]);
  assert.deepEqual([levelProgress(4000).percent, levelProgress(4000).next.name], [50, "Ícone do Città"]);
  assert.equal(levelProgress(7000).percent, 100);
  assert.equal(levelProgress(7000).next, null);
});

test("evolução registrada uma vez só (inclusive pulando nível)", () => {
  assert.deepEqual(levelsToRecord(120, []), []);
  assert.deepEqual(levelsToRecord(160, []), [2]);
  assert.deepEqual(levelsToRecord(160, [2]), []);
  assert.deepEqual(levelsToRecord(700, [2]), [3]);
  assert.deepEqual(levelsToRecord(2100, []), [2, 3, 4]);
  assert.deepEqual(levelsToRecord(6000, [2, 3, 4]), [5]);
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

test("níveis: mínimos das regras do Firestore iguais aos do app", () => {
  const rules = readFileSync(new URL("./firestore.rules", import.meta.url), "utf8");
  const m = rules.match(/totalXp >= (\{[^}]*\})\[string\(request\.resource\.data\.level\)\]/);
  assert.ok(m, "mapa de mínimos encontrado nas regras");
  const map = JSON.parse(m[1].replace(/'/g, '"'));
  const app = Object.fromEntries(LEVELS.filter((l) => l.level >= 2).map((l) => [String(l.level), l.min]));
  assert.deepEqual(map, app);
  assert.match(rules, /request\.resource\.data\.level in \[2, 3, 4, 5\]/);
});

test("capivara: nível 5 tem capa e auréola, níveis fora do intervalo ficam entre 1 e 5", () => {
  const svg5 = capivaraSVG(5);
  assert.match(svg5, /cap-cape/);
  assert.match(svg5, /cap-halo/);
  assert.match(svg5, /cap-crown/);
  assert.doesNotMatch(capivaraSVG(4), /cap-cape/);
  assert.match(capivaraSVG(9), /capivara-l5/);
  assert.match(capivaraSVG(0), /capivara-l1/);
  assert.ok(CAPIVARA_LEVEL_TEXT[5]);
});
