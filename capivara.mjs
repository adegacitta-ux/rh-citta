// Capivara do Città — mascote original desenhado em SVG (sem imagens externas).
// O mesmo personagem (rosto, proporções e cores) em todos os níveis; cada nível só
// acrescenta acessórios: 1 Filhote (folhinha), 2 Aprendiz (avental Città),
// 3 Parceiro (lenço + broche de estrela), 4 Lenda do Boteco (coroa e detalhes dourados),
// 5 Ícone do Città (capa bordô com borda dourada, coroa com pedra e auréola).

const FUR = "#a8774f";
const FUR_DARK = "#8a5a3a";
const BELLY = "#cf9f72";
const SNOUT = "#94623f";
const BORDO = "#713c36";
const GOLD = "#d4a94f";
const GOLD_LIGHT = "#f2d58a";

function face(confident, sad) {
  return `
  <g class="cap-face">
    <ellipse cx="74" cy="58" rx="7.5" ry="6" fill="${FUR_DARK}"/><ellipse cx="74" cy="59" rx="4.5" ry="3.5" fill="#e9b7a0"/>
    <ellipse cx="126" cy="58" rx="7.5" ry="6" fill="${FUR_DARK}"/><ellipse cx="126" cy="59" rx="4.5" ry="3.5" fill="#e9b7a0"/>
    <rect x="58" y="54" width="84" height="64" rx="28" fill="${FUR}"/>
    <rect x="68" y="86" width="64" height="34" rx="17" fill="${SNOUT}"/>
    <ellipse cx="90" cy="98" rx="4" ry="2.6" fill="#3b241a"/><ellipse cx="110" cy="98" rx="4" ry="2.6" fill="#3b241a"/>
    <path d="${sad ? "M91 114 q9 -8 18 0" : "M92 109 q8 6 16 0"}" fill="none" stroke="#3b241a" stroke-width="2.6" stroke-linecap="round"/>
    <g class="cap-eyes">
      <ellipse cx="84" cy="78" rx="5.2" ry="6" fill="#2a1a12"/><circle cx="85.8" cy="75.8" r="1.9" fill="#fff"/>
      <ellipse cx="116" cy="78" rx="5.2" ry="6" fill="#2a1a12"/><circle cx="117.8" cy="75.8" r="1.9" fill="#fff"/>
    </g>
    ${sad ? `<g class="cap-sad"><path d="M75 71 l13 -6" stroke="${FUR_DARK}" stroke-width="3" stroke-linecap="round"/><path d="M125 71 l-13 -6" stroke="${FUR_DARK}" stroke-width="3" stroke-linecap="round"/><path d="M80 86 q-5 8 0 10 q5 -2 0 -10z" fill="#7cc4ea" stroke="#4d9cc7" stroke-width=".8"/></g>` : confident ? `<path d="M77 68 l12 2" stroke="${FUR_DARK}" stroke-width="2.6" stroke-linecap="round"/><path d="M123 68 l-12 2" stroke="${FUR_DARK}" stroke-width="2.6" stroke-linecap="round"/>` : ""}
    <ellipse cx="73" cy="92" rx="6" ry="3.6" fill="#f0a08f" opacity=".55"/><ellipse cx="127" cy="92" rx="6" ry="3.6" fill="#f0a08f" opacity=".55"/>
  </g>`;
}

function body() {
  return `
  <ellipse cx="100" cy="186" rx="52" ry="8" fill="#000" opacity=".10"/>
  <ellipse cx="100" cy="148" rx="50" ry="40" fill="${FUR}"/>
  <ellipse cx="100" cy="156" rx="32" ry="27" fill="${BELLY}"/>
  <ellipse cx="72" cy="182" rx="14" ry="7" fill="${FUR_DARK}"/><ellipse cx="128" cy="182" rx="14" ry="7" fill="${FUR_DARK}"/>
  <ellipse cx="56" cy="148" rx="9" ry="16" fill="${FUR_DARK}" transform="rotate(18 56 148)"/>
  <ellipse cx="144" cy="148" rx="9" ry="16" fill="${FUR_DARK}" transform="rotate(-18 144 148)"/>`;
}

function apron(trim) {
  return `
  <path d="M74 128 h52 l6 50 q-32 10 -64 0 z" fill="${BORDO}"/>
  ${trim ? `<path d="M74 128 h52 l6 50 q-32 10 -64 0 z" fill="none" stroke="${GOLD}" stroke-width="2.4"/>` : ""}
  <path d="M74 130 q-10 -14 -4 -22 M126 130 q10 -14 4 -22" fill="none" stroke="${BORDO}" stroke-width="3"/>
  <rect x="88" y="146" width="24" height="18" rx="5" fill="#5e2f2a"/>
  <text x="100" y="160" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-size="14" font-weight="700" fill="${GOLD}">C</text>`;
}

