import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAPA, COISAS, MATERIAIS, FIM, PASSOS, LISTA, AVALIA, lerDia, primeiroNome, comentarios } from "./primeiro-dia-dados.mjs";

const VOLTA = { cima: "baixo", baixo: "cima", esquerda: "direita", direita: "esquerda" };

test("mapa: telas de 10 x 8 e toda saída tem volta", () => {
  for (const [nome, sala] of Object.entries(MAPA)) {
    assert.equal(sala.rows.length, 8, nome);
    for (const l of sala.rows) assert.equal(l.length, 10, `${nome}: ${l}`);
    for (const [dir, outra] of Object.entries(sala.to || {})) assert.equal(MAPA[outra].to[VOLTA[dir]], nome, `${nome} > ${outra}`);
    for (const porta of [sala.porta, sala.sai].filter(Boolean)) assert.ok(MAPA[porta[0]], nome);
  }
});
test("o salão tem a passagem da adega e todos os materiais existem no mapa", () => {
  assert.equal(MAPA.salao.rows.join("").split("B").length, 2);
  const tudo = Object.values(MAPA).flatMap((s) => s.rows).join("");
  for (const [n, c] of Object.entries(COISAS)) assert.ok(tudo.includes(n), c.id);
  for (const m of MATERIAIS) assert.ok(Object.values(COISAS).some((c) => c.id === m), m);
});
test("missão e avaliação completas", () => {
  assert.equal(PASSOS.length, FIM + 1);
  assert.ok(PASSOS.every(([, linha]) => linha <= LISTA.length));
  assert.ok(AVALIA.length >= 5);
  for (const [q, o] of AVALIA) { assert.equal(o.length, 3, q); assert.equal(new Set(o).size, 3, q); }
});
test("progresso guardado: aceita o válido e recomeça com o estragado", () => {
  assert.equal(lerDia(null).saved, false);
  assert.equal(lerDia({ f: { passo: 3 }, safe: { room: "sumiu" } }).saved, false);
  assert.equal(lerDia({ f: { passo: 99 }, safe: { room: "bar" } }).saved, false);
  const ok = lerDia({ f: { passo: 5, pontos: 40 }, safe: { room: "bar", x: 80, y: 60 } });
  assert.deepEqual([ok.saved, ok.f.passo, ok.f.pontos, ok.f.certas], [true, 5, 40, 0]);
});
test("nome do login vira primeiro nome", () => {
  assert.equal(primeiroNome("  MARIA silva "), "Maria");
  assert.equal(primeiroNome("Júlia"), "Júlia");
  assert.equal(primeiroNome(""), "Capivara");
});
test("falas com dados reais: sem dado, sem fala", () => {
  assert.deepEqual(comentarios(), { meta: "", xp: "" });
  assert.deepEqual(comentarios({ meta: 0, xp: 0 }), { meta: "", xp: "" });
  assert.match(comentarios({ meta: 82 }).meta, /faltam 18%/);
  assert.match(comentarios({ meta: 99 }).meta, /falta 1%/);
  assert.match(comentarios({ meta: 87.46 }).meta, /faltam 12,6%/);
  assert.match(comentarios({ meta: 104 }).meta, /bateu a meta/);
  assert.match(comentarios({ xp: 35 }).xp, /35 XP/);
});
test("os módulos do jogo usam a mesma versão, para não carregar duas cópias", () => {
  const ler = (f) => readFileSync(new URL("./" + f, import.meta.url), "utf8"), vistas = {};
  for (const f of ["academia.js", "chefao.js", "chefao-mapa.js", "cozinha.js", "cozinha-arte.mjs", "primeiro-dia.js", "primeiro-dia-arte.mjs"])
    for (const [, m, v] of ler(f).matchAll(/"\.\/((?:chefao|cozinha|primeiro-dia)[\w-]*\.m?js)\?v=([\w-]+)"/g)) (vistas[m] ||= new Set()).add(v);
  for (const [m, v] of Object.entries(vistas)) assert.equal(v.size, 1, `${m}: ${[...v]}`);
});
