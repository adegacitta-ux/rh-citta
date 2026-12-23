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

// ===== Peças de armadura (Academia, 23/12/2026) =====
// Quem ganha cada peça: capivara-pecas.mjs. Lendária = tudo dourado, com elmo e peitoral.
// Camadas: capa atrás > corpo > peitoral > nó da capa > rosto > elmo > escudo > espada.
const METAL = {
  aco: { base: "#c3cad1", luz: "#eef2f5", som: "#8d98a3", linha: "#59636e" },
  ouro: { base: "#e0b04a", luz: "#fbe6a6", som: "#b58a33", linha: "#7a5518" },
};
function pecaCapa(gold) {
  const hem = gold ? GOLD : "#f3e6d6";
  const xs = [38, 58, 79, 100, 121, 142, 162];
  return `<g class="rpg-capa">
    <path d="M64 114 q36 -12 72 0 q22 30 42 64 q-10 8 -19 3 q-10 9 -20 4 q-39 8 -78 0 q-10 5 -20 -4 q-9 5 -19 -3 q20 -34 42 -64z" fill="${BORDO}" stroke="#4a2420" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M58 128 q-14 24 -24 48 M142 128 q14 24 24 48" fill="none" stroke="#5a2d28" stroke-width="3" stroke-linecap="round"/>
    <path d="M29 169 q71 15 142 0" fill="none" stroke="${hem}" stroke-width="${gold ? 5 : 3.4}"/>
    ${gold ? "" : `<path d="M34 161 q66 13 132 0" fill="none" stroke="${hem}" stroke-width="1.5"/><g stroke="${hem}" stroke-width="1.5">${xs.map((x) => `<path d="M${x} ${158 + (x > 60 && x < 140 ? 5 : 2)} v16"/>`).join("")}</g>`}
  </g>`;
}

function pecaNo(gold) {
  const f = gold ? "#8a463e" : BORDO, hem = gold ? GOLD : "#f3e6d6";
  return `<g class="rpg-no" stroke="#4a2420" stroke-width="1.8" stroke-linejoin="round">
    <path d="M62 113 q38 18 76 0 l-3 12 q-35 13 -70 0z" fill="${f}"/>
    <path d="M97 124 l-17 21 l15 1 l8 -19z M103 124 l17 21 l-15 1 l-8 -19z" fill="${f}"/>
    <path d="M83 141.5 l13 .8 M117 141.5 l-13 .8" stroke="${hem}" stroke-width="2"/>
    ${gold ? `<circle cx="100" cy="125" r="7.5" fill="${GOLD}" stroke="#7a5518"/><circle cx="100" cy="125" r="3.4" fill="#b3283f" stroke="none"/>` : `<rect x="92" y="118" width="16" height="13" rx="5" fill="#85483f"/>`}
  </g>`;
}

