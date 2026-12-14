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

test("boas-vindas: aviso só para quem é novo e até fechar", () => {
  assert.equal(showWelcomeBanner({ isNewcomer: true, dismissed: false }), true);
  assert.equal(showWelcomeBanner({ isNewcomer: true, dismissed: true }), false);
  assert.equal(showWelcomeBanner({ isNewcomer: false, dismissed: false }), false);
});

test("boas-vindas: aba liberada para todos e não mexe no ponto nem no Firestore", () => {
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  const tab = app.match(/\{id:"boasvindas"[^}]*\}/)?.[0] || "";
  assert.ok(tab, "aba Boas-vindas existe");
  assert.doesNotMatch(tab, /afterSixMonths/, "novato vê as boas-vindas");
  const mod = readFileSync(new URL("./boas-vindas.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(mod, /^import /m, "módulo sem imports (não fala com Firebase)");
});
