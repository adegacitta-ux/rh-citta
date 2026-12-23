import test from "node:test";
import assert from "node:assert/strict";
import { staffRoleKey, dayReservationSummary, staffNeeded, dayTeamSummary, dayUnavailable, teamStatus, buildOperationDay, buildOperationMonth, staffingPickerRows } from "./operacao-mes.mjs";

test("função da escala vira papel do dimensionamento (texto livre)", () => {
  assert.equal(staffRoleKey("Garçom"), "waiters");
  assert.equal(staffRoleKey("garcon"), "waiters");
  assert.equal(staffRoleKey("Salão"), "waiters");
  assert.equal(staffRoleKey("Bar"), "bar");
  assert.equal(staffRoleKey("Cozinha"), "kitchen");
  assert.equal(staffRoleKey("cozinha (fritadeira)"), "fryer");
  assert.equal(staffRoleKey("Fritura"), "fryer");
  assert.equal(staffRoleKey("Caixa"), "other");
  assert.equal(staffRoleKey(""), "other");
});

test("reservas do dia: ignora canceladas e linhas só do RH, soma estimativa sem reserva", () => {
  const summary = dayReservationSummary([
    { people: 6, status: "confirmed" },
    { people: 4, status: "pending", source: "site" },
    { people: null, status: "pending", source: "rh_manual" },
    { people: 10, status: "cancelled" },
    { people: 8, status: "confirmed", onlyRhLines: true },
    { people: 5, status: "released" },
    { people: 6, actualPeople: 3, status: "arrived" }
  ], { walkIns: 20 });
  assert.deepEqual(summary, { reservations: 5, booked: 13, walkIns: 20, people: 33, missing: 1, pending: 1 });
});

test("necessidade de equipe usa as mesmas referências da visão diária", () => {
  assert.deepEqual(staffNeeded(0).byRole.map(r => r.needed), [0, 0, 0, 0]);
  const need = staffNeeded(95);
  assert.deepEqual(need.byRole.map(r => r.needed), [5, 4, 4, 4]);
  assert.equal(need.total, 17);
});

test("equipe do dia: Não posso não conta como escalado; sem resposta conta e é sinalizado", () => {
  const team = dayTeamSummary([
    { uid: "a", role: "Garçom", responseStatus: "confirmed" },
    { uid: "b", role: "Bar", responseStatus: "pending" },
    { uid: "c", role: "Garçom", responseStatus: "declined" },
    { uid: "d", role: "Caixa" },
    { uid: "e", role: "Cozinha", status: "cancelled" }
  ], { a: "Ana", b: "Bruno", c: "Carla" });
  assert.equal(team.scheduled, 3);
  assert.equal(team.confirmed, 1);
  assert.equal(team.pending, 2);
  assert.equal(team.declined, 1);
  assert.equal(team.others, 1);
  assert.deepEqual(team.byRole.map(r => r.count), [1, 1, 0, 0]);
  assert.deepEqual(team.people.map(p => p.name), ["Ana", "Bruno", "Carla", "Freelancer"]);
});

test("indisponíveis: nomes em ordem e canceladas fora", () => {
  assert.deepEqual(dayUnavailable([
    { uid: "z", reason: "Viagem" }, { uid: "a", reason: "" }, { uid: "x", status: "cancelled" }
  ], { z: "Zeca", a: "Ana" }).map(i => i.name), ["Ana", "Zeca"]);
});

test("situação da equipe para a cor do selo", () => {
  assert.equal(teamStatus(0, { scheduled: 0 }), "none");
  assert.equal(teamStatus(0, { scheduled: 2 }), "extra");
  assert.equal(teamStatus(4, { scheduled: 2 }), "short");
  assert.equal(teamStatus(4, { scheduled: 4 }), "ok");
});

test("dia junta só os registros da própria data", () => {
  const day = buildOperationDay({
    date: "2026-12-19",
    reservations: [{ date: "2026-12-19", people: 40, status: "confirmed" }, { date: "2026-12-20", people: 99, status: "confirmed" }],
    settings: { walkIns: 0 },
    shifts: [{ date: "2026-12-19", uid: "a", role: "Bar", responseStatus: "confirmed" }, { date: "2026-12-18", uid: "b", role: "Bar" }],
    unavailable: [{ date: "2026-12-19", uid: "c" }, { date: "2026-12-20", uid: "d" }],
    names: { a: "Ana", c: "Carla" }
  });
  assert.equal(day.booking.people, 40);
  assert.equal(day.team.scheduled, 1);
  assert.deepEqual(day.off.map(o => o.name), ["Carla"]);
  assert.equal(day.status, "short");
});