function pecaElmo(gold) {
  const m = gold ? METAL.ouro : METAL.aco;
  const holes = [[100, 27], [86, 31], [114, 31], [75, 41], [91, 41], [109, 41], [125, 41], [69, 52], [84, 52], [100, 52], [116, 52], [131, 52]];
  return `<g class="rpg-elmo">
    ${gold ? `<path d="M86 17 l-4 -21 l11 10 l7 -16 l7 16 l11 -10 l-4 21z" fill="${m.luz}" stroke="${m.linha}" stroke-width="2.2" stroke-linejoin="round"/><path d="M100 1 l4 6 -4 6 -4 -6z" fill="#b3283f"/>`
      : `<path d="M100 15 q-3 -9 1 -17" fill="none" stroke="#3c7330" stroke-width="2.6" stroke-linecap="round"/><path d="M101 5 q5 -15 21 -11 q-3 14 -21 11z" fill="#6ab04c" stroke="#3c7330" stroke-width="1.5"/><path d="M100 7 q-7 -13 -21 -7 q6 12 21 7z" fill="#7cc25a" stroke="#3c7330" stroke-width="1.5"/>`}
    <path d="M59 55 q-20 -2 -17 -16 q2 -10 17 -5 M141 55 q20 -2 17 -16 q-2 -10 -17 -5" fill="none" stroke="${m.linha}" stroke-width="8.5" stroke-linecap="round"/>
    <path d="M59 55 q-20 -2 -17 -16 q2 -10 17 -5 M141 55 q20 -2 17 -16 q-2 -10 -17 -5" fill="none" stroke="${m.base}" stroke-width="4.6" stroke-linecap="round"/>
    <rect x="83" y="12" width="34" height="9" rx="3" fill="${m.som}" stroke="${m.linha}" stroke-width="2"/>
    <path d="M56 62 q0 -45 44 -45 q44 0 44 45z" fill="${m.base}" stroke="${m.linha}" stroke-width="2.4"/>
    <path d="M122 23 q19 10 19 37 h-14 q3 -22 -5 -37z" fill="${m.som}" opacity=".55"/>
    <path d="M63 51 q4 -21 21 -27" fill="none" stroke="${m.luz}" stroke-width="4.5" stroke-linecap="round"/>
    <g fill="${m.linha}">${holes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5"/>`).join("")}</g>
    <rect x="50" y="58" width="100" height="9" rx="4.5" fill="${m.luz}" stroke="${m.linha}" stroke-width="2.2"/>
  </g>`;
}

function pecaEscudo(gold) {
  const m = gold ? METAL.ouro : METAL.aco;
  return `<g class="rpg-escudo" transform="translate(41 150)">
    <circle r="33" fill="${m.som}" stroke="${m.linha}" stroke-width="2.6"/>
    <circle r="28" fill="${m.base}"/><circle r="19" fill="none" stroke="${m.som}" stroke-width="2"/>
    <path d="M-22 -9 a24 24 0 0 1 14 -14" fill="none" stroke="${m.luz}" stroke-width="5" stroke-linecap="round"/>
    <path d="M23 7 a24 24 0 0 1 -9 12" fill="none" stroke="${m.luz}" stroke-width="3" stroke-linecap="round"/>
    ${[0, 60, 120, 180, 240, 300].map((a) => `<circle cx="${(30.5 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(30.5 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="1.7" fill="${m.luz}"/>`).join("")}
    <circle r="11" fill="${gold ? BORDO : "#33291f"}" stroke="${gold ? m.linha : "#1c150f"}" stroke-width="2"/>
    ${gold ? `<text y="5.5" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-size="15" font-weight="700" fill="${GOLD_LIGHT}">C</text>` : `<path d="M-5 -3 a6 6 0 0 1 5 -3.5" fill="none" stroke="#8b7a69" stroke-width="2.4" stroke-linecap="round"/>`}
  </g>`;
}

// Lâmina = rosca do saca-rolhas: metades de trás escuras, da frente claras.
function rosca(m) {
  const back = [], front = [], turns = 5, y0 = -31, len = 68, n = 24;
  for (let h = 0; h < turns * 2; h++) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = (h + i / n) / (turns * 2), a = 9.5 * (t > .82 ? Math.max(0, (1 - t) / .18) : 1);
      pts.push(`${(a * Math.cos((h + i / n) * Math.PI)).toFixed(2)} ${(y0 - len * t).toFixed(2)}`);
    }
    (h % 2 ? front : back).push("M" + pts.join("L"));
  }
  const s = (d, c, w) => `<path d="${d.join("")}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return s(back, m.linha, 7) + s(back, m.som, 3.6) + s(front, m.linha, 8) + s(front, m.base, 4.8) + `<g transform="translate(-.6 -1)">${s(front, m.luz, 1.5)}</g><path d="M-4 ${y0 - len + 3} L1.5 ${y0 - len - 17} L4.5 ${y0 - len + 3}z" fill="${m.base}" stroke="${m.linha}" stroke-width="2" stroke-linejoin="round"/>`;
}

function pecaEspada(gold, paw = true) {
  const m = gold ? METAL.ouro : METAL.aco, w = gold ? "#8a463e" : "#a86a35", wl = gold ? "#4a2420" : "#5f3817";
  return `<g class="rpg-espada" transform="translate(157 148) rotate(13)">
    ${rosca(m)}
    <rect x="-3.5" y="-34" width="7" height="17" fill="${m.base}" stroke="${m.linha}" stroke-width="2"/>
    <rect x="-4" y="-12" width="8" height="28" rx="3" fill="${wl}"/>
    <path d="M-23 -20 q5 -4 12 -1 q11 -4 22 0 q7 -3 12 1 q3 5 0 10 q-5 4 -12 1 q-11 4 -22 0 q-7 3 -12 -1 q-3 -5 0 -10z" fill="${w}" stroke="${wl}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M-18 -17 h30" stroke="#fff" opacity=".35" stroke-width="2.2" stroke-linecap="round"/>
    <rect x="-7" y="14" width="14" height="15" rx="2.5" fill="#dcb98a" stroke="#8c6a40" stroke-width="1.8"/><path d="M-3 18 h2 M2 22 h2 M-2 25 h2" stroke="#8c6a40" stroke-width="1.5" stroke-linecap="round"/>
    ${paw ? `<ellipse cx="0" cy="3" rx="11" ry="9" fill="${FUR_DARK}" stroke="#6b432a" stroke-width="1.6"/><path d="M-4 -3 v7 M1 -4 v8 M6 -2 v5" stroke="#6b432a" stroke-width="1.5" stroke-linecap="round"/>` : ""}
  </g>`;
}

