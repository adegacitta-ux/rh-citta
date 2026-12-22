import test from "node:test";
import assert from "node:assert/strict";
import { destinatarios, senhaDeApp, reservaEmail, enviarReservaEmail } from "./functions/reserva-email.mjs";

const pedido = { source: "site", status: "pending", name: "Ana\r\nBcc: x@y.com", people: 4, date: "2026-12-24", phone: "19999990000", note: "segredo" };
const base = { reservation: pedido, from: "bar@teste.dev", to: "a@teste.dev, b@teste.dev", password: "abcd efgh ijkl mnop", createdAt: 1000, now: 2000 };

test("e-mail de reserva: só pedido do site a confirmar", () => {
  assert.equal(reservaEmail({ ...pedido, source: "rh_manual" }), null);
  assert.equal(reservaEmail({ ...pedido, status: "confirmed" }), null);
  assert.equal(reservaEmail(null), null);
});
test("e-mail de reserva: texto sem telefone nem observação, assunto em uma linha", () => {
  const m = reservaEmail(pedido);
  assert.equal(m.subject, "Nova reserva: Ana Bcc: x@y.com, 4 pessoas, 24/12/2026");
  assert.doesNotMatch(m.subject + m.text, /19999990000|segredo/);
  assert.match(m.text, /https:\/\/rh\.cittaboteco\.com\.br\//);
  assert.match(reservaEmail({ ...pedido, people: 1, time: "19:00" }).text, /24\/12\/2026 às 19:00/);
});
test("e-mail de reserva: destinatários e senha", () => {
  assert.deepEqual(destinatarios(" A@x.com; b@y.com,a@x.com, ruim"), ["a@x.com", "b@y.com"]);
  assert.deepEqual(destinatarios("desligado"), []);
  assert.equal(senhaDeApp("abcd efgh\n"), "abcdefgh");
  assert.equal(senhaDeApp("desligado"), "");
});
test("e-mail de reserva: envia, e não envia quando desligado ou vencido", async () => {
  const sent = [];
  const criarTransporte = (o) => ({ sendMail: async (m) => sent.push([o, m]) });
  assert.deepEqual(await enviarReservaEmail({ ...base, criarTransporte }), { status: "enviado", count: 2 });
  assert.equal(sent[0][0].auth.pass, "abcdefghijklmnop");
  assert.deepEqual(sent[0][1].to, ["a@teste.dev", "b@teste.dev"]);
  assert.equal((await enviarReservaEmail({ ...base, password: "desligado", criarTransporte })).status, "desligado");
  assert.equal((await enviarReservaEmail({ ...base, now: 1000 + 61 * 60000, criarTransporte })).status, "vencida");
  assert.equal(sent.length, 1);
});
test("e-mail de reserva: senha recusada não repete; falha passageira repete", async () => {
  const falha = (code) => () => ({ sendMail: async () => { throw Object.assign(new Error(code), { code }); } });
  assert.equal((await enviarReservaEmail({ ...base, criarTransporte: falha("EAUTH") })).status, "senha-recusada");
  await assert.rejects(enviarReservaEmail({ ...base, criarTransporte: falha("ETIMEDOUT") }));
});
