import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanTemplate, templateAppliesTo, pickTurn, planInstances, dailyItemId, shiftItemId, currentItems,
  groupItems, progressOf, shiftComplete, completionStatus, approvalGain, reviewQueue, isOverdue, cleanMissingName, adminDayRows,
  historyByDay, historyByRole, lastDays, HISTORY_MODES, historyPeopleOptions, STARTER_TEMPLATES, headerMessage, isDeclaredDone,
} from "./checklist.mjs";

const T = (id, extra = {}) => ({ id, title: "Tarefa " + id, description: "", type: "shift", moment: "inicio", roles: ["todos"], order: 0, xpPoints: 10, collectsMissing: false, required: true, active: true, ...extra });
const FUTURE = ["shift", "daily"]; // diárias: preparadas, desligadas no MVP
const sp = (iso) => new Date(iso + "-03:00");

test("modelo: limpa campos, momento só para turno e funções válidas", () => {
  const t = cleanTemplate({ title: "  Conferir   uniforme ", type: "daily", moment: "fim", roles: ["garcom", "xyz"] });
  assert.equal(t.title, "Conferir uniforme");
  assert.equal(t.moment, "");
  assert.deepEqual(t.roles, ["garcom"]);
  assert.equal(t.required, true);
  assert.equal(t.xpPoints, 10);
  assert.equal(cleanTemplate({ title: "abc", xpPoints: 500 }).xpPoints, 50);
  assert.equal(cleanTemplate({ title: "abc", order: -4 }).order, 0);
  assert.deepEqual(cleanTemplate({ title: "abc", roles: [] }).roles, ["todos"]);
  assert.deepEqual(cleanTemplate({ title: "abc", roles: ["todos", "bar"] }).roles, ["todos"]);
  assert.equal(cleanTemplate({ title: "abc", type: "shift", moment: "x" }).moment, "inicio");
});

test("função: exclusiva, várias funções, todos e colaborador com mais de uma função", () => {
  assert.equal(templateAppliesTo(T("a", { roles: ["bar"] }), ["garcom"]), false);
  assert.equal(templateAppliesTo(T("a", { roles: ["bar", "garcom"] }), ["garcom"]), true);
  assert.equal(templateAppliesTo(T("a", { roles: ["todos"] }), []), true);
  assert.equal(templateAppliesTo(T("a", { roles: ["cozinha"] }), ["garcom", "cozinha"]), true);
});

test("turno: escala do dia, ponto aberto e sem escala", () => {
  const shifts = [{ id: "S1", date: "2026-12-11", start: "18:00", end: "02:00", status: "scheduled" }];
  // 17h: dentro da janela (3 h antes)
  assert.equal(pickTurn({ now: sp("2026-12-11T17:00:00"), shifts }).id, "S1");
  // 01h30 do dia seguinte ainda é a noite de 11/12
  const late = pickTurn({ now: sp("2026-12-12T01:30:00"), shifts });
  assert.equal(late.id, "S1");
  assert.equal(late.workDay, "2026-12-11");
  // Ponto aberto sem escala: a entrada vira o turno
  const e = pickTurn({ now: sp("2026-12-13T20:00:00"), shifts, entries: [{ id: "E9", entryAt: sp("2026-12-13T19:00:00"), exitAt: null }] });
  assert.deepEqual([e.source, e.id, e.workDay], ["entry", "E9", "2026-12-13"]);
  // Sem escala nem ponto: sem turno
  assert.equal(pickTurn({ now: sp("2026-12-14T20:00:00"), shifts }), null);
  // Escala cancelada ou recusada não conta
  assert.equal(pickTurn({ now: sp("2026-12-11T19:00:00"), shifts: [{ ...shifts[0], status: "cancelled" }] }), null);
  assert.equal(pickTurn({ now: sp("2026-12-11T19:00:00"), shifts: [{ ...shifts[0], responseStatus: "declined" }] }), null);
});

test("turno: ponto aberto escolhe a escala mais próxima da entrada", () => {
  const shifts = [
    { id: "A", date: "2026-12-11", start: "11:00", end: "15:00" },
    { id: "B", date: "2026-12-11", start: "18:00", end: "23:00" },
  ];
  const t = pickTurn({ now: sp("2026-12-11T18:30:00"), shifts, entries: [{ id: "E", entryAt: sp("2026-12-11T17:50:00"), exitAt: null }] });
  assert.equal(t.id, "B");
});

