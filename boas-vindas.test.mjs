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

test("boas-vindas: texto editado pelo RH, com limites e texto padrão de reserva", async () => {
  const { cleanWelcome, welcomeForSave, WELCOME_LIMITS } = await import("./boas-vindas.mjs");
  assert.deepEqual(cleanWelcome(null), { ...WELCOME });
  const w = cleanWelcome({ title: "  ", opening: "Oi", sections: [{ title: "A", text: "x\n\ny" }, { title: "", text: "" }], steps: ["", "Ponto"], action: "" });
  assert.equal(w.title, WELCOME.title, "título vazio volta ao padrão");
  assert.equal(w.sections.length, 1, "parte vazia some");
  assert.deepEqual(w.steps, ["Ponto"]);
  assert.equal(w.action, WELCOME.action);
  const big = cleanWelcome({ title: "x".repeat(500), sections: Array.from({ length: 20 }, () => ({ title: "t", text: "y" })), steps: Array.from({ length: 30 }, () => "s") });
  assert.equal(big.title.length, WELCOME_LIMITS.title);
  assert.equal(big.sections.length, WELCOME_LIMITS.sections);
  assert.equal(big.steps.length, WELCOME_LIMITS.steps);
  assert.deepEqual(Object.keys(welcomeForSave(w)).sort(), ["action", "opening", "sections", "steps", "title"]);
  const html = welcomeHtml(cleanWelcome({ title: "<b>", sections: [{ title: "A", text: "x\n\ny" }], steps: [] }));
  assert.match(html, /&lt;b&gt;/, "escapa HTML");
  assert.match(html, /<p>x<\/p><p>y<\/p>/, "linha em branco separa parágrafos");
  assert.doesNotMatch(html, /Primeiros passos/, "sem passos, sem título de passos");
});
