import test from "node:test";
import assert from "node:assert/strict";
import { pendingReservationsNotice, arrivedIds } from "./dash-reservas.mjs";

const r = (id, extra) => ({ id, source: "site", status: "pending", date: "2026-12-20", name: "Teste da Silva Souza", people: 2, ...extra });
test("aviso de nova reserva: um pedido", () => {
  const n = pendingReservationsNotice([r("a")], "2026-12-20");
  assert.equal(n.count, 1);
  assert.equal(n.title, "Nova reserva para confirmar");
  assert.equal(n.detail, "Teste da · Dom, 20/12 · 2 pessoas · confirme pelo WhatsApp");
});
test("aviso de nova reserva: vários, mais recente primeiro, ignora passados, confirmados e não-site", () => {
  const items = [
    r("velho", { createdAt: { seconds: 100 }, name: "Ana" }),
    r("novo", { createdAt: { seconds: 200 }, name: "Bia", date: "2026-12-24", people: 1 }),
    r("ontem", { date: "2026-12-19" }),
    r("conf", { status: "confirmed" }),
    r("rh", { source: "rh_manual" })
  ];
  const n = pendingReservationsNotice(items, "2026-12-20");
  assert.equal(n.count, 2);
  assert.deepEqual(n.ids, ["novo", "velho"]);
  assert.equal(n.title, "2 reservas para confirmar");
  assert.match(n.detail, /^Mais recente: Bia · Qui, 24\/12 · 1 pessoa/);
});
test("sem pedidos: sem aviso", () => {
  assert.equal(pendingReservationsNotice([], "2026-12-20"), null);
  assert.equal(pendingReservationsNotice([r("x", { date: "2026-12-01" })], "2026-12-20"), null);
});
test("som só para pedido que chegou agora", () => {
  assert.deepEqual(arrivedIds(["a"], ["b", "a"]), ["b"]);
  assert.deepEqual(arrivedIds(["a", "b"], ["a"]), []);
});

import { feedbackNotice } from "./dash-reservas.mjs";
test("aviso de sugestões e reclamações abertas", () => {
  assert.equal(feedbackNotice([]), null);
  assert.equal(feedbackNotice([{ status: "read", type: "complaint" }]), null);
  const n = feedbackNotice([
    { status: "open", type: "complaint" }, { status: "open", type: "suggestion" },
    { status: "open", type: "suggestion" }, { status: "open", type: "praise" }, { status: "done", type: "complaint" }
  ]);
  assert.equal(n.count, 4);
  assert.equal(n.complaints, 1);
  assert.equal(n.title, "4 mensagens novas da equipe");
  assert.equal(n.detail, "1 reclamação · 2 sugestões · 1 elogio · toque para ler");
  assert.equal(feedbackNotice([{ status: "open" }]).title, "1 mensagem nova da equipe");
  assert.equal(feedbackNotice([{ status: "open", type: "complaint", seenAt: { seconds: 1 } }]), null, "já vista pelo RH não avisa");
});
