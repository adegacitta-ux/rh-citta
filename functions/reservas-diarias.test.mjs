import test from "node:test";
import assert from "node:assert/strict";
import { updateReservationDescription, reservationDescriptionLine } from "./reservas-diarias.mjs";

test("adiciona reserva à descrição sem apagar conteúdo existente", () => {
  const result = updateReservationDescription("RESERVAS\nCarlos - 4 pessoas", {}, "r1", {
    name: "Ana Carla", people: 3, phone: "19999999999", note: "Aniversário"
  });
  assert.equal(result.description, "RESERVAS\nCarlos - 4 pessoas\nAna Carla - 3 pessoas (WhatsApp 19999999999 · Aniversário)");
});

test("não duplica uma linha idêntica que já está na descrição", () => {
  const line = "Ana - 3 pessoas";
  const result = updateReservationDescription("RESERVAS\n" + line, {}, "r1", { name: "Ana", people: 3 });
  assert.equal(result.description, "RESERVAS\n" + line);
});

test("edita somente a linha da reserva e não duplica ao tentar sincronizar novamente", () => {
  const first = updateReservationDescription("Carlos - 4 pessoas", {}, "r1", { name: "Ana", people: 3 });
  const second = updateReservationDescription(first.description, first.lines, "r1", { name: "Ana Carla", people: 5 });
  assert.equal(second.description, "Carlos - 4 pessoas\nAna Carla - 5 pessoas");
  const retry = updateReservationDescription(second.description, second.lines, "r1", { name: "Ana Carla", people: 5 });
  assert.equal(retry.description, "Carlos - 4 pessoas\nAna Carla - 5 pessoas");
});

test("remove somente a linha da reserva cancelada", () => {
  const initial = updateReservationDescription("RESERVAS\nCarlos - 4 pessoas", {}, "r1", { name: "Ana", people: 3 });
  const removed = updateReservationDescription(initial.description, initial.lines, "r1", {}, true);
  assert.equal(removed.description, "RESERVAS\nCarlos - 4 pessoas");
  assert.equal(removed.lines.r1, undefined);
});

test("inclui a mesa na linha da reserva para atualizar o evento diário existente", () => {
  const result = updateReservationDescription("RESERVAS", {}, "r3", { name: "João", people: 4, tableNumber: "varanda" });
  assert.equal(result.description, "RESERVAS\nJoão - 4 pessoas (Mesa varanda)");
});

test("inclui observação de acessibilidade na linha da reserva", () => {
  const result = updateReservationDescription("", {}, "r2", {
    name: "Joana", people: 2, accessibilityNeeded: true, accessibilityNotes: "Cadeira de rodas"
  });
  assert.match(result.description, /ACESSIBILIDADE: Cadeira de rodas/);
});

test("linha de pedido do site sem horário (chegada 17h–20h) não mostra horário vazio", () => {
  const line = reservationDescriptionLine({ source: "site", date: "2026-12-19", name: "Ana Souza", phone: "19988887777", people: 3, note: "", status: "confirmed" });
  assert.equal(line, "Ana Souza - 3 pessoas (WhatsApp 19988887777)");
});

test("pedido do site a confirmar aparece na agenda como aguardando confirmação", () => {
  const base = { source: "site", date: "2026-12-20", name: "Teste", phone: "19988887777", people: 2, note: "" };
  assert.equal(reservationDescriptionLine({ ...base, status: "pending" }), "Teste - 2 pessoas (⏳ aguardando confirmação · WhatsApp 19988887777)");
  assert.equal(reservationDescriptionLine({ ...base, status: "confirmed" }), "Teste - 2 pessoas (WhatsApp 19988887777)");
  assert.equal(reservationDescriptionLine({ ...base, source: "rh_manual", status: "pending" }), "Teste - 2 pessoas (WhatsApp 19988887777)");
  // Ao confirmar, a linha antiga sai e entra a nova (sem duplicar).
  const first = updateReservationDescription("", {}, "t1", { ...base, status: "pending" });
  const second = updateReservationDescription(first.description, first.lines, "t1", { ...base, status: "confirmed" });
  assert.equal(second.description, "Teste - 2 pessoas (WhatsApp 19988887777)");
});

test("linha mudada à mão no Google é trocada ou removida, sem deixar cópia", () => {
  const lines = { r1: "Ana - 3 pessoas (WhatsApp 19900000001)", r2: "Bia - 3 pessoas (WhatsApp 19900000002)" };
  const text = "Carlos - 4 pessoas\nAna - 3 pessoas · WhatsApp 19900000001\nBia - 3 pessoas (WhatsApp 19900000002)";
  const edited = updateReservationDescription(text, lines, "r1", { name: "Ana", people: 3, phone: "19900000001", tableNumber: "5" });
  assert.equal(edited.description, "Carlos - 4 pessoas\nBia - 3 pessoas (WhatsApp 19900000002)\nAna - 3 pessoas (WhatsApp 19900000001 · Mesa 5)");
  const removed = updateReservationDescription(text, lines, "r1", {}, true);
  assert.equal(removed.description, "Carlos - 4 pessoas\nBia - 3 pessoas (WhatsApp 19900000002)");
});
