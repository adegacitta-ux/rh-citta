import test from "node:test";
import assert from "node:assert/strict";
import { parseReservationGuests } from "./reservas-parse.mjs";

test("separa a lista corrida do Ronan em uma linha por reserva", () => {
  const text = "CAROL KALID - 16 PESSOAS (PARTE SUPERIOR) Carlos e Catarina - 16 pessoas (área descoberta) Jarede - 15 pessoas Sueli - 2 pessoas Jéssica - 4 pessoas Leandro - 4 pessoas";
  assert.deepEqual(parseReservationGuests(text), [
    { name: "CAROL KALID", people: 16, note: "PARTE SUPERIOR" },
    { name: "Carlos e Catarina", people: 16, note: "área descoberta" },
    { name: "Jarede", people: 15, note: "" },
    { name: "Sueli", people: 2, note: "" },
    { name: "Jéssica", people: 4, note: "" },
    { name: "Leandro", people: 4, note: "" }
  ]);
});

test("aceita quebras de linha e variações (pax, 1 pessoa, sem traço)", () => {
  const text = "Ana: 3 pax\nBruno 1 pessoa (aniversário)\n- Carla – 10 pessoas";
  assert.deepEqual(parseReservationGuests(text), [
    { name: "Ana", people: 3, note: "" },
    { name: "Bruno", people: 1, note: "aniversário" },
    { name: "Carla", people: 10, note: "" }
  ]);
});

test("texto sem quantidade não vira lista", () => {
  assert.deepEqual(parseReservationGuests("mesa externa"), []);
  assert.deepEqual(parseReservationGuests(""), []);
});

test("sobra de texto depois da última quantidade aparece sem número", () => {
  assert.deepEqual(parseReservationGuests("Ana - 2 pessoas Marcos chega 21h"), [
    { name: "Ana", people: 2, note: "" },
    { name: "Marcos chega 21h", people: null, note: "" }
  ]);
});

test("descrição com HTML do Google Agenda", () => {
  assert.deepEqual(parseReservationGuests("<b>Ana</b> - 2 pessoas<br>Bia&nbsp;- 5 pessoas"), [
    { name: "Ana", people: 2, note: "" },
    { name: "Bia", people: 5, note: "" }
  ]);
});


import { reservationStaffItems } from "./reservas-parse.mjs";

test("projeta cada grupo do evento com sua própria mesa para o app do colaborador", () => {
  const reservation = {
    id: "evento-1", name: "RESERVAS", people: 54, tableNumber: "3",
    description: "Paulo - 12 pessoas\nThaina - 20 pessoas\nAndreia - 12 pessoas\nGabrielle - 10 pessoas",
    guestTables: [{ tableNumber: "3" }, { tableNumber: "4" }, { tableNumber: "5" }, { tableNumber: "6" }]
  };
  assert.deepEqual(reservationStaffItems(reservation).map(item => [item.name, item.people, item.tableNumber]), [
    ["Paulo", 12, "3"], ["Thaina", 20, "4"], ["Andreia", 12, "5"], ["Gabrielle", 10, "6"]
  ]);
});

test("não replica a mesa geral para vários grupos sem mesa individual", () => {
  const items = reservationStaffItems({ id: "evento-2", name: "RESERVAS", people: 30, tableNumber: "3", description: "Paulo - 12 pessoas\nThaina - 18 pessoas" });
  assert.deepEqual(items.map(item => item.tableNumber), ["", ""]);
});

test("reserva simples mantém sua mesa individual", () => {
  const items = reservationStaffItems({ id: "r1", name: "Maria", people: 4, tableNumber: "8", description: "Aniversário" });
  assert.equal(items.length, 1);
  assert.equal(items[0].tableNumber, "8");
});

// ---- Evento diário RESERVAS com linhas escritas pelo RH (site/manuais) ----
import { readFileSync } from "node:fs";
import { manualDescription, manualPeople, onlyRhLines, mergeManualDescription, rhSyncedLines } from "./reservas-parse.mjs";

