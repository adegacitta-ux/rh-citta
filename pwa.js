/* RH Città - PWA: registra o service worker, avisa sem internet / reconectado
 * e oferece "Atualizar" quando há versão nova. Não mexe em login, dados nem ponto.
 * Fica separado do app.js para funcionar mesmo se o app não carregar. */
(function () {
  "use strict";
  var BAR_ID = "rhPwaBar";
  var STYLE_ID = "rhPwaStyle";
  var reconnectTimer = null;
  var userAskedUpdate = false;

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var css = ".rh-pwa-bar{position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:9999;display:flex;align-items:center;gap:10px;"
      + "max-width:520px;margin:0 auto;padding:11px 14px;border-radius:10px;font:500 13px/1.4 'DM Sans',Arial,sans-serif;box-shadow:0 10px 30px #0003;color:#fff;background:#3a3a34}"
      + ".rh-pwa-bar[hidden]{display:none}.rh-pwa-bar.offline{background:#713C36}.rh-pwa-bar.online{background:#3f6d3b}.rh-pwa-bar.update{background:#24241f}"
      + ".rh-pwa-bar span{flex:1}.rh-pwa-bar button{flex:0 0 auto;border:0;border-radius:7px;padding:8px 12px;font:600 13px 'DM Sans',Arial,sans-serif;background:#D8B878;color:#24241f;cursor:pointer}"
      + ".rh-pwa-bar .rh-pwa-close{background:transparent;color:#fff;padding:6px 8px;font-size:16px;line-height:1}";
    var s = document.createElement("style");
    s.id = STYLE_ID; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }

  function bar() {
    var el = document.getElementById(BAR_ID);
    if (!el) {
      injectStyle();
      el = document.createElement("div");
      el.id = BAR_ID; el.className = "rh-pwa-bar"; el.hidden = true;
      el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    return el;
  }

  function show(kind, text, button) {
    var el = bar();
    el.className = "rh-pwa-bar " + kind;
    el.innerHTML = "";
    var span = document.createElement("span"); span.textContent = text; el.appendChild(span);
    if (button) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = button.label;
      b.addEventListener("click", button.onClick); el.appendChild(b);
    }
    if (kind === "update") {
      var x = document.createElement("button"); x.type = "button"; x.className = "rh-pwa-close"; x.setAttribute("aria-label", "Depois"); x.textContent = "×";
      x.addEventListener("click", hide); el.appendChild(x);
    }
    // Na área do colaborador há uma barra de abas fixa embaixo: o aviso fica logo acima dela.
    var tabbar = document.querySelector(".emp-tabbar");
    el.style.bottom = tabbar && tabbar.offsetHeight ? (tabbar.offsetHeight + 10) + "px" : "";
    el.hidden = false;
  }
  function hide() { var el = document.getElementById(BAR_ID); if (el) el.hidden = true; }

  // ---- Conexão ----
  // navigator.onLine sozinho engana (Wi-Fi sem internet, alguns iPhones). Por isso também
  // testamos de verdade com um HEAD leve, que o service worker não intercepta (não é GET).
  var isOffline = false;
  var pollTimer = null;
  function probe() {
    if (navigator.onLine === false) return Promise.resolve(false);
    var ctrl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 5000);
    return fetch("./manifest.webmanifest", { method: "HEAD", cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(t); return !!r; }, function () { clearTimeout(t); return false; });
  }
  function setOffline() {
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    isOffline = true;
    show("offline", "Sem internet. O app abre, mas para ver dados e marcar o ponto é preciso conexão.");
    if (!pollTimer) pollTimer = setInterval(function () { probe().then(function (up) { if (up) setOnline(); }); }, 15000);
  }
  function setOnline() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (!isOffline) return;
    isOffline = false;
    show("online", "Conexão restabelecida.");
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(function () { reconnectTimer = null; var el = document.getElementById(BAR_ID); if (el && el.classList.contains("online")) hide(); }, 3500);
  }
  window.addEventListener("offline", setOffline);
  window.addEventListener("online", function () { probe().then(function (up) { if (up) setOnline(); else setOffline(); }); });

  // Se o app ficou preso em "Carregando…" sem internet (ex.: primeira abertura offline), oferece tentar de novo.
  function watchStuckLoading() {
    setTimeout(function () {
      var card = document.querySelector(".auth-screen .auth-card");
      var p = card && card.querySelector("p.muted");
      if (!p || !/Carregando/.test(p.textContent || "")) return;
      if (!isOffline && navigator.onLine !== false) return;
      p.textContent = "Sem internet. Confira sua conexão para entrar no RH Città.";
      var b = document.createElement("button"); b.type = "button"; b.className = "btn btn-dark"; b.textContent = "Tentar de novo";
      b.style.marginTop = "12px"; b.addEventListener("click", function () { location.reload(); });
      p.parentNode.appendChild(b);
    }, 8000);
  }

  // ---- Service worker ----
  function warmCache(reg) {
    var sw = navigator.serviceWorker.controller || (reg && reg.active);
    if (!sw || !window.performance || !performance.getEntriesByType) return;
    var urls = [location.href];
    performance.getEntriesByType("resource").forEach(function (e) { if (e && e.name) urls.push(e.name); });
    try { sw.postMessage({ type: "WARM_CACHE", urls: urls }); } catch (e) {}
  }

  function offerUpdate(worker) {
    if (!worker || !navigator.serviceWorker.controller) return; // primeira instalação não precisa de aviso
    show("update", "Nova versão do RH Città disponível.", {
      label: "Atualizar",
      onClick: function () { userAskedUpdate = true; hide(); worker.postMessage({ type: "SKIP_WAITING" }); }
    });
  }

  function register() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (userAskedUpdate) location.reload(); // só recarrega quando a pessoa pediu
    });
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).then(function (reg) {
      if (reg.waiting) offerUpdate(reg.waiting);
      reg.addEventListener("updatefound", function () {
        var nw = reg.installing; if (!nw) return;
        nw.addEventListener("statechange", function () { if (nw.state === "installed") offerUpdate(nw); });
      });
      navigator.serviceWorker.ready.then(function (r) { setTimeout(function () { warmCache(r); }, 3000); });
      // Confere se há versão nova ao voltar para o app (ex.: abriu pela tela inicial no dia seguinte).
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") reg.update().catch(function () {}); });
    }).catch(function (err) { console.warn("RH Città - service worker não registrado:", err && err.message || err); });
  }

  function start() {
    probe().then(function (up) { if (!up) setOffline(); });
    watchStuckLoading();
    register();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
