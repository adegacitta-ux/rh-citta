import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// Garante a estrutura da base responsiva (ver docs/RESPONSIVIDADE.md).
const read = p => fs.readFileSync(new URL("./" + p, import.meta.url), "utf8");
const css = read("responsive.css");
const semComentarios = s => s.replace(/\/\*[\s\S]*?\*\//g, "");

test("responsive.css é carregado logo depois de styles.css no app e no cadastro", () => {
  for (const page of ["index.html", "cadastro/index.html"]) {
    const html = read(page);
    const links = [...html.matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map(m => m[1].replace(/^\.\.?\//, ""));
    const i = links.indexOf("styles.css");
    assert.ok(i >= 0, page + " sem styles.css");
    assert.equal(links[i + 1], "responsive.css", page + ": responsive.css deve vir logo depois de styles.css");
  }
});

test("responsive.css usa só os pontos de quebra oficiais", () => {
  const larguras = [...semComentarios(css).matchAll(/(?:max|min)-width:\s*(\d+)px/g)].map(m => +m[1]);
  assert.ok(larguras.length > 0);
  for (const w of larguras) assert.ok([420, 421, 700, 701, 1000, 1001].includes(w), "ponto de quebra fora do padrão: " + w); // min-width usa +1
});

test("responsive.css não usa !important nem largura fixa de bloco", () => {
  const limpo = semComentarios(css);
  assert.ok(!limpo.includes("!important"), "evitar !important");
  // width/min-width fixos acima de 100px causam corte em celular pequeno
  assert.ok(!/(?:^|[;{\s])(?:min-)?width:\s*\d{3,}px/.test(limpo), "largura fixa em px");
});

test("modais e avisos fixos usam as variáveis comuns", () => {
  assert.match(css, /--rh-modal-max-h/);
  assert.match(css, /--rh-bottom-ui/);
  assert.match(css, /max-height:var\(--rh-modal-max-h\)/);
  assert.match(css, /\.cookie-bar\{bottom:calc\(12px \+ var\(--rh-bottom-ui\)/);
});

test("chaves balanceadas nos CSS do app", () => {
  for (const f of ["styles.css", "responsive.css", "employee-mobile-nav.css", "employee-brand.css", "employee-responsive.css", "employee-home.css", "tour.css"]) {
    let depth = 0;
    for (const ch of semComentarios(read(f))) {
      if (ch === "{") depth++;
      if (ch === "}") depth--;
      assert.ok(depth >= 0, f + ": } sobrando");
    }
    assert.equal(depth, 0, f + ": { sem fechar");
  }
});

test("menu lateral da gestão fica em responsive.css, não no CSS do colaborador", () => {
  assert.ok(!read("employee-mobile-nav.css").includes(".sidebar"));
  assert.match(css, /\.sidebar\{/);
});
