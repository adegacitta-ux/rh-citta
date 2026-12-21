// Marca do Città nas telas do RH (só apresentação).
// Arte de origem: citta-logo.webp do repositório citta-portal (1892×1892, fundo transparente).
// - Logo completo (taça + "CITTÀ BOTECO DE VINHOS"): telas de entrada (login, cadastro, aguardando…).
// - Só o símbolo da taça (sem texto, que some em tamanho pequeno): menu da gestão e topo do colaborador.
// Para trocar a arte, gere de novo os arquivos de marca/ e mude a versão em MARCA_V (o cache de
// imagens do navegador e do service worker usa o endereço com ?v=).
export const MARCA_V = "20261221-logo1";

const src = (file) => `./marca/${file}?v=${MARCA_V}`;

// Símbolo da taça. decorativo=true quando o nome "Città" já está escrito ao lado (alt vazio).
export function brandSymbolHtml({ className = "brand-symbol", decorative = true } = {}) {
  const alt = decorative ? "" : "Città";
  return `<img class="${className}" src="${src("citta-simbolo-60.webp")}" srcset="${src("citta-simbolo-60.webp")} 1x, ${src("citta-simbolo-120.webp")} 2x" width="60" height="44" alt="${alt}" decoding="async">`;
}

// Logo completo, para as telas de entrada.
export function brandLogoHtml({ className = "brand-logo" } = {}) {
  return `<img class="${className}" src="${src("citta-logo-112.webp")}" srcset="${src("citta-logo-112.webp")} 1x, ${src("citta-logo-224.webp")} 2x" width="112" height="110" alt="Città Boteco de Vinhos">`;
}

// Cabeçalho das telas de entrada (antes: quadrado "C" + "CITTÀ / GESTÃO DE PESSOAS").
export function authBrandHtml() {
  return `<div class="auth-brand auth-brand-logo">${brandLogoHtml()}<small>GESTÃO DE PESSOAS</small></div>`;
}

// Marca do menu lateral da gestão: símbolo + "CITTÀ / GESTÃO DE PESSOAS".
export function sidebarBrandInnerHtml() {
  return `<span class="brand-mark brand-mark-img">${brandSymbolHtml()}</span><span><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></span>`;
}