test("dois turnos no mesmo dia: cada turno tem a sua instância, a diária é uma só", () => {
  const shifts = [
    { id: "A", date: "2026-12-11", start: "11:00", end: "15:00" },
    { id: "B", date: "2026-12-11", start: "18:00", end: "23:00" },
  ];
  const turnA = pickTurn({ now: sp("2026-12-11T12:00:00"), shifts });
  const turnB = pickTurn({ now: sp("2026-12-11T19:00:00"), shifts });
  assert.equal(turnA.id, "A");
  assert.equal(turnB.id, "B");
  const templates = [T("t1"), T("d1", { type: "daily", moment: "" })];
  const first = planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-11", turn: turnA, enabledTypes: FUTURE });
  const existing = new Set(first.map((p) => p.id));
  const second = planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-11", turn: turnB, existingIds: existing, enabledTypes: FUTURE });
  assert.deepEqual(first.map((p) => p.id).sort(), ["d_d1_emp_2026-12-11", "t_t1_emp_sA"].sort());
  assert.deepEqual(second.map((p) => p.id), ["t_t1_emp_sB"]); // diária não duplica
});

test("geração idempotente: recarregar/abrir de novo/outro aparelho não duplica", () => {
  const templates = [T("t1"), T("t2", { moment: "fim" }), T("d1", { type: "daily", moment: "" })];
  const turn = { source: "shift", id: "S1", workDay: "2026-12-11" };
  const a = planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-11", turn });
  const b = planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-11", turn });
  assert.deepEqual(a.map((x) => x.id), b.map((x) => x.id)); // mesmos ids nos dois aparelhos
  const again = planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-11", turn, existingIds: new Set(a.map((x) => x.id)) });
  assert.equal(again.length, 0);
  assert.equal(new Set(a.map((x) => x.id)).size, a.length);
  // Modelo repetido na lista também não duplica
  assert.equal(planInstances({ templates: [T("t1"), T("t1")], roles: [], employeeId: "emp", workDay: "2026-12-11", turn }).length, 1);
});

test("turno editado (mesma escala, outro horário) mantém o mesmo id", () => {
  const before = pickTurn({ now: sp("2026-12-11T19:00:00"), shifts: [{ id: "S1", date: "2026-12-11", start: "18:00", end: "02:00" }] });
  const after = pickTurn({ now: sp("2026-12-11T19:00:00"), shifts: [{ id: "S1", date: "2026-12-11", start: "19:00", end: "01:00" }] });
  assert.equal(shiftItemId("t1", "emp", before), shiftItemId("t1", "emp", after));
});

test("mudança de dia: diária nova no dia seguinte, a anterior fica no histórico", () => {
  const templates = [T("d1", { type: "daily", moment: "" })];
  const d1 = planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-11", enabledTypes: FUTURE });
  const d2 = planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-12", existingIds: new Set(d1.map((x) => x.id)), enabledTypes: FUTURE });
  assert.equal(d1[0].id, dailyItemId("d1", "emp", "2026-12-11"));
  assert.equal(d2[0].id, "d_d1_emp_2026-12-12");
  const items = [{ ...d1[0].data, id: d1[0].id }, { ...d2[0].data, id: d2[0].id }];
  assert.equal(currentItems(items, { workDay: "2026-12-12", turn: null }).length, 1);
});