const rhLines = { siteA: "Maria - 10 pessoas (19:00 · WhatsApp 19999990000)", manB: "João - 6 pessoas" };
const dailyEvent = (description, lines = rhLines) => ({
  id: "evtRES", summary: "RESERVAS", description,
  extendedProperties: { private: { rhCittaReservationLines: JSON.stringify(lines) } }
});
const mixed = "Paulo - 12 pessoas (área externa)\nThaina - 8 pessoas\n" + rhLines.siteA + "\n" + rhLines.manB;

test("manualDescription tira só as linhas escritas pelo RH", () => {
  assert.equal(manualDescription(dailyEvent(mixed)), "Paulo - 12 pessoas (área externa)\nThaina - 8 pessoas");
  assert.deepEqual(rhSyncedLines(dailyEvent(mixed)), Object.values(rhLines));
});

test("manualPeople conta só o que a equipe digitou (sem dobrar site e manuais)", () => {
  assert.equal(manualPeople(dailyEvent(mixed)), 20);
  assert.equal(manualPeople(dailyEvent("Paulo - 12 pessoas\nTotal RH: 15 pessoas\n" + rhLines.manB)), 15);
  // Evento sem linhas do RH continua igual ao comportamento antigo (título vale se a descrição não tem número).
  assert.equal(manualPeople({ summary: "Reserva Ana - 4 pessoas", description: "aniversário" }), 4);
  assert.equal(manualPeople({ summary: "RESERVAS", description: "Ana - 4 pessoas\nBia - 2 pessoas" }), 6);
});

test("evento só com linhas do RH não vira reserva da equipe", () => {
  const event = dailyEvent(rhLines.siteA + "\n" + rhLines.manB);
  assert.equal(onlyRhLines(event), true);
  assert.equal(manualPeople(event), null);
  assert.equal(onlyRhLines(dailyEvent(mixed)), false);
  assert.equal(onlyRhLines({ summary: "RESERVAS", description: "" }), false);
});

test("descrição em HTML (editada no Google) também separa as linhas do RH", () => {
  const html = "<b>Paulo - 12 pessoas</b><br>" + rhLines.manB + "<br>";
  assert.equal(manualDescription(dailyEvent(html)), "Paulo - 12 pessoas");
  assert.equal(manualPeople(dailyEvent(html)), 12);
});

test("mergeManualDescription preserva as linhas do RH ao editar a parte digitada", () => {
  const merged = mergeManualDescription("Paulo - 14 pessoas\nThaina - 8 pessoas", dailyEvent(mixed));
  assert.equal(merged, "Paulo - 14 pessoas\nThaina - 8 pessoas\n" + rhLines.siteA + "\n" + rhLines.manB);
  // Linha do RH que já saiu do evento (reserva cancelada) não volta.
  const without = dailyEvent("Paulo - 12 pessoas\n" + rhLines.manB);
  assert.equal(mergeManualDescription("Paulo - 13 pessoas", without), "Paulo - 13 pessoas\n" + rhLines.manB);
});

test("lista da equipe a partir do evento importado não repete reservas do RH nem mostra pedido pendente", () => {
  const imported = { id: "evtRES", name: "RESERVAS", description: manualDescription(dailyEvent(mixed)) };
  const manual = { id: "manB", source: "rh_manual", name: "João", people: 6 };
  const names = [imported, manual].flatMap(reservationStaffItems).map(item => item.name + " " + item.people);
  assert.deepEqual(names, ["Paulo 12", "Thaina 8", "João 6"]);
});

test("linha Total RH não aparece como grupo para a equipe", () => {
  const items = reservationStaffItems({ id: "e", name: "RESERVAS", description: "Paulo - 12 pessoas\n\nTotal RH: 15 pessoas" });
  assert.deepEqual(items.map(item => item.name), ["Paulo"]);
});

