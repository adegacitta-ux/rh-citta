/* RH Città - mudança de endereço para rh.cittaboteco.com.br.
 *
 * Só age quando a página é aberta no endereço antigo do GitHub Pages
 * (adegacitta-ux.github.io/rh-citta/). No domínio novo e em qualquer outro endereço não faz nada.
 *
 * - Páginas públicas (reservas, cadastro, privacidade) e o app aberto no navegador:
 *   vão direto para a mesma página no endereço novo.
 * - App instalado na tela inicial: NÃO redireciona (sair do app instalado abriria o navegador
 *   no meio do turno). Mostra um aviso fixo com o botão para abrir o endereço novo e reinstalar.
 *
 * Não mexe em login, dados nem ponto. Para desfazer, basta remover este script das páginas.
 */
(function (root) {
  "use strict";
  var OLD_HOST = "adegacitta-ux.github.io";
  var OLD_PREFIX = "/rh-citta";
  var NEW_ORIGIN = "https://rh.cittaboteco.com.br";

  // Endereço equivalente no domínio novo, ou null se a página não está no endereço antigo.
  function newAddressFor(loc) {
    if (!loc || String(loc.hostname || "").toLowerCase() !== OLD_HOST) return null;
    var path = String(loc.pathname || "");
    if (path !== OLD_PREFIX && path.indexOf(OLD_PREFIX + "/") !== 0) return null;
    var rest = path.slice(OLD_PREFIX.length) || "/";
    return NEW_ORIGIN + rest + (loc.search || "") + (loc.hash || "");
  }

  // "redirect" no navegador, "notice" no app instalado, null fora do endereço antigo.
  function actionFor(loc, installedApp) {
    if (!newAddressFor(loc)) return null;
    return installedApp ? "notice" : "redirect";
  }

  root.RHCittaNovoEndereco = { OLD_HOST: OLD_HOST, NEW_ORIGIN: NEW_ORIGIN, newAddressFor: newAddressFor, actionFor: actionFor };

  if (typeof window === "undefined" || typeof document === "undefined") return;

  function isInstalledApp() {
    try { if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true; } catch (e) {}
    return window.navigator && window.navigator.standalone === true;
  }

  var target = newAddressFor(window.location);
  var action = actionFor(window.location, isInstalledApp());
  if (action === "redirect") { window.location.replace(target); return; }
  if (action !== "notice") return;

  function showNotice() {
    if (document.getElementById("rhNovoEndereco")) return;
    var s = document.createElement("style");
    s.textContent = ".rh-novo-end{position:fixed;left:0;right:0;top:0;z-index:10001;background:#713C36;color:#fff;"
      + "padding:max(10px,env(safe-area-inset-top)) 14px 10px;font:500 13px/1.4 'DM Sans',Arial,sans-serif;"
      + "display:flex;align-items:center;gap:10px;box-shadow:0 4px 14px #0003}"
      + ".rh-novo-end span{flex:1}.rh-novo-end a{flex:0 0 auto;background:#D8B878;color:#24241f;border-radius:7px;"
      + "padding:8px 12px;font-weight:600;text-decoration:none}";
    document.head.appendChild(s);
    var bar = document.createElement("div");
    bar.id = "rhNovoEndereco"; bar.className = "rh-novo-end"; bar.setAttribute("role", "status");
    var msg = document.createElement("span");
    msg.textContent = "O RH mudou para rh.cittaboteco.com.br. Abra o endereço novo, entre de novo e instale o app outra vez.";
    var link = document.createElement("a");
    link.href = NEW_ORIGIN + "/"; link.target = "_blank"; link.rel = "noopener"; link.textContent = "Abrir";
    bar.appendChild(msg); bar.appendChild(link);
    document.body.appendChild(bar);
    // Empurra a página para baixo para o aviso não cobrir o topo do app.
    document.body.style.paddingTop = bar.offsetHeight + "px";
  }
  if (document.body) showNotice(); else document.addEventListener("DOMContentLoaded", showNotice);
})(typeof self !== "undefined" ? self : this);
