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
    id: "evento-1",
    name: "RESERVAS",
    people: 54,
    tableNumber: "3",
    description: "Paulo - 12 pessoas\\nThaina - 20 pessoas\\nAndreia - 12 pessoas\\nGabrielle - 10 pessoas",
    guestTables: [
      { tableNumber: "3" }, { tableNumber: "4" }, { tableNumber: "5" }, { tableNumber: "6" }
    ]
  };
  assert.deepEqual(reservationStaffItems(reservation).map(item => [item.name, item.people, item.tableNumber]), [
    ["Paulo", 12, "3"], ["Thaina", 20, "4"], ["Andreia", 12, "5"], ["Gabrielle", 10, "6"]
  ]);
});

test("não replica a mesa geral para vários grupos sem mesa individual", () => {
  const items = reservationStaffItems({
    id: "evento-2", name: "RESERVAS", people: 30, tableNumber: "3",
    description: "Paulo - 12 pessoas\\nThaina - 18 pessoas"
  });
  assert.deepEqual(items.map(item => item.tableNumber), ["", ""]);
});

test("reserva simples mantém sua mesa individual", () => {
  const items = reservationStaffItems({ id: "r1", name: "Maria", people: 4, tableNumber: "8", description: "Aniversário" });
  assert.equal(items.length, 1);
  assert.equal(items[0].tableNumber, "8");
});
