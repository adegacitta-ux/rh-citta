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