test("mês: dias, deslocamento da semana e alertas só a partir de hoje", () => {
  const month = buildOperationMonth({
    month: "2026-12",
    reservations: [
      { date: "2026-12-05", people: 30, status: "confirmed" },
      { date: "2026-12-26", people: 30, status: "confirmed" }
    ],
    settings: [{ date: "2026-12-26", walkIns: 10 }],
    shifts: [{ date: "2026-12-05", uid: "a", role: "Bar" }, { date: "2026-12-27", uid: "b", role: "Bar" }],
    unavailable: [],
    names: {},
    fromDate: "2026-12-20"
  });
  assert.equal(month.days.length, 31);
  assert.equal(month.offset, 1); // 1º/12/2026 é terça
  assert.equal(month.totals.reservations, 2);
  assert.equal(month.totals.people, 70);
  assert.equal(month.totals.shortDays, 1); // só o dia 26 conta; o dia 5 já passou
  assert.equal(month.totals.pendingResponses, 1);
  assert.equal(month.days[26].status, "extra");
});

test("setor pela ficha quando a escala não tem função escrita", () => {
  const roles = { a: ["garcom"], b: ["bar"], c: ["garcom", "cozinha"], d: [], e: ["garcom"], f: ["fritadeira"] };
  const shifts = ["a", "b", "c", "d", "e", "f"].map(uid => ({ uid, role: "", responseStatus: uid === "f" ? "declined" : "confirmed" }));
  shifts[4].role = "Cozinha"; // o que está escrito na escala vale mais que a ficha
  const team = dayTeamSummary(shifts, {}, roles, staffNeeded(57)); // precisa 3 garçons, 2 bar, 2 cozinha, 3 fritadeira
  assert.deepEqual(team.byRole.map(r => r.count), [2, 1, 1, 0]);
  assert.equal(team.others, 1); // sem função na escala nem na ficha
  assert.equal(team.scheduled, 5); // ninguém conta duas vezes
  const c = team.people.find(p => p.uid === "c");
  assert.equal(c.role, "Garçons");
  assert.equal(c.fromProfile, true);
  assert.equal(team.people.find(p => p.uid === "e").fromProfile, false);
  assert.equal(team.people.find(p => p.uid === "f").roleKey, "fryer");
});

test("quem tem várias funções vai para o setor com mais falta, sem depender da ordem", () => {
  const roles = { a: ["garcom", "cozinha"], b: ["garcom"] };
  const shifts = [{ uid: "a" }, { uid: "b" }];
  const need = staffNeeded(20); // 1 de cada
  assert.deepEqual(dayTeamSummary(shifts, {}, roles, need).byRole.map(r => r.count), [1, 0, 1, 0]);
  assert.deepEqual(dayTeamSummary(shifts.slice().reverse(), {}, roles, need).byRole.map(r => r.count), [1, 0, 1, 0]);
});

test("função escrita que não é um dos quatro setores continua em outras funções", () => {
  const team = dayTeamSummary([{ uid: "a", role: "Caixa" }], {}, { a: ["garcom"] }, staffNeeded(20));
  assert.equal(team.others, 1);
});

test("quadro do setor: escalados primeiro e travados, com setor, resposta e quem avisou que não pode", () => {
  const employees = [
    { id: "a", fullName: "Ana", status: "active", roles: ["garcom"] },
    { id: "b", fullName: "Bruno", status: "active", roles: ["bar"] },
    { id: "c", fullName: "Carla", status: "active", roles: ["garcom"] },
    { id: "d", fullName: "Diego", status: "active" },
    { id: "e", fullName: "Elisa", status: "active" },
    { id: "f", fullName: "Fábio", status: "inactive", roles: ["garcom"] },
    { id: "g", fullName: "Gabi", status: "inactive" }
  ];
  const names = Object.fromEntries(employees.map(item => [item.id, item.fullName]));
  const roles = Object.fromEntries(employees.map(item => [item.id, item.roles]));
  const team = dayTeamSummary([
    { uid: "c", responseStatus: "confirmed" }, { uid: "b" }, { uid: "a", responseStatus: "declined" }, { uid: "e" }, { uid: "f" }
  ], names, roles, staffNeeded(44));
  const rows = staffingPickerRows({ employees, team, off: [{ uid: "d" }, { uid: "c" }], roleKey: "waiters" });
  assert.deepEqual(rows.map(row => row.name), ["Ana", "Carla", "Fábio", "Bruno", "Diego", "Elisa"]); // Gabi: inativa e fora da escala
  assert.deepEqual(rows.filter(row => row.checked).map(row => row.name), ["Carla", "Fábio"]); // Ana respondeu Não posso
  assert.equal(rows.filter(row => row.checked).length, team.byRole[0].count);
  assert.deepEqual(rows.filter(row => !row.scheduled).map(row => row.name), ["Diego"]);
  assert.equal(rows.find(row => row.uid === "b").sector, "Bar");
  assert.equal(rows.find(row => row.uid === "e").sector, "sem função");
  assert.equal(rows.find(row => row.uid === "d").unavailable, true);
  assert.equal(rows.find(row => row.uid === "c").unavailable, false);
});