test("functions/reservas-parse.mjs é cópia idêntica (o deploy só envia a pasta functions)", () => {
  const root = readFileSync(new URL("./reservas-parse.mjs", import.meta.url), "utf8");
  const copy = readFileSync(new URL("./functions/reservas-parse.mjs", import.meta.url), "utf8");
  assert.equal(copy, root, "Copie reservas-parse.mjs para functions/ depois de alterar");
});

import { removeManualGuestLine } from "./reservas-parse.mjs";

test("removeManualGuestLine tira só a linha daquele grupo digitado", () => {
  const text = "Giulia e Angela não vem\n\nMag - 18 pessoas\nRonaldo - 20 pessoas 18h\nLuiz - 2 pessoas";
  assert.equal(removeManualGuestLine(text, { name: "Ronaldo", people: 20 }), "Giulia e Angela não vem\n\nMag - 18 pessoas\nLuiz - 2 pessoas");
  assert.equal(removeManualGuestLine("JOÃO - 10 pessoas", { name: "JOÃO", people: 10 }), "");
});

test("removeManualGuestLine recusa linha com vários grupos ou grupo que sumiu", () => {
  assert.throws(() => removeManualGuestLine("CAROL - 16 PESSOAS (SUPERIOR) Sueli - 2 pessoas", { name: "Sueli", people: 2 }), /outros grupos/);
  assert.throws(() => removeManualGuestLine("Mag - 18 pessoas", { name: "Mag", people: 20 }), /Importar/);
});

test("remover a linha digitada mantém as linhas escritas pelo RH no evento", () => {
  const lines = { manB: "João - 6 pessoas" };
  const event = { description: "Paulo - 12 pessoas\nJoão - 6 pessoas", extendedProperties: { private: { rhCittaReservationLines: JSON.stringify(lines) } } };
  const manual = removeManualGuestLine(manualDescription(event), { name: "Paulo", people: 12 });
  assert.equal(mergeManualDescription(manual, event), "João - 6 pessoas");
});

test("removeManualGuestLine remove a linha escolhida quando há nomes repetidos", () => {
  const text = "Ana - 4 pessoas (varanda)\nAna - 4 pessoas (salão)\nAna - 4 pessoas (salão)\nBia - 2 pessoas";
  assert.equal(removeManualGuestLine(text, { name: "Ana", people: 4, note: "salão" }), "Ana - 4 pessoas (varanda)\nAna - 4 pessoas (salão)\nBia - 2 pessoas");
  assert.equal(removeManualGuestLine(text, { name: "Ana", people: 4, note: "varanda" }), "Ana - 4 pessoas (salão)\nAna - 4 pessoas (salão)\nBia - 2 pessoas");
  assert.throws(() => removeManualGuestLine(text, { name: "Ana", people: 4, note: "salão" }, 2), /Importar/);
});

// ---- Linha do RH mudada à mão no Google (23/12/2026: três reservas do site apareceram em dobro) ----
import { sameReservationLine, withoutPhone } from "./reservas-parse.mjs";

const editedLines = {
  s1: "Érico Silva - 2 pessoas (WhatsApp 19900000001)",
  s2: "Tânia - 10 pessoas (WhatsApp 19900000002 · Confra)",
  s3: "Regina de Souza - 3 pessoas (WhatsApp 19900000003)"
};
const editedText = "Marcos - 10 pessoas\nBruna - 4 pessoas\nÉrico Silva - 2 pessoas  · WhatsApp 19900000001\nTânia - 10 pessoas · WhatsApp 19900000002\nRegina de Souza - 3 pessoas WhatsApp 19900000003";

test("linha do RH mudada à mão no Google não conta em dobro", () => {
  const event = dailyEvent(editedText, editedLines);
  assert.equal(manualDescription(event), "Marcos - 10 pessoas\nBruna - 4 pessoas");
  assert.equal(manualPeople(event), 14);
  const site = [["Érico Silva", 2], ["Tânia", 10], ["Regina de Souza", 3]].map(([name, people], i) => ({ id: "s" + (i + 1), source: "site", name, people }));
  const items = [{ id: "evt", name: "RESERVAS", description: manualDescription(event) }, ...site].flatMap(reservationStaffItems);
  assert.deepEqual(items.map(item => item.name), ["Marcos", "Bruna", "Érico Silva", "Tânia", "Regina de Souza"]);
  assert.equal(items.reduce((sum, item) => sum + item.people, 0), 29);
});

