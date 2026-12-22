/* RH Città - Service Worker (PWA).
 *
 * O que ele guarda no aparelho: somente arquivos públicos do próprio app (HTML, CSS, JS,
 * ícones), o SDK público do Firebase (www.gstatic.com/firebasejs) e as fontes do Google.
 *
 * O que ele NUNCA intercepta nem guarda: Firestore, Firebase Auth (login, tokens),
 * Google Calendar/Drive, accounts.google.com, App Check, qualquer POST. Esses pedidos seguem
 * direto para a rede, como antes do PWA. Assim nenhum dado de colaborador, financeiro ou de
 * login fica no cache, e duas pessoas no mesmo celular não veem dados uma da outra.
 *
 * Arquivos do app: rede primeiro (sempre a versão mais nova quando há internet) e cópia local
 * só quando a rede falha. Para soltar uma versão nova do service worker, troque SW_VERSION.
 */
const SW_VERSION = "20261222-lembretegoogle1";
const APP_CACHE = "rh-citta-app-" + SW_VERSION;
const LIB_CACHE = "rh-citta-lib-v1";
const CACHE_PREFIX = "rh-citta-";
const NAVIGATION_TIMEOUT_MS = 6000;
const SHELL_URLS = ["./", "./manifest.webmanifest", "./favicon.ico?v=20261221-logo1", "./icons/icon-192.png", "./icons/apple-touch-icon.png?v=20261221-logo1", "./pwa.js?v=20261220-pwa5"];