test("MVP: só tarefas por turno; sem turno, nada é gerado; diária só quando ligada", () => {
  const templates = [T("t1"), T("d1", { type: "daily", moment: "" }), T("c1", { type: "continuous", moment: "" })];
  const turn = { source: "shift", id: "S1" };
  assert.deepEqual(planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-11", turn }).map((p) => p.data.type), ["shift"]);
  assert.deepEqual(planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-11", turn: null }), []);
  assert.deepEqual(planInstances({ templates, roles: [], employeeId: "emp", workDay: "2026-12-11", turn: null, enabledTypes: FUTURE }).map((p) => p.data.type), ["daily"]);
});

test("edição do modelo não muda o que já foi gerado (cópia na tarefa)", () => {
  const turn = { source: "shift", id: "S1" };
  const [old] = planInstances({ templates: [T("t1", { title: "Antigo", xpPoints: 10 })], roles: [], employeeId: "emp", workDay: "2026-12-11", turn });
  const [neu] = planInstances({ templates: [T("t1", { title: "Novo", xpPoints: 30 })], roles: [], employeeId: "emp", workDay: "2026-12-12", turn: { source: "shift", id: "S2" } });
  assert.deepEqual([old.data.title, old.data.xpPoints], ["Antigo", 10]);
  assert.deepEqual([neu.data.title, neu.data.xpPoints], ["Novo", 30]);
});

test("troca de função: novas tarefas seguem a função nova, as já geradas ficam", () => {
  const templates = [T("g", { roles: ["garcom"] }), T("b", { roles: ["bar"] })];
  const turn = { source: "shift", id: "S1" };
  const asWaiter = planInstances({ templates, roles: ["garcom"], employeeId: "emp", workDay: "2026-12-11", turn });
  assert.deepEqual(asWaiter.map((p) => p.data.templateId), ["g"]);
  const asBar = planInstances({ templates, roles: ["bar"], employeeId: "emp", workDay: "2026-12-11", turn, existingIds: new Set(asWaiter.map((p) => p.id)) });
  assert.deepEqual(asBar.map((p) => p.data.templateId), ["b"]);
  const both = planInstances({ templates, roles: ["garcom", "bar"], employeeId: "emp", workDay: "2026-12-11", turn });
  assert.equal(both.length, 2);
});

test("modelos inativos ou arquivados não geram", () => {
  const plan = planInstances({ templates: [T("a", { active: false }), T("b", { archived: true, active: true })], roles: [], employeeId: "e", workDay: "2026-12-11", turn: { source: "shift", id: "S" } });
  assert.equal(plan.length, 0);
});

test("instância copia o modelo como as regras exigem", () => {
  const [p] = planInstances({ templates: [T("t1", { roles: ["bar"], order: 20, xpPoints: 15, collectsMissing: true })], roles: ["bar"], employeeId: "emp", workDay: "2026-12-11", turn: { source: "entry", id: "E1" } });
  assert.equal(p.id, "t_t1_emp_eE1");
  assert.deepEqual(p.data, { templateId: "t1", employeeId: "emp", type: "shift", title: "Tarefa t1", description: "", moment: "inicio", roles: ["bar"], order: 20, xpPoints: 15, collectsMissing: true, required: true, workDay: "2026-12-11", turnSource: "entry", turnId: "E1", status: "pending" });
});

test("conclusão: pendente vira feita; feita não conclui de novo", () => {
  assert.equal(completionStatus({ status: "pending" }), "awaiting_review");
  assert.equal(completionStatus({ status: "awaiting_review" }), null);
  assert.equal(completionStatus({ status: "done" }), null);
  assert.equal(completionStatus({ status: "cancelled" }), null);
});

test("progresso real: canceladas fora, aguardando conta como feita mas separada", () => {
  const p = progressOf([{ status: "done" }, { status: "awaiting_review" }, { status: "pending" }, { status: "confirmed" }, { status: "cancelled" }]);
  assert.deepEqual(p, { total: 4, done: 3, pending: 1, awaiting: 1, confirmed: 1, percent: 75 });
  assert.deepEqual(progressOf([]), { total: 0, done: 0, pending: 0, awaiting: 0, confirmed: 0, percent: 0 });
  assert.equal(isDeclaredDone({ status: "pending" }), false);
});

test("turno completo e mensagens", () => {
  const turn = { id: "S1" };
  assert.equal(shiftComplete([{ type: "shift", turnId: "S1", status: "done" }, { type: "shift", turnId: "S1", status: "cancelled" }], turn), true);
  assert.equal(shiftComplete([{ type: "shift", turnId: "S1", status: "pending" }], turn), false);
  assert.equal(shiftComplete([], turn), false);
  assert.equal(headerMessage({ total: 4, percent: 0 }, true), "Vamos fazer um ótimo turno!");
  assert.match(headerMessage({ total: 4, percent: 100 }, true), /completo/);
});

test("agrupamento por momento e ordem definida pelo RH", () => {
  const ordered = groupItems([{ type: "shift", moment: "inicio", title: "z", order: 10 }, { type: "shift", moment: "inicio", title: "a", order: 30 }]);
  assert.deepEqual(ordered.inicio.map((i) => i.title), ["z", "a"]);
  const g = groupItems([
    { type: "shift", moment: "fim", title: "b" }, { type: "shift", moment: "inicio", title: "a" },
    { type: "daily", title: "d" }, { type: "continuous", title: "c2", dueDate: "2026-12-20" }, { type: "continuous", title: "c1", dueDate: "2026-12-12" },
  ]);
  assert.equal(g.inicio.length, 1);
  assert.equal(g.fim.length, 1);
  assert.equal(g.daily.length, 1);
  assert.deepEqual(g.continuous.map((c) => c.title), ["c1", "c2"]);
});

test("contínuas: continuam visíveis enquanto pendentes, em qualquer dia ou turno", () => {
  const items = [
    { type: "continuous", status: "pending", workDay: "2026-11-01" },
    { type: "continuous", status: "awaiting_review", workDay: "2026-11-01" },
    { type: "continuous", status: "done", doneDay: "2026-12-01" },
    { type: "continuous", status: "cancelled" },
  ];
  assert.equal(currentItems(items, { workDay: "2026-12-11", turn: null }).length, 2);
  assert.equal(isOverdue({ type: "continuous", status: "pending", dueDate: "2026-12-10" }, "2026-12-11"), true);
  assert.equal(isOverdue({ type: "continuous", status: "done", dueDate: "2026-12-10" }, "2026-12-11"), false);
});

test("painel: concluídos, pendentes e escalados que ainda não abriram", () => {
  const rows = adminDayRows({
    items: [
      { employeeId: "a", type: "shift", status: "done", title: "x" },
      { employeeId: "b", type: "shift", status: "pending", title: "Limpar" },
      { employeeId: "b", type: "continuous", status: "pending", title: "não conta aqui" },
    ],
    employees: [{ id: "a", fullName: "Ana" }, { id: "b", fullName: "Bia" }, { id: "c", fullName: "Caio" }],
    shiftsToday: [{ uid: "c", status: "scheduled" }],
  });
  assert.deepEqual(rows.map((r) => [r.name, r.state]), [["Bia", "pending"], ["Caio", "not_started"], ["Ana", "complete"]]);
  assert.deepEqual(rows[0].pendingTitles, ["Limpar"]);
});

test("histórico por dia e por função; pendentes continuam registradas", () => {
  const items = [
    { workDay: "2026-12-10", type: "shift", status: "pending", roles: ["bar"], title: "p" },
    { workDay: "2026-12-10", type: "daily", status: "done", roles: ["todos"] },
    { workDay: "2026-12-11", type: "shift", status: "done", roles: ["bar"] },
  ];
  const byDay = historyByDay(items);
  assert.deepEqual(byDay.map((d) => d.day), ["2026-12-11", "2026-12-10"]);
  assert.equal(byDay[1].pending.length, 1);
  const byRole = historyByRole(items);
  assert.deepEqual(byRole.map((r) => [r.role, r.progress.percent]), [["bar", 50], ["todos", 100]]);
  assert.deepEqual(lastDays("2026-12-01", 3), ["2026-12-01", "2026-11-30", "2026-11-29"]);
});

test("12 tarefas iniciais: 3 por função, válidas", () => {
  assert.equal(STARTER_TEMPLATES.length, 12);
  for (const role of ["garcom", "cozinha", "fritadeira", "bar"]) assert.equal(STARTER_TEMPLATES.filter((t) => t.roles.includes(role)).length, 3);
  assert.equal(STARTER_TEMPLATES.filter((t) => t.collectsMissing).length, 1);
  assert.equal(cleanMissingName("  2 kg   de  queijo "), "2 kg de queijo");
  for (const t of STARTER_TEMPLATES) {
    const c = cleanTemplate(t);
    assert.ok(c.title.length >= 3);
    if (c.type === "shift") assert.ok(["inicio", "durante", "fim"].includes(c.moment));
  }
});

test("checklist não toca em dados financeiros nem de ponto", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("./checklist.mjs", import.meta.url), "utf8");
  for (const word of ["daily_payments", "service_shares", "goal_bonus", "hourlyRate", "time_entries"]) {
    assert.equal(src.includes(word), false, word);
  }
});