test("editar a parte digitada mantém no evento a linha do RH mudada à mão", () => {
  const event = dailyEvent("Marcos - 10 pessoas\nTânia - 10 pessoas · WhatsApp 19900000002", { s2: editedLines.s2 });
  assert.equal(mergeManualDescription("Marcos - 12 pessoas", event), "Marcos - 12 pessoas\nTânia - 10 pessoas · WhatsApp 19900000002");
});

test("reserva diferente da equipe continua contando", () => {
  // A linha do RH está lá, intacta: outra "João - 6 pessoas" com observação é da equipe.
  assert.equal(manualDescription(dailyEvent("João - 6 pessoas (varanda)\n" + rhLines.manB, { manB: rhLines.manB })), "João - 6 pessoas (varanda)");
  assert.equal(sameReservationLine("Ana - 4 pessoas (WhatsApp 19900000001)", "Ana - 4 pessoas (WhatsApp 19900000002)"), false);
  assert.equal(sameReservationLine("Ana - 4 pessoas", "Ana - 5 pessoas"), false);
  assert.equal(sameReservationLine("Ana - 4 pessoas Bia - 2 pessoas", "Ana - 4 pessoas"), false);
  assert.equal(sameReservationLine("Aninha - 4 pessoas 55 19 90000-0001", "Ana - 4 pessoas (WhatsApp 19900000001)"), true);
});

test("telefone solto depois da quantidade é observação do grupo, não outro nome", () => {
  assert.deepEqual(parseReservationGuests(editedText).slice(2), [
    { name: "Érico Silva", people: 2, note: "WhatsApp 19900000001" },
    { name: "Tânia", people: 10, note: "WhatsApp 19900000002" },
    { name: "Regina de Souza", people: 3, note: "WhatsApp 19900000003" }
  ]);
  assert.deepEqual(parseReservationGuests("Ana - 2 pessoas (19) 90000-0001 Bia - 3 pessoas").map(g => [g.name, g.people]), [["Ana", 2], ["Bia", 3]]);
  // Telefone que começa a linha de baixo é do grupo de baixo.
  assert.deepEqual(parseReservationGuests("Ana - 2 pessoas\n19 90000-0606 Paula - 3 pessoas").map(g => [g.name, g.note]), [["Ana", ""], ["19 90000-0606 Paula", ""]]);
});

test("a lista da equipe nunca mostra telefone", () => {
  const items = reservationStaffItems({ id: "e", name: "RESERVAS", description: "Paula +55 19 90000-0606 - 20 pessoas\nRegina - 3 pessoas\nWhatsApp 19900000003", guestTables: [{ tableNumber: "3" }, { tableNumber: "4" }] });
  assert.deepEqual(items.map(item => [item.name, item.people, item.tableNumber]), [["Paula", 20, "3"], ["Regina", 3, "4"]]);
  assert.equal(withoutPhone("Mesa 14 Ana 21h"), "Mesa 14 Ana 21h");
});

test("espaço especial do Google Agenda e sobra de texto não escondem a linha do RH", () => {
  for (const gap of ["\u00a0 · ", " \u00a0· ", "\u200b · ", " chega 21h · "]) {
    const event = dailyEvent("Marcos - 10 pessoas\nÉrico Silva - 2 pessoas" + gap + "WhatsApp\u00a019900000001", { s1: editedLines.s1 });
    assert.equal(manualDescription(event), "Marcos - 10 pessoas", JSON.stringify(gap));
  }
  const items = reservationStaffItems({ id: "e", name: "RESERVAS", description: "Ana - 2 pessoas\u00a0 · WhatsApp 19900000001" });
  assert.deepEqual(items.map(item => item.name), ["Ana"]);
});
