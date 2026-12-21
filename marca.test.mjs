import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { MARCA_V, brandSymbolHtml, brandLogoHtml, authBrandHtml, sidebarBrandInnerHtml } from "./marca.mjs";

const exists = (p) => fs.existsSync(new URL("./" + p, import.meta.url));
const srcs = (html) => [...html.matchAll(/\.\/(marca\/[\w.-]+\.webp)\?v=([\w-]+)/g)];

test("toda imagem da marca existe, é WebP e usa a versão atual", () => {
  for (const html of [brandSymbolHtml(), brandLogoHtml(), authBrandHtml(), sidebarBrandInnerHtml()]) {
    const found = srcs(html);
    assert.ok(found.length >= 2, html);
    for (const [, file, v] of found) {
      assert.ok(exists(file), file);
      assert.equal(v, MARCA_V);
    }
  }
});

test("imagens têm width, height e alt", () => {
  for (const html of [brandSymbolHtml(), brandLogoHtml()]) {
    assert.match(html, /width="\d+" height="\d+"/);
    assert.match(html, / alt="/);
    assert.match(html, / 2x"/);
  }
  assert.match(brandLogoHtml(), /alt="Città Boteco de Vinhos"/);
  // símbolo ao lado do nome escrito é decorativo; sozinho, tem nome
  assert.match(brandSymbolHtml(), /alt=""/);
  assert.match(brandSymbolHtml({ decorative: false }), /alt="Città"/);
});

test("o quadrado com a letra C não aparece mais no app", () => {
  const app = fs.readFileSync(new URL("./app.js", import.meta.url), "utf8");
  const index = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");
  for (const src of [app, index, authBrandHtml(), sidebarBrandInnerHtml()]) {
    assert.doesNotMatch(src, /<span class="brand-mark">C<\/span>/);
  }
  assert.match(index, new RegExp(`citta-logo-112\\.webp\\?v=${MARCA_V}`));
  assert.match(app, new RegExp(`marca\\.mjs\\?v=${MARCA_V}`));
});
