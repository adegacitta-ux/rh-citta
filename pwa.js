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
      + ".rh-pwa-bar .rh-pwa-close{background:transparent;color:#fff;padding:6px 8px;font-size:16px;line-height:1}"
      + ".rh-pwa-bar.install{background:#713C36}.rh-pwa-bar.install img{width:34px;height:34px;border-radius:8px;flex:0 0 auto;box-shadow:0 0 0 1px #D8B87880}"
      + ".rh-pwa-sheet{position:fixed;inset:0;z-index:10000;background:#0008;display:flex;align-items:flex-end;justify-content:center}"
      + ".rh-pwa-sheet>div{width:min(520px,100%);background:#F7F6F2;color:#24241f;border-radius:16px 16px 0 0;padding:22px 20px max(22px,env(safe-area-inset-bottom));font:14px/1.5 'DM Sans',Arial,sans-serif}"
      + ".rh-pwa-sheet h2{margin:0 0 12px;font:600 19px 'Playfair Display',Georgia,serif;color:#713C36}.rh-pwa-sheet ol{margin:0 0 14px;padding-left:22px}.rh-pwa-sheet li{margin:7px 0}"
      + ".rh-pwa-sheet small{display:block;color:#77776f;margin-bottom:14px}.rh-pwa-sheet button{width:100%;border:0;border-radius:9px;padding:13px;font:600 15px 'DM Sans',Arial,sans-serif;background:#713C36;color:#fff}"
      + ".rh-pwa-share{display:inline-block;vertical-align:-3px;width:18px;height:18px}";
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
    if (kind === "install") { var img = document.createElement("img"); img.src = "./icons/icon-192.png"; img.alt = ""; el.appendChild(img); }
    var span = document.createElement("span"); span.textContent = text; el.appendChild(span);
    if (button) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = button.label;
      b.addEventListener("click", button.onClick); el.appendChild(b);
    }
    if (kind === "update" || kind === "install") {
      var x = document.createElement("button"); x.type = "button"; x.className = "rh-pwa-close"; x.setAttribute("aria-label", "Depois"); x.textContent = "×";
      x.addEventListener("click", function () { hide(); if (kind === "install") dismissInstall(); }); el.appendChild(x);
    }
    // Na área do colaborador há uma barra de abas fixa embaixo: o aviso fica logo acima dela.
    var tabbar = document.querySelector(".emp-tabbar");
    el.style.bottom = tabbar && tabbar.offsetHeight ? (tabbar.offsetHeight + 10) + "px" : "";
    el.hidden = false;
  }
  function hide() {
    var el = document.getElementById(BAR_ID); if (!el) return;
    var wasStatus = !el.hidden && !el.classList.contains("install");
    el.hidden = true;
    // Se um aviso (versão nova, conexão) estava na frente, o convite de instalar ganha a vez depois.
    if (wasStatus) setTimeout(function () { if (typeof offerInstall === "function") offerInstall(); }, 1500);
  }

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
    reconnectTimer = setTimeout(function () { reconnectTimer = null; var el = document.getElementById(BAR_ID); if (el && el.classList.contains("online")) { hide(); offerInstall(); } }, 3500);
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

  // ---- Botão "Instalar app" ----
  // Android/Chrome (e Edge/Chrome no computador): usa o pedido de instalação do próprio navegador.
  // iPhone/iPad: o Safari não tem botão de instalar; o botão abre o passo a passo.
  // Não aparece quando o app já está instalado/aberto pela tela inicial.
  var DISMISS_KEY = "rhCittaInstallDismissedAt";
  var DISMISS_DAYS = 7;
  var deferredPrompt = null;
  function isStandalone() {
    try { if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true; } catch (e) {}
    return window.navigator.standalone === true;
  }
  function isIOS() {
    var ua = navigator.userAgent || "";
    return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function recentlyDismissed() {
    try { var t = Number(localStorage.getItem(DISMISS_KEY) || 0); return t && (Date.now() - t) < DISMISS_DAYS * 864e5; } catch (e) { return false; }
  }
  function dismissInstall() { try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {} }
  function statusBarVisible() {
    var el = document.getElementById(BAR_ID);
    return el && !el.hidden && !el.classList.contains("install");
  }
  // Só em celular/tablet: no computador o convite não aparece (pedido do Ronan, 11/12).
  function isMobileDevice() {
    if (isIOS()) return true;
    var ua = navigator.userAgent || "";
    if (/Android|Mobi|iPhone|iPad|iPod/i.test(ua)) return true;
    try { if (navigator.userAgentData && navigator.userAgentData.mobile) return true; } catch (e) {}
    return false;
  }
  // iPhone/iPad: convite desligado em 12/12 (login do Google com tela preta no app da tela inicial).
  // Religado em 20/12 só no domínio próprio: ali o login usa o mesmo domínio (/__/auth do Hosting)
  // e o Ronan testou no iPhone. Em outros endereços (web.app, github.io) o iPhone segue sem convite.
  var IOS_INSTALL_HOST = "rh.cittaboteco.com.br";
  function iosInstallAllowed() { return String(location.hostname || "").toLowerCase() === IOS_INSTALL_HOST; }
  //
  // Android sem pedido do navegador (20/12): o Samsung Internet (navegador padrão dos Galaxy) não
  // dispara beforeinstallprompt, e janelas do Chrome abertas por outro app também não. Nesses casos,
  // depois de alguns segundos, o convite aparece igual e o botão abre o passo a passo pelo menu.
  var androidHelpReady = false;
  var ANDROID_HELP_DELAY_MS = 6000;
  function isAndroid() { return /Android/i.test(navigator.userAgent || ""); }
  function isSamsungBrowser() { return /SamsungBrowser/i.test(navigator.userAgent || ""); }
  function canInstall() {
    if (isStandalone() || !isMobileDevice()) return false;
    if (isIOS()) return iosInstallAllowed();
    return !!deferredPrompt || (androidHelpReady && isAndroid());
  }
  function offerInstall() {
    if (!canInstall() || recentlyDismissed() || statusBarVisible()) return;
    show("install", "Instale o RH Città no celular e abra direto pela tela inicial.", { label: "Instalar app", onClick: installApp });
  }
  function installApp() {
    if (isIOS()) { showIOSHelp(); return; }
    if (deferredPrompt) {
      var p = deferredPrompt; deferredPrompt = null; hide();
      p.prompt();
      (p.userChoice || Promise.resolve({})).then(function (choice) { if (choice && choice.outcome === "dismissed") dismissInstall(); });
      return;
    }
    if (isAndroid()) showAndroidHelp();
  }
  function showAndroidHelp() {
    var old = document.getElementById("rhPwaSheet"); if (old) old.remove();
    injectStyle();
    var inApp = /FBAN|FBAV|Instagram|Line\/|WhatsApp|; wv\)/i.test(navigator.userAgent || "");
    var steps = isSamsungBrowser()
      ? '<li>Toque no menu <b>☰</b> no canto de baixo da tela.</li>'
        + '<li>Toque em <b>Adicionar página a</b> e depois em <b>Tela inicial</b>.</li>'
        + '<li>Toque em <b>Adicionar</b>. Depois abra pelo ícone <b>RH Città</b>.</li>'
      : '<li>Toque no menu <b>⋮</b> no canto de cima do Chrome.</li>'
        + '<li>Toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).</li>'
        + '<li>Confirme em <b>Instalar</b>. Depois abra pelo ícone <b>RH Città</b>.</li>';
    var sheet = document.createElement("div");
    sheet.id = "rhPwaSheet"; sheet.className = "rh-pwa-sheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    sheet.innerHTML = '<div><h2>Instalar no celular</h2>'
      + '<small>' + (inApp
        ? 'Primeiro abra este link no <b>Chrome</b> (menu ⋮ › Abrir no Chrome).'
        : 'Se a opção não aparecer no menu, o app já está instalado: procure o ícone RH Città.') + '</small>'
      + '<ol>' + steps + '</ol>'
      + '<button type="button">Entendi</button></div>';
    sheet.addEventListener("click", function (e) { if (e.target === sheet || e.target.tagName === "BUTTON") { sheet.remove(); hide(); dismissInstall(); } });
    document.body.appendChild(sheet);
  }
  function showIOSHelp() {
    var old = document.getElementById("rhPwaSheet"); if (old) old.remove();
    injectStyle();
    var share = '<svg class="rh-pwa-share" viewBox="0 0 24 24" fill="none" stroke="#0a72ef" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
    var inApp = /FBAN|FBAV|Instagram|Line\/|WhatsApp/i.test(navigator.userAgent || "");
    var sheet = document.createElement("div");
    sheet.id = "rhPwaSheet"; sheet.className = "rh-pwa-sheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    sheet.innerHTML = '<div><h2>Instalar no iPhone</h2>'
      + (inApp ? '<small>Primeiro abra este link no <b>Safari</b> (menu ••• › Abrir no navegador).</small>' : '')
      + '<ol><li>Toque em <b>Compartilhar</b> ' + share + ' na barra do Safari.</li>'
      + '<li>Role e toque em <b>Adicionar à Tela de Início</b>.</li>'
      + '<li>Toque em <b>Adicionar</b>. Depois abra pelo ícone <b>RH Città</b> e entre com o Google.</li></ol>'
      + '<button type="button">Entendi</button></div>';
    sheet.addEventListener("click", function (e) { if (e.target === sheet || e.target.tagName === "BUTTON") { sheet.remove(); hide(); dismissInstall(); } });
    document.body.appendChild(sheet);
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); // guarda o pedido para o nosso botão
    deferredPrompt = e;
    offerInstall();
  });
  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    show("online", "RH Città instalado. Abra pelo ícone na tela inicial.");
    setTimeout(function () { var el = document.getElementById(BAR_ID); if (el && el.classList.contains("online")) hide(); }, 5000);
  });
  // Opção fixa "Instalar app" no menu Mais do colaborador: aparece mesmo se o convite foi fechado (×).
  function menuCanInstall() {
    if (isStandalone() || !isMobileDevice()) return false;
    if (isIOS()) return iosInstallAllowed();
    return !!deferredPrompt || isAndroid();
  }
  window.rhCittaCanInstallApp = menuCanInstall;
  window.rhCittaInstallApp = function () { if (menuCanInstall()) installApp(); };

  // ---- Service worker ----
  function warmCache(reg) {
    var sw = navigator.serviceWorker.controller || (reg && reg.active);
    if (!sw || !window.performance || !performance.getEntriesByType) return;
    var urls = [location.href];
    performance.getEntriesByType("resource").forEach(function (e) { if (e && e.name) urls.push(e.name); });
    try { sw.postMessage({ type: "WARM_CACHE", urls: urls, complete: true }); } catch (e) {}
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
    probe().then(function (up) {
      if (!up) { setOffline(); return; }
      setTimeout(offerInstall, 2500);
      setTimeout(function () { androidHelpReady = true; offerInstall(); }, ANDROID_HELP_DELAY_MS);
    });
    watchStuckLoading();
    register();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
