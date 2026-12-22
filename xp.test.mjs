import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanTaskXp, levelFor, levelProgress, levelsToRecord, levelUpId, taskCompletedEvent, adjustmentEvent, xpBalance, XP_TASK_MAX, brasiliaParts, punctualityDay, punctualityEvent, recognitionEvent, unseenRecognitions, LEVELS, workedHoursPoints, workedHoursEvent, hoursToClaim, WORKED_HOURS, falseMarkLoss, lossWithinBalance, xpRemovedFrom, unseenPenalties, strikeFor, talkAlerts, penaltyExplanation, penaltyNextStep, sadUntil } from "./xp.mjs";
import { capivaraSVG, CAPIVARA_LEVEL_TEXT } from "./capivara.mjs";

const item = { id: "t_T1_emp_sS1", employeeId: "emp", title: "Repor vinhos", xpPoints: 10 };

test("níveis da capivara nos limites da tabela", () => {
  assert.deepEqual([0, 199, 200, 749, 750, 2499, 2500, 7999, 8000, 99999].map((x) => levelFor(x).name),
    ["Filhote", "Filhote", "Aprendiz", "Aprendiz", "Parceiro", "Parceiro", "Lenda do Boteco", "Lenda do Boteco", "Ícone do Città", "Ícone do Città"]);
  assert.equal(levelFor(-5).level, 1);
});

test("barra até o próximo nível", () => {
  assert.deepEqual([levelProgress(100).percent, levelProgress(100).toNext], [50, 100]);
  assert.deepEqual([levelProgress(475).percent, levelProgress(475).next.name], [50, "Parceiro"]);
  assert.deepEqual([levelProgress(5250).percent, levelProgress(5250).next.name], [50, "Ícone do Città"]);
  assert.equal(levelProgress(9000).percent, 100);
  assert.equal(levelProgress(9000).next, null);
});