test("aprovação: XP só conta na aprovação, uma vez; fila do RH por pessoa", () => {
  assert.equal(approvalGain({ status: "awaiting_review", xpPoints: 10 }), 10);
  assert.equal(approvalGain({ status: "awaiting_review", xpPoints: 10, xpAwarded: 10 }), 0); // reaberta: XP já contado
  assert.equal(approvalGain({ status: "pending", xpPoints: 10 }), 0);
  assert.equal(approvalGain({ status: "confirmed", xpPoints: 10, xpAwarded: 10 }), 0);
  const q = reviewQueue([
    { id: "a", employeeId: "e2", status: "awaiting_review", xpPoints: 10, workDay: "2026-12-12", order: 20 },
    { id: "b", employeeId: "e2", status: "awaiting_review", xpPoints: 5, workDay: "2026-12-11", order: 10 },
    { id: "c", employeeId: "e1", status: "awaiting_review", xpPoints: 10, workDay: "2026-12-12", xpAwarded: 10 },
    { id: "d", employeeId: "e1", status: "pending", xpPoints: 10, workDay: "2026-12-12" },
    { id: "e", employeeId: "e1", status: "confirmed", xpPoints: 10, workDay: "2026-12-12" },
  ], [{ id: "e1", fullName: "Ana" }, { id: "e2", fullName: "Bruno" }]);
  assert.deepEqual(q.map((x) => [x.name, x.items.map((i) => i.id), x.xp]), [["Ana", ["c"], 0], ["Bruno", ["b", "a"], 15]]);
  assert.deepEqual(reviewQueue([]), []);
});

