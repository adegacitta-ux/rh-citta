import test from "node:test";
import assert from "node:assert/strict";
import { celebrationKey, shouldCelebrate, counterValueAt, normalizeRoles, rolesFromCandidate, cleanTip, tipsForRoles, pickTip, goalMessage, bonusStage, previousMonthKey, STARTER_TIPS, GAMIFICATION_ROLES, ALL_ROLES } from "./gamification.mjs";

const tips = [
  { id: "a", title: "Geral", active: true, targetRoles: ["todos"] },
  { id: "b", title: "Garçom 1", active: true, targetRoles: ["garcom"] },
  { id: "c", title: "Garçom 2", active: true, targetRoles: ["garcom"] },
  { id: "d", title: "Bar", active: true, targetRoles: ["bar"] },
  { id: "e", title: "Cozinha", active: true, targetRoles: ["cozinha"] },
  { id: "f", title: "Fritadeira", active: true, targetRoles: ["fritadeira"] },
  { id: "g", title: "Garçom desativada", active: false, targetRoles: ["garcom"] },
];
const titles = (list) => list.map((t) => t.title);

test("dicas por função: garçom, bar, cozinha e fritadeira só veem as suas + gerais", () => {
  assert.deepEqual(titles(tipsForRoles(tips, ["garcom"])), ["Geral", "Garçom 1", "Garçom 2"]);
  assert.deepEqual(titles(tipsForRoles(tips, ["bar"])), ["Geral", "Bar"]);
  assert.deepEqual(titles(tipsForRoles(tips, ["cozinha"])), ["Geral", "Cozinha"]);
  assert.deepEqual(titles(tipsForRoles(tips, ["fritadeira"])), ["Geral", "Fritadeira"]);
});
test("mais de uma função junta as dicas, sem repetir", () => {
  assert.deepEqual(titles(tipsForRoles(tips, ["cozinha", "fritadeira", "cozinha"])), ["Geral", "Cozinha", "Fritadeira"]);
});
test("dica desativada nunca aparece; sem função só as gerais; sem dicas → vazio", () => {
  assert.ok(!titles(tipsForRoles(tips, ["garcom"])).includes("Garçom desativada"));
  assert.deepEqual(titles(tipsForRoles(tips, [])), ["Geral"]);
  assert.deepEqual(tipsForRoles(tips.filter((t) => t.id !== "a"), []), []);
  assert.deepEqual(tipsForRoles([], ["bar"]), []);
  assert.equal(pickTip([], { dateKey: "2026-12-11" }), null);
});
test("dica do dia é determinística, muda no dia seguinte e 'Outra dica' percorre todas", () => {
  const list = tipsForRoles(tips, ["garcom"]);
  const a = pickTip(list, { dateKey: "2026-12-11", seed: "emp1" });
  assert.equal(pickTip(list, { dateKey: "2026-12-11", seed: "emp1" }), a);
  assert.notEqual(pickTip(list, { dateKey: "2026-12-12", seed: "emp1" }), a);
  const seen = new Set([0, 1, 2].map((offset) => pickTip(list, { dateKey: "2026-12-11", seed: "emp1", offset }).id));
  assert.equal(seen.size, 3);
});
test("faixas da mensagem da meta", () => {
  assert.equal(goalMessage(0).tone, "start");
  assert.equal(goalMessage(49.9).tone, "start");
  assert.equal(goalMessage(50).tone, "mid");
  assert.equal(goalMessage(79.9).tone, "mid");
  assert.equal(goalMessage(80).tone, "close");
  assert.equal(goalMessage(99.9).tone, "close");
  assert.equal(goalMessage(100).text, "CONQUISTA DESBLOQUEADA! Parabéns, equipe Città!");
  assert.equal(goalMessage(10).text, "Nossa jornada começou! Cada atitude conta.");
  assert.equal(goalMessage(130).tone, "done");
});
test("status do bônus segue o processo real", () => {
  assert.equal(bonusStage({ percent: 60 }).id, "andamento");
  assert.equal(bonusStage({ percent: 100 }).id, "alcancada");
  assert.equal(bonusStage({ percent: 100, monthClosed: true }).id, "conferencia");
  assert.equal(bonusStage({ percent: 100, monthClosed: true, paid: true }).id, "aprovado");
  assert.equal(bonusStage({ percent: 70, monthClosed: true }).id, "nao-atingida");
});
test("funções: normaliza e converte as áreas do cadastro", () => {
  assert.deepEqual(normalizeRoles(["bar", "xpto", "garcom", "bar"]), ["garcom", "bar"]);
  assert.deepEqual(rolesFromCandidate(["Salão / Garçom", "Bar / Bartender", "Caixa"]), ["garcom", "bar"]);
  assert.deepEqual(rolesFromCandidate("Cozinha"), ["cozinha"]);
});
test("cleanTip valida título e função; 'todos' substitui as demais", () => {
  assert.ok(cleanTip({ title: "x", targetRoles: [] }).errors.length === 2);
  const { tip, errors } = cleanTip({ title: " Ofereça sobremesa ", category: "vendas", targetRoles: ["garcom", ALL_ROLES] });
  assert.deepEqual(errors, []);
  assert.equal(tip.title, "Ofereça sobremesa");
  assert.deepEqual(tip.targetRoles, [ALL_ROLES]);
  assert.equal(cleanTip({ title: "abc", category: "??", targetRoles: ["bar"] }).tip.category, "atendimento");
});
test("dicas iniciais: válidas e pelo menos 4 para cada função", () => {
  for (const t of STARTER_TIPS) assert.deepEqual(cleanTip(t).errors, [], t.title);
  for (const r of GAMIFICATION_ROLES) assert.ok(tipsForRoles(STARTER_TIPS.map((t, i) => ({ ...t, id: String(i).padStart(2, "0"), active: true })), [r.id]).length >= 4, r.id);
});
test("mês anterior", () => {
  assert.equal(previousMonthKey("2026-01"), "2025-12");
  assert.equal(previousMonthKey("2026-12"), "2026-11");
});
test("comemoração só uma vez por conquista (pessoa + mês)", () => {
  assert.equal(shouldCelebrate(100, false), true);
  assert.equal(shouldCelebrate(120, true), false);
  assert.equal(shouldCelebrate(99.9, false), false);
  assert.notEqual(celebrationKey("emp1", "2026-12"), celebrationKey("emp1", "2027-01"));
  assert.notEqual(celebrationKey("emp1", "2026-12"), celebrationKey("emp2", "2026-12"));
});
test("contador animado começa em 0 e termina exatamente no percentual real", () => {
  assert.equal(counterValueAt(87.4, 0), 0);
  assert.equal(counterValueAt(87.4, 1), 87.4);
  assert.ok(counterValueAt(87.4, 0.5) > 0 && counterValueAt(87.4, 0.5) < 87.4);
  assert.equal(counterValueAt(87.4, 2), 87.4);
});
import { MILESTONES, milestoneState, newMilestones, milestonesKey, missionHeadline, coinsFor, giftScale } from "./gamification.mjs";
test("marcos 25/50/75/100: alcançados e próximo prêmio", () => {
  assert.deepEqual(MILESTONES.map((m) => m.at), [25, 50, 75, 100]);
  assert.deepEqual(milestoneState(0), { reached: [], next: MILESTONES[0] });
  assert.deepEqual(milestoneState(78).reached, [25, 50, 75]);
  assert.equal(milestoneState(78).next.at, 100);
  assert.equal(milestoneState(100).next, null);
  assert.deepEqual(milestoneState(49.9).reached, [25]);
});
test("surpresa do marco aparece só para marcos ainda não vistos", () => {
  assert.deepEqual(newMilestones(78, []), [25, 50, 75]);
  assert.deepEqual(newMilestones(78, [25, 50]), [75]);
  assert.deepEqual(newMilestones(78, [25, 50, 75]), []);
  assert.notEqual(milestonesKey("e1", "2026-12"), milestonesKey("e1", "2027-01"));
});
test("título da missão por faixa", () => {
  assert.equal(missionHeadline(10), "A jornada começou! 🚀");
  assert.equal(missionHeadline(30), "Primeiro passo dado! 👣");
  assert.equal(missionHeadline(60), "Equipe forte! 💪");
  assert.equal(missionHeadline(78), "Estamos quase lá! 🔥");
  assert.equal(missionHeadline(100), "Conquista desbloqueada! 🏆");
});
test("termômetro: moedas e tamanho do presente acompanham o % real", () => {
  assert.equal(coinsFor(0), 0); assert.equal(coinsFor(12.4), 0); assert.equal(coinsFor(12.5), 1);
  assert.equal(coinsFor(78), 6); assert.equal(coinsFor(150), 8);
  assert.equal(giftScale(0), 0.82); assert.equal(giftScale(100), 1.02); assert.equal(giftScale(250), 1.02);
});
import { nextMilestoneMessage } from "./gamification.mjs";
test("frase do próximo marco usa o que falta de verdade", () => {
  assert.equal(nextMilestoneMessage(78), "O presente está esperando! Falta 22% para desbloquear nossa conquista.");
  assert.equal(nextMilestoneMessage(42.5), "Faltam 7,5% para o marco de 50%: Equipe forte.");
  assert.equal(nextMilestoneMessage(0), "Faltam 25% para o marco de 25%: Primeiro passo.");
  assert.equal(nextMilestoneMessage(104), "CONQUISTA DESBLOQUEADA! Parabéns, equipe Città!");
});
import { cleanTeamMessage, teamMessageId, dailyGoalContributions, buildConquestCalendar, buildAlbum, newMedals } from "./gamification.mjs";
test("recado dos chefes: limpa, limita e exige texto", () => {
  assert.deepEqual(cleanTeamMessage({ text: "  Vamos   juntos! ", signature: " Ronan " }).message, { text: "Vamos juntos!", signature: "Ronan" });
  assert.equal(cleanTeamMessage({ text: "x".repeat(300) }).message.text.length, 160);
  assert.equal(cleanTeamMessage({ text: "a" }).errors.length, 1);
});
test("recado dos chefes: salvar de novo faz voltar para quem fechou", () => {
  const at = (ms) => ({ text: "Oi", updatedAt: { toMillis: () => ms } });
  assert.equal(teamMessageId(at(1)), teamMessageId(at(1)));
  assert.notEqual(teamMessageId(at(1)), teamMessageId(at(2)));
  assert.equal(teamMessageId({ text: "Oi" }), "Oi");
});
test("contribuição diária em % da meta, sem R$", () => {
  const d = dailyGoalContributions([{ date: "2026-12-05", fee: 500 }, { date: "2026-12-06", fee: 250 }, { date: "2026-12-06", fee: 250 }, { date: "x", fee: 9 }], 100000);
  assert.deepEqual(d, { "2026-12-05": 5, "2026-12-06": 5 });
  assert.deepEqual(dailyGoalContributions([{ date: "2026-12-05", fee: 500 }], 0), {});
});
test("calendário: semanas, noites abertas, top 3, hoje e futuro", () => {
  const cal = buildConquestCalendar("2026-12", { "2026-12-04": 2, "2026-12-05": 6, "2026-12-06": 4, "2026-12-10": 1, "2026-11-30": 9 }, "2026-12-11");
  const cells = cal.weeks.flat();
  assert.equal(cal.weeks[0].filter((c) => c === null).length, 2); // 1/12/2026 é terça
  assert.equal(cells.filter(Boolean).length, 31);
  assert.equal(cal.openDays, 4);
  assert.deepEqual(cells.filter((c) => c?.top).map((c) => c.day), [4, 5, 6]);
  assert.equal(cells.find((c) => c?.today).day, 11);
  assert.equal(cells.find((c) => c?.day === 12).future, true);
  assert.equal(cal.lastDay, false);
  assert.equal(buildConquestCalendar("2026-12", {}, "2026-12-31").lastDay, true);
  assert.equal(buildConquestCalendar("2026-11", {}, "2026-12-01").closed, true);
});
test("álbum: critérios de cada medalha", () => {
  const h = [{ month: "2026-08", percent: 82 }, { month: "2026-09", percent: 95 }, { month: "2026-10", percent: 101 }, { month: "2026-11", percent: 112 }, { month: "2026-12", percent: 60 }];
  const a = Object.fromEntries(buildAlbum(h, { currentMonth: "2026-12" }).map((m) => [m.id, m.months]));
  assert.deepEqual(a.meta, ["2026-10", "2026-11"]);
  assert.deepEqual(a.superou, ["2026-11"]);
  assert.deepEqual(a.destaque, ["2026-11"]);
  assert.deepEqual(a.consistente, ["2026-10", "2026-11"]);
  const none = buildAlbum([{ month: "2026-12", percent: 90 }], { currentMonth: "2026-12" });
  assert.ok(none.every((m) => !m.unlocked));
  const gap = buildAlbum([{ month: "2026-07", percent: 90 }, { month: "2026-09", percent: 90 }, { month: "2026-10", percent: 90 }]);
  assert.deepEqual(gap.find((m) => m.id === "consistente").months, []); // meses precisam ser seguidos
});
test("medalha nova só pisca uma vez", () => {
  const album = buildAlbum([{ month: "2026-10", percent: 101 }]);
  assert.deepEqual(newMedals(album, []), ["meta:2026-10", "destaque:2026-10"]);
  assert.deepEqual(newMedals(album, ["meta:2026-10", "destaque:2026-10"]), []);
});
import { buildParticipation } from "./gamification.mjs";
test("minha participação: turnos, horas e presença do mês", () => {
  const entries = [
    { date: "2026-12-02", entryMinutes: 18 * 60 + 55, minutes: 360 },
    { date: "2026-12-04", entryMinutes: 19 * 60 + 5, minutes: 300 },
    { date: "2026-12-05", entryMinutes: 19 * 60 + 30, minutes: null }, // saída em aberto não soma horas
    { date: "2026-11-28", entryMinutes: 19 * 60, minutes: 400 },
  ];
  const shifts = [
    { date: "2026-12-02", start: "19:00", status: "scheduled", responseStatus: "confirmed" },
    { date: "2026-12-04", start: "19:00", status: "scheduled", responseStatus: "confirmed" },
    { date: "2026-12-05", start: "19:00", status: "scheduled", responseStatus: "confirmed" },
    { date: "2026-12-06", start: "19:00", status: "cancelled", responseStatus: "confirmed" },
    { date: "2026-12-20", start: "19:00", status: "scheduled", responseStatus: "confirmed" },
  ];
  const p = buildParticipation({ entries, shifts, month: "2026-12", today: "2026-12-10" });
  assert.equal(p.shiftsWorked, 3);
  assert.equal(p.minutes, 660);
  assert.equal(p.scheduled, 3);
  assert.equal(p.attended, 3);
  assert.equal(p.confirmed, 4);
  const b = Object.fromEntries(p.badges.map((x) => [x.id, x.earned]));
  assert.equal(b.presenca, false); // só 3 escalas até hoje (mínimo 4)
  assert.equal(b.pontual, false);  // dia 5 chegou 30 min depois
  assert.equal(b.disponivel, true);
});
test("selos: presença consistente e pontualidade com critérios fixos", () => {
  const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
  const p = buildParticipation({ entries: days.map((d) => ({ date: d, entryMinutes: 19 * 60 + 8, minutes: 300 })), shifts: days.map((d) => ({ date: d, start: "19:00", status: "scheduled" })), month: "2026-12", today: "2026-12-10" });
  const b = Object.fromEntries(p.badges.map((x) => [x.id, x.earned]));
  assert.equal(b.presenca, true); assert.equal(b.pontual, true); assert.equal(b.disponivel, false);
  const faltou = buildParticipation({ entries: days.slice(1).map((d) => ({ date: d, entryMinutes: 1140, minutes: 300 })), shifts: days.map((d) => ({ date: d, start: "19:00", status: "scheduled" })), month: "2026-12", today: "2026-12-10" });
  assert.equal(faltou.badges[0].earned, false);
  const meiaNoite = buildParticipation({ entries: days.slice(0, 3).map((d) => ({ date: d, entryMinutes: 5, minutes: 200 })), shifts: days.slice(0, 3).map((d) => ({ date: d, start: "23:55", status: "scheduled" })), month: "2026-12", today: "2026-12-10" });
  assert.equal(meiaNoite.badges[1].earned, true);
  assert.equal(buildParticipation({ month: "2026-12" }).shiftsWorked, 0);
});
