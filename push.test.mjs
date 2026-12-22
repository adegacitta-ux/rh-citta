import test from "node:test";
import assert from "node:assert/strict";
import { pushSupport, addToken, removeToken, PUSH_MAX_TOKENS, reservationInvite } from "./push.mjs";
import { xpNotice, DEAD_TOKEN_CODES } from "./functions/xp-aviso.mjs";

const base = { hasSW: true, hasPush: true, hasNotification: true, permission: "default", isIOS: false, standalone: false };
test("avisos: iPhone só com o app na tela inicial", () => {
  assert.equal(pushSupport({ ...base, isIOS: true, hasPush: false }), "ios-instalar");
  assert.equal(pushSupport({ ...base, isIOS: true, standalone: true }), "ok");
  assert.equal(pushSupport({ ...base, hasPush: false }), "sem-suporte");
  assert.equal(pushSupport({ ...base, permission: "denied" }), "bloqueado");
  assert.equal(pushSupport(base), "ok");
});

test("avisos: tokens sem repetir, no máximo 5, mais novo no fim", () => {
  assert.deepEqual(addToken(["a", "b"], "a"), ["b", "a"]);
  assert.deepEqual(addToken(undefined, "x"), ["x"]);
  const many = addToken(["1", "2", "3", "4", "5"], "6");
  assert.equal(many.length, PUSH_MAX_TOKENS);
  assert.deepEqual(many, ["2", "3", "4", "5", "6"]);
  assert.deepEqual(removeToken(["a", "b"], "a"), ["b"]);
});

test("aviso de XP: texto por tipo e total", () => {
  const ev = (eventType, points, reason = "") => ({ employeeId: "e", eventType, points, reason, status: "active" });
  assert.deepEqual(xpNotice(ev("task_completed", 10, "Repor vinhos"), 230), { title: "✅ +10 XP: tarefa aprovada", body: "Repor vinhos · Seu total: 230 XP.", tag: "rh-citta-xp", url: "./" });
  assert.equal(xpNotice(ev("recognition", 20, "Cobriu um colega"), 1500).body, "Cobriu um colega · Seu total: 1.500 XP.");
  assert.equal(xpNotice(ev("worked_hours", 6), 36).title, "⏱️ +6 XP pelas horas trabalhadas");
  assert.equal(xpNotice(ev("worked_hours", 6), 36).body, "Seu total: 36 XP.");
  assert.equal(xpNotice(ev("punctuality", 1), null).body, "Continue assim!");
});

test("aviso de XP: desconto do RH avisa sem expor o motivo", () => {
  const n = xpNotice({ employeeId: "e", eventType: "task_adjustment", points: -10, reason: "Tarefa não feita: Varrer", status: "active" }, 25);
  assert.deepEqual(n, { title: "⚠️ Você foi penalizado(a): −10 XP", body: "Abra o app para ver o motivo. Seu total: 25 XP.", tag: "rh-citta-xp-desconto", url: "./" });
});

test("aviso de XP: correções para mais, outros negativos e inativos não avisam", () => {
  assert.equal(xpNotice({ employeeId: "e", eventType: "task_adjustment", points: 5, status: "active" }, 10), null);
  assert.equal(xpNotice({ employeeId: "e", eventType: "recognition", points: -5, status: "active" }, 10), null);
  assert.equal(xpNotice({ employeeId: "e", eventType: "recognition", points: 5, status: "void" }, 10), null);
  assert.equal(xpNotice(null, 10), null);
  assert.ok(DEAD_TOKEN_CODES.includes("messaging/registration-token-not-registered"));
});

test("convite de reservas em Hoje: só aparece para quem ainda pode ativar", () => {
  assert.equal(reservationInvite("desligado", false).canEnable, true);
  assert.equal(reservationInvite("ligado", false), null);
  assert.equal(reservationInvite("sem-suporte", false), null);
  assert.equal(reservationInvite("desligado", true), null, "tocou em Agora não");
  for (const s of ["ios-instalar", "bloqueado"]) assert.equal(reservationInvite(s, false).canEnable, false, s);
});