test("evolução registrada uma vez só (inclusive pulando nível)", () => {
  assert.deepEqual(levelsToRecord(199, []), []);
  assert.deepEqual(levelsToRecord(210, []), [2]);
  assert.deepEqual(levelsToRecord(210, [2]), []);
  assert.deepEqual(levelsToRecord(800, [2]), [3]);
  assert.deepEqual(levelsToRecord(2600, []), [2, 3, 4]);
  assert.deepEqual(levelsToRecord(8000, [2, 3, 4]), [5]);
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

const H = 3600000;
const t0 = Date.UTC(2026, 11, 13, 22, 0); // 13/12 19h Brasília
test("horas: 1 XP por hora completa, máximo 12", () => {
  assert.equal(workedHoursPoints(t0, t0 + 59 * 60000), 0);
  assert.equal(workedHoursPoints(t0, t0 + H), 1);
  assert.equal(workedHoursPoints(t0, t0 + 6 * H + 59 * 60000), 6);
  assert.equal(workedHoursPoints(t0, t0 + 20 * H), 12);
  assert.equal(workedHoursPoints(t0 + H, t0), 0);
  assert.equal(workedHoursPoints(new Date(t0), { toMillis: () => t0 + 3 * H }), 3);
});

test("horas: evento com id fixo por ponto, só ponto fechado, do dono e a partir de 13/12", () => {
  const entry = { id: "E1", employeeId: "emp", entryAt: t0, exitAt: t0 + 7.5 * H };
  const ev = workedHoursEvent({ employeeId: "emp", entry, actorUid: "emp" });
  assert.equal(ev.id, "emp_worked_hours_attendance_E1");
  assert.deepEqual([ev.data.points, ev.data.eventType, ev.data.sourceType, ev.data.sourceId, ev.data.reason, ev.data.validatedBy], [7, "worked_hours", "attendance", "E1", "Horas trabalhadas", null]);
  assert.equal(workedHoursEvent({ employeeId: "emp", entry: { ...entry, exitAt: null }, actorUid: "emp" }), null);
  assert.equal(workedHoursEvent({ employeeId: "outro", entry, actorUid: "outro" }), null);
  assert.equal(workedHoursEvent({ employeeId: "emp", entry: { ...entry, exitAt: t0 + 30 * 60000 }, actorUid: "emp" }), null);
  const old = { ...entry, entryAt: WORKED_HOURS.sinceMs - H, exitAt: WORKED_HOURS.sinceMs + 5 * H };
  assert.equal(workedHoursEvent({ employeeId: "emp", entry: old, actorUid: "emp" }), null);
});

test("horas: só pontos fechados recentes entram na fila", () => {
  const list = [
    { id: "a", employeeId: "emp", entryAt: t0, exitAt: t0 + 5 * H },
    { id: "b", employeeId: "emp", entryAt: t0 + 24 * H, exitAt: null },
    { id: "c", employeeId: "emp", entryAt: t0 - 2 * 86400000, exitAt: t0 - 2 * 86400000 + 5 * H },
    { id: "d", employeeId: "x", entryAt: t0, exitAt: t0 + 5 * H },
    { id: "e", employeeId: "emp", entryAt: t0, exitAt: t0 + 20 * 60000 },
  ];
  assert.deepEqual(hoursToClaim(list, "emp", t0 + 2 * 86400000).map((e) => e.id), ["a"]);
  assert.deepEqual(hoursToClaim(list, "emp", t0 + 60 * 86400000).map((e) => e.id), []);
});

test("marcou e não fez: perde os pontos da tarefa, sem saldo negativo", () => {
  assert.equal(falseMarkLoss({ xpPoints: 10 }), 10); // recusada na aprovação
  assert.equal(falseMarkLoss({ xpPoints: 10, xpAwarded: 10 }), 20); // já aprovada: devolve 10 e perde 10
  assert.equal(falseMarkLoss({ xpPoints: 0 }), 0);
  assert.equal(falseMarkLoss(null), 0);
  assert.equal(lossWithinBalance(10, 35), 10);
  assert.equal(lossWithinBalance(10, 4), 4);
  assert.equal(lossWithinBalance(10, 0), 0);
  assert.equal(xpRemovedFrom({ corrections: [{ xpRemoved: 5 }, { xpRemoved: 10 }] }), 10);
  assert.equal(xpRemovedFrom({ corrections: [{ xpRemoved: 10 }, { action: "reopen" }] }), 0);
  assert.equal(xpRemovedFrom({}), 0);
});

test("aviso de penalidade: só descontos novos, não vistos e depois da estreia", () => {
  const mk = (id, iso, points = -10, extra = {}) => ({ idempotencyKey: id, eventType: "task_adjustment", points, status: "active", createdAt: new Date(iso), ...extra });
  const list = unseenPenalties([
    mk("b", "2026-12-24T22:00:00Z"), mk("a", "2026-12-23T22:00:00Z"), mk("visto", "2026-12-23T22:00:00Z"),
    mk("antes", "2026-12-21T22:00:00Z"), mk("amais", "2026-12-23T22:00:00Z", 10), mk("outro", "2026-12-23T22:00:00Z", -5, { eventType: "recognition" }),
  ], ["visto"], Date.parse("2026-12-25T12:00:00Z"));
  assert.deepEqual(list.map((e) => e.idempotencyKey), ["a", "b"]);
});

const falsa = (workDay, strike = 1, extra = {}) => ({ employeeId: "e", workDay, status: "cancelled", corrections: [{ action: "undone", strike, at: new Date(workDay + "T23:00:00Z") }], ...extra });
test("marcou e não fez: dobro na 2ª noite em 30 dias, triplo da 3ª em diante", () => {
  const item = { employeeId: "e", workDay: "2027-01-20", xpPoints: 10 };
  assert.equal(strikeFor(item, []), 1);
  assert.equal(strikeFor(item, [falsa("2027-01-20")]), 1); // mesma noite = mesma vez
  assert.equal(strikeFor(item, [falsa("2027-01-10"), falsa("2027-01-10")]), 2);
  assert.equal(strikeFor(item, [falsa("2027-01-10"), falsa("2027-01-05")]), 3);
  assert.equal(strikeFor(item, [falsa("2026-12-21")]), 1); // 30 dias depois não conta mais
  assert.equal(strikeFor(item, [falsa("2027-01-10", 1, { employeeId: "outro" })]), 1);
  assert.equal(strikeFor(item, [falsa("2027-01-10", 1, { corrections: [{ action: "reject" }] })]), 1);
  assert.equal(strikeFor(item, [falsa("2027-01-10", 0)]), 1); // de antes da regra
  assert.deepEqual([1, 2, 3, 7].map((s) => falseMarkLoss(item, s)), [10, 20, 30, 30]);
  assert.equal(falseMarkLoss({ ...item, xpAwarded: 10 }, 2), 30);
});

test("alerta para conversar: 3ª vez, some com Já conversei e volta se repetir", () => {
  const now = Date.parse("2027-01-21T12:00:00Z");
  const items = [falsa("2027-01-10", 2), falsa("2027-01-20", 3)];
  assert.deepEqual(talkAlerts(items, {}, now), [{ employeeId: "e", strike: 3 }]);
  assert.deepEqual(talkAlerts(items.slice(0, 1), {}, now), []);
  assert.deepEqual(talkAlerts(items, { e: now }, now), []);
  assert.deepEqual(talkAlerts([...items, falsa("2027-01-22", 4)], { e: now }, now + 2 * 86400000), [{ employeeId: "e", strike: 4 }]);
  assert.deepEqual(talkAlerts(items, {}, now + 31 * 86400000), []);
});

test("explicação do desconto para o colaborador", () => {
  const detail = { title: "Varrer", workDay: "2027-01-20", reason: "Salão sujo", points: 10, refunded: 0, strike: 2 };
  const text = penaltyExplanation({ points: -20, detail }).join("\n");
  assert.match(text, /“Varrer” como feita em 2027-01-20/);
  assert.match(text, /10 XP × 2 = 20 XP, porque foi a 2ª vez em 30 dias/);
  assert.doesNotMatch(text, /zero|aprovada/);
  assert.match(penaltyExplanation({ points: -5, detail: { ...detail, refunded: 10 } }).join(" "), /10 XP que ela deu.*saldo ficou em zero/);
  assert.deepEqual(penaltyExplanation({ points: -5, reason: "Atraso" }), ["Atraso"]);
  assert.match(penaltyNextStep(1), /dobro/); assert.match(penaltyNextStep(2), /triplo/); assert.match(penaltyNextStep(3), /conversar/);
});

test("capivara triste por 24 horas depois do desconto", () => {
  const at = new Date("2027-01-20T22:00:00Z");
  assert.equal(sadUntil([{ eventType: "task_adjustment", points: -10, status: "active", createdAt: at }]), at.getTime() + 86400000);
  assert.equal(sadUntil([{ eventType: "task_adjustment", points: 10, status: "active", createdAt: at }]), 0);
  assert.match(capivaraSVG(3, { sad: true }), /cap-sad/);
  assert.doesNotMatch(capivaraSVG(3), /cap-sad/);
});