function pecaPeitoral() {
  const m = METAL.ouro;
  return `<g class="rpg-peitoral" stroke="${m.linha}" stroke-width="2.2" stroke-linejoin="round">
    <path d="M64 121 q36 14 72 0 q10 22 1 46 q-37 17 -74 0 q-9 -24 1 -46z" fill="${m.base}"/>
    <path d="M100 128 v47" stroke="${m.som}" stroke-width="2"/><path d="M61 158 q39 15 78 0 M66 167 q34 13 68 0" fill="none" stroke="${m.som}"/>
    <path d="M70 131 q-4 12 -2 22" fill="none" stroke="${m.luz}" stroke-width="4" stroke-linecap="round"/>
    <path d="M58 180 q0 -9 14 -9 q14 0 15 10 q-14 7 -29 -1z M142 180 q0 -9 -14 -9 q-14 0 -15 10 q14 7 29 -1z" fill="${m.base}"/>
    <path d="M71 119 q-21 -7 -29 14 q13 8 27 2z M129 119 q21 -7 29 14 q-13 8 -27 2z" fill="${m.luz}"/>
  </g>`;
}

function brilhos() {
  return `<g fill="${GOLD_LIGHT}"><path d="M14 74 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z"/><path d="M26 18 l3 6.5 6.5 3 -6.5 3 -3 6.5 -3 -6.5 -6.5 -3 6.5 -3z"/><path d="M201 104 l3 6.5 6.5 3 -6.5 3 -3 6.5 -3 -6.5 -6.5 -3 6.5 -3z"/></g>`;
}

// Só a peça (a capa vai vestida: solta, parece uma saia) (cartão "Armadura" e tela de aula aprovada).
export function pecaSVG(id, { size = 72, title = "" } = {}) {
  const art = {
    escudo: ["3 112 76 76", () => pecaEscudo(false)],
    espada: ["96 31 150 150", () => pecaEspada(false, false)],
    capa: ["20 38 160 160", () => pecaCapa(false) + body() + pecaNo(false) + face(true, false)],
    elmo: ["33 -27 134 134", () => pecaElmo(false)],
    lendaria: ["33 -27 134 134", () => pecaElmo(true)],
  }[id];
  if (!art) return "";
  const a11y = title ? `role="img" aria-label="${title.replace(/"/g, "&quot;")}"` : 'aria-hidden="true"';
  return `<svg class="capivara-peca" viewBox="${art[0]}" width="${size}" height="${size}" ${a11y}>${art[1]()}</svg>`;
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
// gear: peças ganhas na Academia ({ escudo, espada, capa, elmo, lendaria }); sem peças, o desenho é o de sempre.
export function capivaraSVG(level = 1, { size = 120, title = "", sad = false, gear = null } = {}) {
  const lv = Math.min(CAPIVARA_MAX_LEVEL, Math.max(1, Math.round(Number(level)) || 1));
  const scale = lv === 1 ? 0.84 : 1;
  const gold = !!gear?.lendaria;
  const has = { capa: gold || !!gear?.capa, escudo: gold || !!gear?.escudo, espada: gold || !!gear?.espada, elmo: gold || !!gear?.elmo };
  const armed = has.capa || has.escudo || has.espada || has.elmo;
  const parts = [
    lv === 5 ? halo() : "",
    gold ? brilhos() : lv >= 4 ? sparkles() : "",
    `<g transform="translate(${100 - 100 * scale} ${200 - 200 * scale}) scale(${scale})">`,
    has.capa ? pecaCapa(gold) : lv === 5 ? cape() : "",
    body(),
    gold ? pecaPeitoral() : lv >= 2 ? apron(lv >= 4) : "",
    lv >= 3 && !has.capa ? scarfAndPin() : "",
    has.capa ? pecaNo(gold) : "",
    face(lv >= 3 || armed, sad),
    lv === 1 && !has.elmo ? sprout() : "",
    has.elmo ? pecaElmo(gold) : (lv >= 4 ? crown() : "") + (lv === 5 ? crownGem() : ""),
    has.escudo ? pecaEscudo(gold) : "",
    has.espada ? pecaEspada(gold) : "",
    "</g>",
  ];
  const label = title || "Capivara nível " + lv;
  // Com peças o quadro abre um pouco, para caber a espada, o escudo e o elmo.
  return `<svg class="capivara capivara-l${lv}" viewBox="${armed ? "-14 -24 226 226" : "0 0 200 200"}" width="${size}" height="${size}" role="img" aria-label="${label.replace(/"/g, "&quot;")}">${parts.join("")}</svg>`;
}