// Decide o que fazer com um pedido. Retorna "app", "lib" ou null (não mexe: vai direto à rede).
function cachePolicy(request, scopeUrl) {
  if (!request || request.method !== "GET") return null;
  let url;
  try { url = new URL(request.url); } catch (e) { return null; }
  const scope = new URL(scopeUrl);
  if (url.origin === scope.origin) {
    if (!url.pathname.startsWith(scope.pathname)) return null;
    const rest = url.pathname.slice(scope.pathname.length);
    if (rest === "sw.js") return null;
    if (/^__\//.test(rest)) return null; // rotas reservadas (/__/auth etc.), por segurança
    if (request.headers && typeof request.headers.get === "function" && request.headers.get("authorization")) return null;
    return "app";
  }
  if (url.protocol !== "https:") return null;
  if (url.hostname === "www.gstatic.com" && /^\/firebasejs\/\d+\.\d+\.\d+\//.test(url.pathname)) return "lib";
  if (url.hostname === "fonts.googleapis.com" && url.pathname === "/css2") return "lib";
  if (url.hostname === "fonts.gstatic.com") return "lib";
  return null;
}

// Só guarda respostas completas e públicas.
function isCacheableResponse(response) {
  if (!response || response.status !== 200) return false;
  if (response.type !== "basic" && response.type !== "cors" && response.type !== "default") return false;
  const cc = (response.headers && response.headers.get && response.headers.get("cache-control")) || "";
  if (/no-store|private/i.test(cc)) return false;
  return true;
}

// Chave do cache para navegação: sem query string (?foo não cria cópias novas da página).
function navigationCacheKey(url) {
  const u = new URL(url);
  u.search = ""; u.hash = "";
  if (u.pathname.endsWith("/index.html")) u.pathname = u.pathname.slice(0, -"index.html".length);
  return u.href;
}

// Limpeza: a página informa o que está usando agora. Um arquivo guardado cujo caminho a página usa,
// mas com outra query (ex.: app.js?v=ANTIGO), é sobra de versão antiga e pode sair.
// Não apaga por "mesmo caminho" na hora de guardar: um módulo pode ser importado com e sem ?v ao
// mesmo tempo (ex.: payroll.mjs e payroll.mjs?v=...), e as duas cópias são necessárias offline.
function staleAppEntries(cachedUrls, loadedUrls) {
  const loaded = new Set(loadedUrls);
  const loadedPaths = new Set();
  for (const u of loadedUrls) { try { loadedPaths.add(new URL(u).pathname); } catch (e) {} }
  return cachedUrls.filter(u => {
    let p; try { p = new URL(u).pathname; } catch (e) { return false; }
    if (p.endsWith("/")) return false; // páginas (navegação)
    return loadedPaths.has(p) && !loaded.has(u);
  });
}

if (typeof self !== "undefined") {
  self.RHCittaSW = { SW_VERSION, APP_CACHE, LIB_CACHE, cachePolicy, isCacheableResponse, navigationCacheKey, staleAppEntries };
}

async function putApp(cache, request, response, key) {
  await cache.put(key || request.url, response);
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

function offlinePage() {
  const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#713C36"><title>RH Città | Sem internet</title></head>'
    + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#F7F6F2;font-family:Arial,sans-serif;color:#24241f">'
    + '<div style="max-width:340px;padding:28px;text-align:center"><div style="width:56px;height:56px;margin:0 auto 16px;border-radius:14px;background:#713C36;color:#D8B878;display:grid;place-items:center;font:700 26px Georgia">C</div>'
    + '<h1 style="font-size:20px;margin:0 0 8px">Sem internet</h1><p style="color:#77776f;line-height:1.5;margin:0 0 18px">Não foi possível abrir o RH Città agora. Confira sua conexão e tente de novo.</p>'
    + '<button onclick="location.reload()" style="border:0;border-radius:8px;background:#713C36;color:#fff;padding:12px 20px;font-size:15px">Tentar de novo</button></div></body></html>';
  return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

async function handleNavigation(event) {
  const cache = await caches.open(APP_CACHE);
  const key = navigationCacheKey(event.request.url);
  const network = fetch(event.request).then(async response => {
    if (isCacheableResponse(response)) await putApp(cache, event.request, response.clone(), key);
    return response;
  });
  try {
    return await withTimeout(network, NAVIGATION_TIMEOUT_MS);
  } catch (e) {
    const cached = await cache.match(key);
    if (cached) { network.catch(() => {}); return cached; }
    try { return await network; } catch (e2) { return offlinePage(); }
  }
}

async function handleApp(event) {
  const cache = await caches.open(APP_CACHE);
  try {
    const response = await fetch(event.request);
    if (isCacheableResponse(response)) event.waitUntil(putApp(cache, event.request, response.clone()));
    return response;
  } catch (e) {
    const cached = await cache.match(event.request);
    if (cached) return cached;
    throw e;
  }
}

async function handleLib(event) {
  const cache = await caches.open(LIB_CACHE);
  const cached = await cache.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (isCacheableResponse(response)) event.waitUntil(cache.put(event.request, response.clone()));
  return response;
}

if (typeof self !== "undefined" && typeof self.addEventListener === "function" && typeof caches !== "undefined") {
  self.addEventListener("install", event => {
    event.waitUntil((async () => {
      const cache = await caches.open(APP_CACHE);
      await Promise.all(SHELL_URLS.map(u => cache.add(new Request(u, { cache: "reload" })).catch(() => {})));
    })());
    // Primeira instalação: assume já. Atualização: espera o usuário tocar em "Atualizar".
  });

  self.addEventListener("activate", event => {
    event.waitUntil((async () => {
      const names = await caches.keys();
      await Promise.all(names.filter(n => n.startsWith(CACHE_PREFIX) && n !== APP_CACHE && n !== LIB_CACHE).map(n => caches.delete(n)));
      await self.clients.claim();
    })());
  });

  self.addEventListener("message", event => {
    const data = event.data || {};
    if (data.type === "SKIP_WAITING") self.skipWaiting();
    if (data.type === "WARM_CACHE" && Array.isArray(data.urls)) {
      // A página manda a lista do que já carregou; guardamos só o que a política permite.
      event.waitUntil((async () => {
        for (const raw of data.urls.slice(0, 200)) {
          let req;
          try { req = new Request(raw, { credentials: "same-origin" }); } catch (e) { continue; }
          const kind = cachePolicy(req, self.registration.scope);
          if (!kind) continue;
          const cache = await caches.open(kind === "lib" ? LIB_CACHE : APP_CACHE);
          if (await cache.match(req)) continue;
          try {
            const res = await fetch(req);
            if (isCacheableResponse(res)) { if (kind === "lib") await cache.put(req, res); else await putApp(cache, req, res); }
          } catch (e) { /* sem rede: tenta na próxima abertura */ }
        }
        if (data.complete) {
          const cache = await caches.open(APP_CACHE);
          const cached = (await cache.keys()).map(r => r.url);
          await Promise.all(staleAppEntries(cached, data.urls).map(u => cache.delete(u)));
        }
      })());
    }
    if (data.type === "GET_VERSION" && event.ports && event.ports[0]) event.ports[0].postMessage({ version: SW_VERSION });
  });

  // Avisos push do RH Città (Firebase Cloud Messaging, payload de dados). Sempre mostra o aviso:
  // no iPhone, o navegador precisa estar instalado na Tela de Início e com permissão concedida.
  self.addEventListener("push", event => {
    let d = {};
    try { const p = event.data ? event.data.json() : {}; d = (p && p.data) || p || {}; } catch (e) {}
    const title = typeof d.title === "string" && d.title ? d.title : "RH Città";
    const scope = self.registration.scope;
    event.waitUntil(self.registration.showNotification(title, {
      body: typeof d.body === "string" ? d.body : "",
      tag: typeof d.tag === "string" && d.tag ? d.tag : "rh-citta",
      renotify: true,
      icon: scope + "icons/icon-192.png",
      badge: scope + "icons/icon-192.png",
      data: { url: new URL(typeof d.url === "string" && d.url ? d.url : "./", scope).href },
    }));
  });

  self.addEventListener("notificationclick", event => {
    event.notification.close();
    const url = (event.notification.data && event.notification.data.url) || self.registration.scope;
    event.waitUntil((async () => {
      const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && "focus" in c) { try { await c.navigate(url); } catch (e) {} return c.focus(); }
      }
      return self.clients.openWindow(url);
    })());
  });

  self.addEventListener("fetch", event => {
    const kind = cachePolicy(event.request, self.registration.scope);
    if (!kind) return; // Firestore, Auth, Google APIs, POST etc.: o navegador cuida, sem service worker.
    if (kind === "app" && event.request.mode === "navigate") { event.respondWith(handleNavigation(event)); return; }
    if (kind === "app") { event.respondWith(handleApp(event)); return; }
    event.respondWith(handleLib(event));
  });
}