test("aguardando aprovação conta como feita no progresso; recusada aparece mas não conta", () => {
  const turn = { source: "shift", id: "S1" };
  const items = [
    { type: "shift", turnSource: "shift", turnId: "S1", status: "awaiting_review" },
    { type: "shift", turnSource: "shift", turnId: "S1", status: "cancelled", correctionReason: "Não repôs" },
    { type: "shift", turnSource: "shift", turnId: "S1", status: "pending" },
  ];
  const vis = currentItems(items, { workDay: "2026-12-12", turn });
  assert.equal(vis.length, 3);
  assert.deepEqual([progressOf(vis).done, progressOf(vis).total], [1, 2]);
  assert.equal(shiftComplete(items.slice(0, 2), turn), true);
});

test("turno: escala sem horário vale a noite inteira (inclusive depois da meia-noite)", () => {
  const shifts = [{ id: "K", uid: "keyse", date: "2026-12-12", start: "", end: "" }];
  const t = pickTurn({ now: sp("2026-12-13T00:51:00"), shifts });
  assert.deepEqual([t?.source, t?.id, t?.workDay, t?.label], ["shift", "K", "2026-12-12", "Escala de hoje"]);
  assert.equal(pickTurn({ now: sp("2026-12-12T18:00:00"), shifts })?.id, "K");
  // ponto aberto + escala sem horário: usa a escala
  const e = pickTurn({ now: sp("2026-12-12T21:00:00"), shifts, entries: [{ id: "E", entryAt: sp("2026-12-12T19:00:00"), exitAt: null }] });
  assert.deepEqual([e.source, e.id], ["shift", "K"]);
  // recusada continua não contando
  assert.equal(pickTurn({ now: sp("2026-12-12T20:00:00"), shifts: [{ ...shifts[0], responseStatus: "declined" }] }), null);
});

test("histórico: modos separados e seletor de pessoas só com pessoas", () => {
  assert.deepEqual(HISTORY_MODES.map((m) => m.label), ["Por função", "Por pessoa"]);
  const opts = historyPeopleOptions([{ id: "b", fullName: "Júlia" }, { id: "a", fullName: "Ângela" }, { id: "c", fullName: "  " }, { fullName: "Sem id" }, null]);
  assert.deepEqual(opts.map((o) => o.value), ["a", "b", "c"]);
  assert.deepEqual(opts.map((o) => o.label), ["Ângela", "Júlia", "Sem nome"]);
  const roleIds = new Set(["role", "person"]);
  assert.ok(opts.every((o) => !roleIds.has(o.value)));
  assert.deepEqual(historyPeopleOptions(), []);
});
