import test from "node:test";
import assert from "node:assert/strict";
import { parsePeopleCount, adjustedSiteReservationCount } from "./reservas-edicao.mjs";

test("parsePeopleCount aceita inteiros de 1 a 300", () => {
  assert.equal(parsePeopleCount("1"), 1);
  assert.equal(parsePeopleCount("57"), 57);
  assert.equal(parsePeopleCount(300), 300);
});

test("parsePeopleCount rejeita vazio, zero, negativos, frações e acima do limite", () => {
  for (const value of ["", 0, -1, 1.5, 301, "abc", null]) assert.equal(parsePeopleCount(value), null);
});

test("adjustedSiteReservationCount substitui a quantidade anterior pelo novo valor", () => {
  assert.equal(adjustedSiteReservationCount(57, 15, 18), 60);
  assert.equal(adjustedSiteReservationCount(57, 20, 8), 45);
  assert.equal(adjustedSiteReservationCount(0, 0, 4), 4);
});

test("adjustedSiteReservationCount não permite total negativo", () => {
  assert.equal(adjustedSiteReservationCount(3, 8, 2), 0);
});