function scarfAndPin() {
  return `
  <path d="M70 120 q30 14 60 0 l-4 10 q-26 12 -52 0 z" fill="${GOLD}"/>
  <path d="M120 126 l10 16 l-9 -2 z" fill="${GOLD}"/>
  <g transform="translate(116 140)"><path d="M0 -7 l2.1 4.4 4.8 .6 -3.5 3.3 .9 4.8 -4.3 -2.4 -4.3 2.4 .9 -4.8 -3.5 -3.3 4.8 -.6z" fill="${GOLD_LIGHT}" stroke="${GOLD}" stroke-width="1"/></g>`;
}

function crown() {
  return `
  <g class="cap-crown">
    <path d="M80 54 l6 -20 l10 12 l4 -16 l4 16 l10 -12 l6 20 z" fill="${GOLD}" stroke="#b58a33" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="100" cy="30" r="3.2" fill="${GOLD_LIGHT}"/><circle cx="86" cy="34" r="2.4" fill="${GOLD_LIGHT}"/><circle cx="114" cy="34" r="2.4" fill="${GOLD_LIGHT}"/>
    <rect x="82" y="50" width="36" height="5" rx="2" fill="#b58a33"/>
  </g>`;
}

function sprout() {
  return `
  <g class="cap-sprout">
    <path d="M100 56 q-2 -12 2 -20" fill="none" stroke="#4f8a3a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M102 40 q10 -10 18 -4 q-8 10 -18 4z" fill="#7cc25a"/>
    <path d="M101 44 q-10 -8 -16 -2 q8 8 16 2z" fill="#6ab04c"/>
  </g>`;
}

function sparkles() {
  return `
  <g class="cap-sparkles" fill="${GOLD}">
    <path d="M30 70 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z"/>
    <path d="M168 96 l2.4 5.6 5.6 2.4 -5.6 2.4 -2.4 5.6 -2.4 -5.6 -5.6 -2.4 5.6 -2.4z"/>
    <path d="M160 40 l2 4.6 4.6 2 -4.6 2 -2 4.6 -2 -4.6 -4.6 -2 4.6 -2z"/>
  </g>`;
}

function cape() {
  return `
  <g class="cap-cape">
    <path d="M60 116 q40 -16 80 0 l34 66 q-74 16 -148 0 z" fill="${BORDO}"/>
    <path d="M26 182 q74 16 148 0" fill="none" stroke="${GOLD}" stroke-width="3.2"/>
    <path d="M60 116 l-34 66 M140 116 l34 66" fill="none" stroke="${GOLD}" stroke-width="2.4"/>
  </g>`;
}

function halo() {
  return `<circle class="cap-halo" cx="100" cy="104" r="92" fill="${GOLD_LIGHT}" opacity=".35"/>`;
}

function crownGem() {
  return `<path class="cap-gem" d="M100 40 l4 6 -4 6 -4 -6z" fill="${BORDO}" stroke="${GOLD_LIGHT}" stroke-width="1"/>`;
}

export const CAPIVARA_LEVEL_TEXT = {
  1: "Pequena e curiosa, começando a aprender.",
  2: "Já veste o avental do Città.",
  3: "Confiante, com lenço e estrela de dedicação.",
  4: "Lenda do Boteco: coroa e detalhes dourados.",
  5: "Ícone do Città: capa bordô, coroa com pedra e brilho próprio.",
};
export const CAPIVARA_MAX_LEVEL = 5;

// SVG do mascote no nível (1–5). sad: rosto triste (depois de uma penalidade). size em px; title acessível opcional.
export function capivaraSVG(level = 1, { size = 120, title = "", sad = false } = {}) {
  const lv = Math.min(CAPIVARA_MAX_LEVEL, Math.max(1, Math.round(Number(level)) || 1));
  const scale = lv === 1 ? 0.84 : 1;
  const parts = [
    lv === 5 ? halo() : "",
    lv >= 4 ? sparkles() : "",
    `<g transform="translate(${100 - 100 * scale} ${200 - 200 * scale}) scale(${scale})">`,
    lv === 5 ? cape() : "",
    body(),
    lv >= 2 ? apron(lv >= 4) : "",
    lv >= 3 ? scarfAndPin() : "",
    face(lv >= 3, sad),
    lv === 1 ? sprout() : "",
    lv >= 4 ? crown() : "",
    lv === 5 ? crownGem() : "",
    "</g>",
  ];
  const label = title || "Capivara nível " + lv;
  return `<svg class="capivara capivara-l${lv}" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="${label.replace(/"/g, "&quot;")}">${parts.join("")}</svg>`;
}
