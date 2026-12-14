import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WELCOME, welcomeHtml, showWelcomeBanner } from "./boas-vindas.mjs";

test("boas-vindas: texto aprovado, só texto e botão que leva ao Ponto existente", () => {
  const html = welcomeHtml();
  assert.match(html, /Bem-vindo ao Città!/);
  assert.match(html, /leve, descomplicado/);
  assert.equal(WELCOME.steps.length, 4);
  assert.match(html, /data-welcome-ponto/);
  assert.doesNotMatch(html, /<iframe|<video|youtube/i, "sem vídeo nesta fase");
});

test("boas-vindas: aviso até concluir ou fechar", () => {
  assert.equal(showWelcomeBanner({ done: false, dismissed: false }), true);
  assert.equal(showWelcomeBanner({ done: false, dismissed: true }), false);
  assert.equal(showWelcomeBanner({ done: true, dismissed: false }), false);
});

test("boas-vindas liberam a Academia e a data não se perde ao salvar aula", async () => {
  const m = await import("./academia.mjs");
  assert.equal(m.welcomeDone(null), false);
  const p1 = m.progressAfterWelcome({ lessons: { a: { passedAt: 1 } } }, "e1", 1000);
  assert.equal(m.welcomeDone(p1), true);
  assert.deepEqual(p1.lessons, { a: { passedAt: 1 } });
  assert.equal(m.progressAfterWelcome(p1, "e1", 5000).welcomeDoneAt, 1000, "não muda depois de marcada");
  const p2 = m.progressAfterVideo(p1, "e1", "b", "player", 2000);
  assert.equal(p2.welcomeDoneAt, 1000);
  const p3 = m.progressAfterSubmit(p2, "e1", { id: "b", xp: 10 }, { passed: true, submittedAt: 3000 });
  assert.equal(p3.welcomeDoneAt, 1000);
  assert.equal("welcomeDoneAt" in m.progressAfterVideo({ lessons: {} }, "e1", "b", "player"), false);
});

test("boas-vindas: aba liberada para todos e não mexe no ponto nem no Firestore", () => {
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  const tab = app.match(/\{id:"boasvindas"[^}]*\}/)?.[0] || "";
  assert.ok(tab, "aba Boas-vindas existe");
  assert.doesNotMatch(tab, /afterSixMonths/, "novato vê as boas-vindas");
  const ac = app.match(/\{id:"academia"[^}]*\}/)?.[0] || "";
  assert.ok(ac && !/afterSixMonths/.test(ac), "Academia liberada para todos (Ronan, 14/12)");
  const mod = readFileSync(new URL("./boas-vindas.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(mod, /^import /m, "módulo sem imports (não fala com Firebase)");
});
