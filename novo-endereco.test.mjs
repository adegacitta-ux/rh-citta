import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const ctx = { self: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL("./novo-endereco.js", import.meta.url), "utf8"), ctx);
const { newAddressFor, actionFor } = ctx.self.RHCittaNovoEndereco;
const loc = (href) => new URL(href);

test("endereço antigo vai para a mesma página no domínio novo", () => {
  assert.equal(newAddressFor(loc("https://adegacitta-ux.github.io/rh-citta/")), "https://rh.cittaboteco.com.br/");
  assert.equal(newAddressFor(loc("https://adegacitta-ux.github.io/rh-citta")), "https://rh.cittaboteco.com.br/");
  assert.equal(newAddressFor(loc("https://adegacitta-ux.github.io/rh-citta/reservar.html?data=2026-12-24#x")),
    "https://rh.cittaboteco.com.br/reservar.html?data=2026-12-24#x");
  assert.equal(newAddressFor(loc("https://adegacitta-ux.github.io/rh-citta/cadastro/")), "https://rh.cittaboteco.com.br/cadastro/");
  assert.equal(newAddressFor(loc("https://adegacitta-ux.github.io/rh-citta/privacidade.html")), "https://rh.cittaboteco.com.br/privacidade.html");
});

test("domínio novo, Firebase, localhost e outros repositórios do github.io não mudam", () => {
  for (const href of [
    "https://rh.cittaboteco.com.br/",
    "https://rh-citta.web.app/",
    "https://rh-citta.firebaseapp.com/__/auth/handler",
    "http://localhost:5000/",
    "https://adegacitta-ux.github.io/",
    "https://adegacitta-ux.github.io/__/auth/handler",
    "https://adegacitta-ux.github.io/rh-citta-outro/",
    "https://adegacitta-ux.github.io/karaoke-bar-v2/",
  ]) {
    assert.equal(newAddressFor(loc(href)), null, href);
    assert.equal(actionFor(loc(href), false), null, href);
  }
});

test("navegador redireciona; app instalado só mostra o aviso", () => {
  const old = loc("https://adegacitta-ux.github.io/rh-citta/");
  assert.equal(actionFor(old, false), "redirect");
  assert.equal(actionFor(old, true), "notice");
});

test("todas as páginas carregam o script antes do resto", () => {
  for (const page of ["index.html", "reservar.html", "privacidade.html", "cadastro/index.html"]) {
    const html = fs.readFileSync(new URL("./" + page, import.meta.url), "utf8");
    const i = html.indexOf("novo-endereco.js");
    assert.ok(i > 0, page);
    const firstScript = html.indexOf("<script");
    assert.equal(html.lastIndexOf("<script", i), firstScript, page + ": deve ser o primeiro script");
  }
});