test("scaleNeedNote: resumo da noite para a Escala", async () => {
  const { scaleNeedNote, staffNeeded } = await import("./operacao-mes.mjs");
  assert.equal(scaleNeedNote(staffNeeded(0), 2), "");
  const need = staffNeeded(60);
  const note = scaleNeedNote(need, 1);
  assert.match(note, new RegExp("^A noite pede " + need.total + " pessoas"));
  assert.match(note, new RegExp("faltam " + (need.total - 1) + "\\.$"));
  assert.match(scaleNeedNote(need, need.total), /completa\.$/);
  assert.doesNotMatch(scaleNeedNote(need, null), /escala/);
});

test("teamGapDays: só dias em que quem estava escalado recusou e ficou faltando gente", async () => {
  const { teamGapDays } = await import("./operacao-mes.mjs");
  const names = { a: "Ana Souza", b: "Bruno Lima", c: "Carla Dias" };
  const no = (date, uid, extra = {}) => ({ date, uid, responseStatus: "declined", ...extra });
  const yes = (date, uid) => ({ date, uid, responseStatus: "confirmed" });
  const run = (shifts, reservations = [], settings = []) =>
    teamGapDays({ shifts, reservations, settings, names, roles: {}, from: "2026-12-22", to: "2027-01-05" });

  // Única pessoa recusou, vira o ano, em ordem.
  const empty = run([no("2027-01-01", "a"), no("2026-12-24", "a")]);
  assert.deepEqual(empty.map(day => day.title), ["Quinta, 24/12: ninguém na escala", "Sexta, 01/01: ninguém na escala"]);
  assert.equal(empty[0].detail, "Ana não vai");
  assert.equal(empty[0].note, "");

  // Sem escala nenhuma (mesmo com reserva), recusa cancelada, passado e além do prazo: sem aviso.
  assert.deepEqual(run([], [{ date: "2026-12-25", people: 10 }]), []);
  assert.deepEqual(run([no("2026-12-24", "a", { status: "cancelled" }), no("2026-12-21", "a"), no("2027-01-06", "a")]), []);

  // Alguém ficou na escala: sem reservas não avisa; com reservas, só se faltar gente.
  const partial = [no("2026-12-26", "a"), no("2026-12-26", "b"), yes("2026-12-26", "c")];
  assert.deepEqual(run(partial), []);
  const [short] = run(partial, [{ date: "2026-12-26", people: 10, status: "confirmed" }]);
  assert.equal(short.empty, false);
  assert.equal(short.title, "Sábado, 26/12: 1 de 4 na escala");
  assert.equal(short.detail, "Ana e Bruno não vão • 10 pessoas reservadas");
  assert.match(short.note, /faltam 3\.$/);
  assert.deepEqual(run([no("2026-12-26", "a"), ...["b", "c", "d", "e"].map(uid => yes("2026-12-26", uid))], [{ date: "2026-12-26", people: 10 }]), []);
  assert.deepEqual(run(partial, [{ date: "2026-12-26", people: 10, status: "cancelled" }]), []);
});

test("dia sem expediente: não conta como falta de equipe no mês nem no aviso de Hoje", async () => {
  const { buildOperationMonth, teamGapDays } = await import("./operacao-mes.mjs");
  const base = {
    shifts: [{ date: "2026-12-24", uid: "a", responseStatus: "declined" }, { date: "2026-12-26", uid: "a", responseStatus: "declined" }],
    reservations: [{ date: "2026-12-24", people: 10 }, { date: "2026-12-26", people: 10 }], settings: [], names: { a: "Ana" }, roles: {}
  };
  const month = closedDates => buildOperationMonth({ ...base, month: "2026-12", unavailable: [], closedDates });
  assert.equal(month(undefined).totals.shortDays, 2);
  const closed = month({ "2026-12-24": "" });
  assert.equal(closed.totals.shortDays, 1);
  assert.equal(closed.days[23].closed, true);
  assert.equal(closed.days[23].status, "closed");
  assert.equal(closed.days[23].booking.people, 10); // a reserva que já existia continua aparecendo
  assert.equal(closed.days[25].closed, false);
  assert.deepEqual(teamGapDays({ ...base, closedDates: { "2026-12-24": "" }, from: "2026-12-22", to: "2027-01-05" }).map(d => d.date), ["2026-12-26"]);
});

test("resumo do dia: cada cliente digitado na agenda conta como uma reserva", () => {
  const summary = dayReservationSummary([
    { source: "site", status: "confirmed", people: 4 },
    { status: "pending", people: 30, description: "Bombom - 10 pessoas\nPaula - 20 pessoas" },
    { status: "pending", people: 5, description: "" }
  ]);
  assert.deepEqual([summary.reservations, summary.booked], [4, 39]);
});
