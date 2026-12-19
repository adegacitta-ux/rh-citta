import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

// Carrega o sw.js num contexto isolado (sem caches/addEventListener: só as funções puras).
const ctx = { self: {}, URL, Response: class {}, setTimeout, clearTimeout };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL("./sw.js", import.meta.url), "utf8"), ctx);
const { cachePolicy, isCacheableResponse, navigationCacheKey, staleAppEntries } = ctx.self.RHCittaSW;
const SCOPE = "https://adegacitta-ux.github.io/rh-citta/";
const req = (url, method = "GET", headers = {}) => ({ url, method, headers: { get: k => headers[k.toLowerCase()] || null } });
const res = (status, type, cc = "") => ({ status, type, headers: { get: k => (k === "cache-control" ? cc : null) } });

test("arquivos do app ficam no cache do app", () => {
  for (const p of ["", "index.html", "app.js?v=20261211-gami2", "styles.css?v=1", "firebase.js", "payroll.mjs", "icons/icon-192.png", "manifest.webmanifest", "cadastro/"]) {
    assert.equal(cachePolicy(req(SCOPE + p), SCOPE), "app", p);
  }
});

test("SDK público do Firebase e fontes vão para o cache de bibliotecas", () => {
  assert.equal(cachePolicy(req("https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js"), SCOPE), "lib");
  assert.equal(cachePolicy(req("https://fonts.googleapis.com/css2?family=DM+Sans"), SCOPE), "lib");
  assert.equal(cachePolicy(req("https://fonts.gstatic.com/s/dmsans/v1/x.woff2"), SCOPE), "lib");
});

test("Firestore, login, tokens e APIs do Google nunca passam pelo service worker", () => {
  const never = [
    "https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel?database=projects%2Frh-citta",
    "https://firestore.googleapis.com/v1/projects/rh-citta/databases/(default)/documents/time_entries/abc",
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=x",
    "https://securetoken.googleapis.com/v1/token?key=x",
    "https://rh-citta.firebaseapp.com/__/auth/handler?apiKey=x",
    "https://rh-citta.firebaseapp.com/__/auth/iframe",
    "https://accounts.google.com/gsi/client",
    "https://oauth2.googleapis.com/token",
    "https://www.googleapis.com/calendar/v3/calendars/x/events",
    "https://www.googleapis.com/drive/v3/files",
    "https://firebaseappcheck.googleapis.com/v1/projects/x:exchangeRecaptchaEnterpriseToken",
    "https://www.google.com/recaptcha/enterprise.js",
    "https://www.gstatic.com/recaptcha/releases/x/recaptcha__pt_br.js",
    "https://wa.me/?text=oi",
    "https://adegacitta-ux.github.io/outro-site/app.js",
    SCOPE + "sw.js",
    SCOPE + "__/auth/handler"
  ];
  for (const u of never) assert.equal(cachePolicy(req(u), SCOPE), null, u);
});

test("POST e pedidos com Authorization são ignorados", () => {
  assert.equal(cachePolicy(req(SCOPE + "app.js", "POST"), SCOPE), null);
  assert.equal(cachePolicy(req("https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js", "POST"), SCOPE), null);
  assert.equal(cachePolicy(req(SCOPE + "app.js", "GET", { authorization: "Bearer x" }), SCOPE), null);
});

test("só guarda respostas 200 públicas", () => {
  assert.equal(isCacheableResponse(res(200, "basic")), true);
  assert.equal(isCacheableResponse(res(200, "cors")), true);
  assert.equal(isCacheableResponse(res(200, "opaque")), false);
  assert.equal(isCacheableResponse(res(404, "basic")), false);
  assert.equal(isCacheableResponse(res(206, "basic")), false);
  assert.equal(isCacheableResponse(res(200, "basic", "private, max-age=0")), false);
  assert.equal(isCacheableResponse(res(200, "basic", "no-store")), false);
  assert.equal(isCacheableResponse(null), false);
});

test("página guardada sem query string e index.html = raiz", () => {
  assert.equal(navigationCacheKey(SCOPE + "?x=1#a"), SCOPE);
  assert.equal(navigationCacheKey(SCOPE + "index.html"), SCOPE);
  assert.equal(navigationCacheKey(SCOPE + "cadastro/"), SCOPE + "cadastro/");
});

test("limpeza: sai só a versão antiga; módulo com e sem ?v fica", () => {
  const cached = [SCOPE, SCOPE + "app.js?v=1", SCOPE + "app.js?v=2", SCOPE + "payroll.mjs", SCOPE + "payroll.mjs?v=9", SCOPE + "sobra.js"];
  const loaded = [SCOPE + "?x", SCOPE + "app.js?v=2", SCOPE + "payroll.mjs", SCOPE + "payroll.mjs?v=9"];
  assert.deepEqual([...staleAppEntries(cached, loaded)], [SCOPE + "app.js?v=1"]);
});

test("manifest tem o necessário para instalar", () => {
  const m = JSON.parse(fs.readFileSync(new URL("./manifest.webmanifest", import.meta.url), "utf8"));
  assert.equal(m.name, "RH Città"); assert.equal(m.short_name, "RH Città");
  assert.equal(m.display, "standalone"); assert.equal(m.start_url, "./"); assert.equal(m.scope, "./");
  assert.equal(m.theme_color, "#713C36"); assert.equal(m.background_color, "#F7F6F2");
  for (const size of ["192x192", "512x512"]) {
    assert.ok(m.icons.some(i => i.sizes === size && i.purpose === "any"), size);
    assert.ok(m.icons.some(i => i.sizes === size && i.purpose === "maskable"), "maskable " + size);
  }
  for (const i of m.icons) assert.ok(fs.existsSync(new URL("./" + i.src, import.meta.url)), i.src);
});

test("no domínio próprio (raiz do site) as mesmas regras valem, e /__/auth nunca é guardado", () => {
  const ROOT = "https://rh.cittaboteco.com.br/";
  for (const p of ["", "index.html", "app.js?v=1", "reservar.html", "icons/icon-192.png"]) {
    assert.equal(cachePolicy(req(ROOT + p), ROOT), "app", p);
  }
  for (const p of ["sw.js", "__/auth/handler?apiKey=x", "__/auth/iframe", "__/firebase/init.json"]) {
    assert.equal(cachePolicy(req(ROOT + p), ROOT), null, p);
  }
  assert.equal(cachePolicy(req("https://adegacitta-ux.github.io/rh-citta/app.js"), ROOT), null);
});
