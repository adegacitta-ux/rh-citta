// Desenhos de "O primeiro dia" (Academia › Capivara Città): boteco, móveis e pessoas vistos de cima, em pixel art própria.
// A capivara é a mesma da cozinha; aqui ela só ganha o avental. Este módulo desenha tudo ao ser carregado: importar só quando o jogo abrir.
import { grid, layer, bake, LINE } from "./chefao-arte.mjs?v=20261224-dia1";
import { capy, barata, flip } from "./cozinha-arte.mjs?v=20261224-dia1";
export const T = 16, GOLD = "#f0c04e", WINE = "#8c1f45", GD = "#4f8a3a", F = "#a8774f", FD = "#825334", FL = "#c4946a";
const BO = "#a63446", GR = "#a8cf6a", GR2 = "#93bd58", GDD = "#33622c";
const make = (w, h, draw) => { const g = grid(w, h); draw(g); return bake(g); };

function garcom(dir, b, avental) { // roupa de trabalho: a armadura fica na adega
  const g = capy(dir, b);
  if (avental && dir === "lado") { g.rect(10, 15 - b, 5, 6, BO); g.rect(3, 17 - b, 7, 1, BO); g.rect(12, 16 - b, 2, 2, GOLD); }
  if (avental && dir === "baixo") { g.rect(6, 15 + b, 10, 6 - b, BO); g.rect(10, 17 + b, 2, 2, GOLD); }
  if (avental && dir === "cima") { g.rect(4, 17, 14, 1, BO); g.rect(9, 17, 3, 3, BO); }
  return bake(g);
}
const base = { fora: (g) => { g.rect(0, 0, T, T, GR); for (const [x, y] of [[3, 4], [11, 2], [7, 10], [13, 12]]) { g.px(x, y, GR2); g.px(x + 1, y + 1, GR2); g.px(x + 2, y, GR2); } } };
const tile = (zone, draw = () => {}) => make(T, T, (g) => { base[zone](g); draw(g); });
const leafBall = (g, c, d, l2) => { layer(g, (l) => { l.ell(7.5, 8, 6.5, 6.2, c); l.ell(9, 10.5, 5, 3.5, d, [c]); l.ell(5.5, 5, 2.6, 1.8, l2, [c]); }); };
Object.assign(base, { bar: (g) => { g.rect(0, 0, T, T, "#c9bca6"); g.rect(0, 0, T, 1, "#b3a68f"); g.rect(0, 0, 1, T, "#b3a68f"); g.rect(4, 5, 5, 1, "#d3c7b3"); g.rect(9, 11, 4, 1, "#bfb29b"); }, cozinha: (g) => { for (const [x, y] of [[0, 0], [8, 8], [8, 0], [0, 8]]) { g.rect(x, y, 8, 8, x === y ? "#fbeed2" : "#ecd3a6"); } } });
const wide = (h, draw) => make(32, h, draw);
const videira = (c, d, luz, uva, enxerto) => tile("fora", (g) => { layer(g, (l) => l.rect(7, 2, 2, 13, "#8a5a33")); layer(g, (l) => { l.ell(7.5, 5, 6.5, 4, c); l.ell(9, 6.5, 4, 2, d, [c]); l.ell(5, 4, 2.6, 1.4, luz, [c]); }); layer(g, (l) => { l.rect(3, 8, 4, 3, uva); l.rect(4, 11, 2, 1, uva); l.rect(10, 7, 3, 3, uva); }); if (enxerto) g.rect(6, 12, 4, 2, "#fff8e7"); });
export const ART = {
  fora: { ".": tile("fora"), ",": tile("fora", (g) => { for (const [x, y, c] of [[4, 5, "#fff"], [11, 10, "#f6a5b8"]]) { g.px(x, y - 1, c); g.px(x - 1, y, c); g.px(x + 1, y, c); g.px(x, y + 1, c); g.px(x, y, GOLD); } }),
    p: make(T, T, (g) => { g.rect(0, 0, T, T, "#ecd49a"); for (const [x, y] of [[3, 3], [10, 6], [5, 12], [13, 13]]) g.rect(x, y, 2, 1, "#cfb173"); }),
    "#": tile("fora", (g) => { leafBall(g, GD, GDD, "#79b553"); }), b: tile("fora", (g) => { leafBall(g, "#7cc25a", GD, "#c4ec97"); g.px(8, 8, "#fff"); g.px(5, 10, "#fff"); }),
    d: videira("#d9b84a", "#b08f35", "#f0dc8c", "#8c6a72"), e: videira(GD, GDD, "#79b553", "#b03a72", true),
    x: tile("fora", (g) => { layer(g, (l) => { l.rect(1, 7, 14, 8, "#b5713f"); for (const x of [3, 7, 11]) { l.rect(x, 3, 1, 4, "#8a5a33"); l.rect(x - 1, 1, 3, 2, "#7cc25a"); } }); g.rect(1, 10, 14, 1, "#8a5a33"); }) },
};
const mat = (z) => tile(z, (g) => { g.rect(0, 2, T, 14, "#a63446"); g.rect(0, 4, T, 1, GOLD); g.rect(0, 13, T, 1, GOLD); });
// Città de verdade: bloco de concreto, parede terracota e piso de porcelanato
const CONCRETO = make(T, T, (g) => { g.rect(0, 0, T, T, "#a9a69c"); for (const y of [0, 8]) { g.rect(0, y, T, 1, "#85827a"); g.rect(0, y + 1, T, 1, "#bfbcb2"); } g.rect(4, 0, 1, 8, "#85827a"); g.rect(12, 8, 1, 8, "#85827a"); g.rect(7, 5, 2, 1, "#9b988e"); g.rect(3, 13, 2, 1, "#9b988e"); });
const TERRACOTA = make(T, T, (g) => { g.rect(0, 0, T, T, "#b05c3e"); g.rect(0, 0, T, 4, "#7a4a28"); g.rect(0, 1, T, 1, "#96602f"); g.rect(0, 4, T, 1, LINE); g.rect(5, 9, 3, 1, "#a35236"); g.rect(11, 12, 2, 1, "#bd6b4b"); g.rect(0, 14, T, 2, "#8a452d"); });
const cascalho = (g) => { g.rect(0, 0, T, T, "#a39886"); for (const [x, y, c] of [[1, 2, "#c4baa8"], [6, 1, "#847a6a"], [11, 3, "#c4baa8"], [3, 7, "#847a6a"], [8, 6, "#d3cabb"], [13, 8, "#847a6a"], [1, 12, "#c4baa8"], [6, 11, "#847a6a"], [10, 13, "#c4baa8"], [14, 14, "#847a6a"]]) g.rect(x, y, 2, 1, c); };
ART.bar = { ".": tile("bar"), X: mat("bar"), "#": TERRACOTA, lado: CONCRETO };
ART.patio = { ".": tile("bar"), X: tile("bar", (g) => { g.rect(0, 12, T, 4, "#4a4742"); for (let x = 1; x < T; x += 3) g.rect(x, 13, 1, 2, "#1d1b19"); }), "#": CONCRETO, i: make(T, T, cascalho) };
ART.jardim = { ...ART.fora, "#": CONCRETO, p: make(T, T, cascalho) };
ART.rua = { ".": make(T, T, (g) => { g.rect(0, 0, T, T, "#a8967f"); g.rect(0, 0, T, 1, "#8d7c67"); g.rect(3, 6, 5, 1, "#988670"); g.rect(10, 11, 3, 1, "#b8a78f"); }), ",": make(T, T, (g) => { g.rect(0, 0, T, T, "#3f7a4a"); for (const [x, y] of [[2, 3], [9, 2], [6, 8], [13, 9], [3, 13], [11, 14]]) { g.rect(x, y, 1, 2, "#62a35c"); g.px(x + 1, y + 1, "#62a35c"); } }), "#": make(T, T, (g) => { g.rect(0, 0, T, T, "#4b4a57"); g.rect(0, 0, T, 3, "#8d8a86"); g.rect(3, 9, 9, 2, "#d9b84a"); }) };
ART.cozinha = { ".": tile("cozinha"), X: mat("cozinha"), "#": make(T, T, (g) => { g.rect(0, 0, T, T, "#f3f0e4"); for (const y of [0, 5, 10]) g.rect(0, y, T, 1, "#c9c1ac"); for (const [x, y] of [[4, 0], [12, 0], [8, 5], [0, 5], [4, 10], [12, 10]]) g.rect(x, y, 1, 5, "#c9c1ac"); g.rect(0, 15, T, 1, "#8f8672"); }) };
const inox = (g) => { layer(g, (l) => { l.rect(1, 9, 30, 14, "#98a3a9"); l.rect(1, 3, 30, 9, "#cfd6da"); }); g.rect(2, 4, 28, 1, "#fff"); g.rect(4, 15, 10, 5, "#b4bec3"); g.rect(18, 15, 10, 5, "#b4bec3"); };
const MAD = "#cf8138", MADL = "#eba75a", MADD = "#8f4f1f";
const table = (dirty) => wide(24, (g) => { layer(g, (l) => { for (let i = 0; i < 9; i++) for (const x of [4, 18]) { l.rect(x + i, 13 + i, 2, 1, MADD); l.rect(x + 9 - i, 13 + i, 2, 1, MADD); } }); layer(g, (l) => l.rect(1, 3, 30, 12, MAD)); g.rect(2, 4, 28, 1, MADL); for (const y of [7, 10]) g.rect(1, y, 30, 1, MADD); g.rect(1, 14, 30, 1, MADD);
  if (dirty) { layer(g, (l) => { l.ell(8, 9, 5, 3.4, "#fff"); l.ell(20, 10, 5, 3.4, "#fff"); }); g.rect(6, 8, 4, 2, "#b5713f"); g.rect(19, 10, 3, 1, "#c0434a"); layer(g, (l) => { l.rect(14, 2, 3, 5, "#d2517f"); l.rect(26, 4, 3, 4, "#d2517f"); }); }
  else for (const x of [7, 23]) { layer(g, (l) => l.rect(x - 4, 7, 6, 5, "#fff8e7")); layer(g, (l) => { l.rect(x + 3, 4, 3, 4, "#e6f4f7"); l.rect(x + 4, 8, 1, 3, "#e6f4f7"); }); } });
// Letras miúdas para o letreiro e o neon
const FONTE = { A: "010101111101101", C: "111100100100111", E: "111100110100111", H: "101101111101101", I: "11111", M: "1000111011101011000110001", N: "10011101101110011001", O: "111101101101111", S: "111100111001111", T: "111010010010010", U: "101101101101111", V: "101101101101010" };
const LARG = { I: 1, M: 5, N: 4 };
function escreve(g, x, y, txt, cor) {
  for (const ch of txt) { if (ch === " ") { x += 3; continue; } const b = { À: "A", Ã: "A", Ç: "C" }[ch] || ch, w = LARG[b] || 3; [...FONTE[b]].forEach((v, i) => { if (v === "1") g.px(x + (i % w), y + Math.floor(i / w), cor); }); if (ch === "À") g.px(x, y - 2, cor); if (ch === "Ã") g.rect(x, y - 2, 3, 1, cor); if (ch === "Ç") g.px(x + 1, y + 5, cor); x += w + 1; }
}
const vaso = (g, x, y) => { layer(g, (l) => { l.rect(x + 4, y + 13, 8, 6, "#b9653c"); l.rect(x + 3, y + 12, 10, 2, "#d08258"); }); layer(g, (l) => { l.ell(x + 7.5, y + 6, 3, 5, "#4f9a4c"); l.ell(x + 3.5, y + 8, 3, 3, "#3f7f3f"); l.ell(x + 12, y + 7, 3, 3.4, "#3f7f3f"); }); g.rect(x + 7, y + 3, 1, 9, "#9be070"); g.px(x + 3, y + 8, "#9be070"); g.px(x + 12, y + 6, "#9be070"); };
export const MOVEL = { // móveis de dois quadradinhos
  M: () => table(true), m: () => table(false),
  k: () => wide(30, (g) => { layer(g, (l) => { l.rect(0, 9, 32, 3, "#6b4226"); }); for (const x of [2, 28]) g.rect(x, 0, 1, 10, LINE); g.rect(0, 0, 32, 1, LINE); for (const x of [4, 10, 16, 22, 28]) { g.rect(x, 12, 1, 3, "#e6f4f7"); g.rect(x - 1, 15, 3, 4, "#e6f4f7"); g.px(x - 1, 15, "#fff"); g.rect(x - 1, 19, 3, 1, "#8fb0ba"); } layer(g, (l) => { l.rect(0, 23, 32, 6, "#a35236"); }); }), // prateleira com taças penduradas
  c: () => wide(24, (g) => { layer(g, (l) => { l.rect(0, 9, 32, 14, "#b9773a"); l.rect(0, 3, 32, 7, "#2d2726"); }); g.rect(0, 4, 32, 1, "#6a5f5c"); for (let x = 1; x < 32; x += 3) g.rect(x, 12, 1, 10, "#8a5324"); g.rect(0, 10, 32, 1, "#d99a55"); }), // balcão ripado com tampo de granito
  o: () => wide(38, (g) => { layer(g, (l) => l.rect(1, 1, 30, 36, "#b05c3e")); for (let j = 0; j < 4; j++) for (const x of [4, 18]) { g.rect(x, 3 + j * 9, 10, 7, "#5a2c1e"); g.rect(x, 3 + j * 9, 10, 1, "#d9cfc0"); } for (const [x, h] of [[5, 22], [8, 28], [11, 18], [20, 26], [23, 30], [25, 20]]) for (let y = 11; y < h + 6; y++) g.rect(x + (y % 3 === 0 ? 1 : 0), y, 2, 1, y % 2 ? "#4f9a4c" : "#7cc25a"); g.rect(20, 4, 6, 5, "#fff3dc"); g.rect(22, 5, 2, 2, "#d8345f"); }), // cobogó com jiboias
  z: () => wide(26, (g) => { layer(g, (l) => { l.rect(1, 9, 30, 15, "#f4f7fa"); l.rect(1, 3, 30, 7, "#a8dcee"); }); g.rect(2, 4, 28, 1, "#fff"); g.rect(15, 4, 1, 5, "#7fb4c8"); g.rect(2, 12, 11, 11, "#2f62b5"); layer(g, (l) => { l.rect(5, 13, 4, 6, "#6b3a1f"); l.rect(6, 19, 2, 3, "#ecd08a"); }); for (const [x, y, c] of [[16, 13, "#d8345f"], [21, 13, "#f0c04e"], [26, 13, "#4f9a4c"], [16, 18, "#f0c04e"], [21, 18, "#8a4fb0"], [26, 18, "#d8345f"]]) g.rect(x, y, 4, 4, c); }), // freezer de sorvete
  l: () => wide(24, (g) => { layer(g, (l) => { l.rect(1, 3, 30, 12, "#4a4543"); l.rect(1, 9, 5, 14, "#4a4543"); l.rect(26, 9, 5, 14, "#4a4543"); l.rect(6, 14, 20, 9, "#3b3735"); }); g.rect(2, 4, 28, 1, "#6d6663"); layer(g, (l) => { l.rect(7, 8, 8, 7, "#b32d3a"); l.rect(17, 8, 8, 7, "#b32d3a"); }); g.rect(7, 16, 18, 2, "#5b5552"); }),
  T: () => make(48, 44, (g) => { g.rect(2, 4, 44, 38, "#8f8c83"); for (let y = 6; y < 42; y += 6) g.rect(2, y, 44, 1, "#7a776f"); layer(g, (l) => { l.rect(0, 1, 48, 4, "#7a4a28"); l.rect(1, 4, 4, 38, "#7a4a28"); l.rect(43, 4, 4, 38, "#7a4a28"); }); for (let y = 5; y < 34; y++) { const w = Math.round(18 - y * 0.42); g.rect(5, y, w, 1, y % 5 ? "#fbf8f0" : "#e4ddd0"); g.rect(43 - w, y, w, 1, y % 5 ? "#fbf8f0" : "#e4ddd0"); } g.rect(23, 22, 1, 16, LINE); layer(g, (l) => l.rect(22, 19, 3, 4, "#8d9aa3")); g.rect(20, 38, 7, 1, LINE); vaso(g, 4, 23); vaso(g, 29, 23); }), // palco com cortinas brancas
  E: () => make(80, 36, (g) => { layer(g, (l) => l.rect(1, 1, 78, 34, "#2f6b3a")); for (let i = 0; i < 330; i++) g.rect(2 + (i * 37) % 76, 2 + (i * 53 + (i >> 3)) % 32, 1 + i % 2, 1, i % 3 ? "#24552e" : "#58954f"); g.rect(1, 1, 78, 2, "#7a4a28"); g.rect(6, 5, 68, 17, "#3b3a5c"); escreve(g, 9, 6, "ENCHA MINHA TAÇA", "#ff9bf0"); escreve(g, 17, 15, "NÃO MEU SACO", "#ff9bf0"); for (const [x, y] of [[4, 15], [75, 15], [27, 26]]) g.rect(x, y, 2, 2, "#d8243f"); for (const [x, y, w, h] of [[38, 25, 1, 4], [42, 25, 1, 4], [39, 29, 3, 1], [40, 30, 1, 3], [38, 33, 5, 1], [43, 23, 3, 1], [46, 22, 3, 1]]) g.rect(x, y, w, h, "#ffd9b8"); }), // muro verde com o neon
  f: () => wide(32, (g) => { layer(g, (l) => l.rect(2, 1, 28, 30, "#cfd6da")); g.rect(3, 2, 26, 1, "#fff"); g.rect(2, 12, 28, 1, LINE); g.rect(24, 5, 2, 5, "#7c888e"); g.rect(24, 15, 2, 9, "#7c888e"); g.rect(6, 4, 9, 5, "#24323a"); g.rect(8, 5, 2, 3, "#7fe0a0"); g.rect(12, 5, 1, 3, "#7fe0a0"); }),
  P: () => wide(24, (g) => { inox(g); g.rect(5, 5, 18, 5, "#6f7d84"); layer(g, (l) => { l.ell(11, 5, 5, 2.4, "#fff"); l.ell(12, 3, 5, 2.4, "#fff"); }); g.rect(9, 3, 4, 1, "#b5713f"); layer(g, (l) => { l.rect(24, 0, 2, 6, "#98a3a9"); l.rect(20, 0, 5, 2, "#98a3a9"); }); }),
  q: () => wide(24, (g) => { inox(g); g.rect(5, 5, 18, 5, "#6f7d84"); g.rect(6, 6, 16, 3, "#9fd0dd"); layer(g, (l) => { l.rect(24, 0, 2, 6, "#98a3a9"); l.rect(20, 0, 5, 2, "#98a3a9"); }); g.px(28, 6, "#fff"); }),
  h: () => wide(26, (g) => { layer(g, (l) => { l.rect(1, 5, 30, 20, "#5a6066"); }); g.rect(2, 6, 28, 5, "#3c4146"); g.rect(5, 15, 22, 7, LINE); g.rect(7, 17, 18, 4, "#e2762e"); layer(g, (l) => { l.rect(5, 1, 10, 6, "#cfd6da"); l.rect(18, 3, 10, 4, "#cfd6da"); }); g.rect(6, 1, 8, 2, "#c0434a"); }),
  t: () => wide(24, (g) => { inox(g); layer(g, (l) => l.rect(4, 4, 13, 6, "#d2a06a")); g.ell(8, 7, 2, 1.5, "#c0434a"); g.ell(13, 7, 2, 1.5, "#f0c25e"); g.rect(21, 5, 6, 2, "#fff"); g.rect(27, 5, 3, 2, "#6b4226"); }),
};
export const LADOS = { T: 3, E: 5 }; // largura em quadradinhos (o resto tem 2)
for (const k in MOVEL) MOVEL[k] = MOVEL[k]();
const mesinha = () => make(16, 24, (g) => { layer(g, (l) => { l.rect(2, 13, 12, 10, MADD); l.rect(1, 10, 14, 5, MAD); }); g.rect(2, 11, 12, 1, "#e6b27c"); });
export const PECA = {
  B: make(16, 26, (g) => { layer(g, (l) => { l.ell(7.5, 8, 7, 7.6, "#7a4a28"); l.rect(1, 8, 14, 17, "#7a4a28"); }); g.ell(7.5, 9, 5, 5.6, "#1d0c0e"); g.rect(3, 9, 10, 16, "#1d0c0e"); g.rect(3, 23, 10, 1, "#3a2219"); g.rect(3, 21, 8, 1, "#3a2219"); g.rect(0, 14, 2, 3, GOLD); }), // passagem para a adega do chefão
  j: make(16, 20, (g) => vaso(g, 0, 0)), // peças de um quadradinho
  L: make(16, 20, (g) => layer(g, (l) => { l.rect(3, 6, 10, 12, "#6d8a63"); l.rect(2, 3, 12, 3, "#8fae82"); l.rect(6, 17, 4, 2, "#3f4c39"); })),
  W: make(16, 20, (g) => { layer(g, (l) => { l.rect(6, 11, 4, 8, "#98a3a9"); l.ell(7.5, 9, 6.5, 3.6, "#fff"); }); g.ell(7.5, 9, 4, 1.8, "#9fd0dd"); layer(g, (l) => { l.rect(7, 2, 2, 5, "#98a3a9"); l.rect(12, 3, 2, 4, "#d2517f"); }); }),
  u: make(16, 12, (g) => { g.ell(7.5, 6, 7, 4.4, WINE); g.ell(11, 8, 4, 2.4, WINE); g.rect(4, 4, 4, 1, "#d2517f"); g.rect(9, 7, 3, 1, "#d2517f"); }),
};
function pessoa({ pele = "#d79b72", cabelo = "#3a2219", roupa, longo, chapeu, bone, riso = "#a63446", detalhe }) { // dois quadros: parada e respirando
  return [0, 1].map((b) => make(20, 28, (g) => {
    layer(g, (l) => { l.rect(6, 23, 3, 4, "#3a2c2a"); l.rect(11, 23, 3, 4, "#3a2c2a"); });
    if (longo) layer(g, (l) => l.rect(4, 9 + b, 12, 9, cabelo));
    layer(g, (l) => { l.rect(4, 15 + b, 12, 9 - b, roupa); l.rect(2, 16 + b, 2, 5, roupa); l.rect(16, 16 + b, 2, 5, roupa); l.rect(2, 21 + b, 2, 2, pele); l.rect(16, 21 + b, 2, 2, pele); }); detalhe?.(g, b);
    layer(g, (l) => { l.ell(9.5, 9 + b, 6.2, 5.6, cabelo); l.ell(9.5, 11 + b, 4.8, 4.2, pele); });
    g.rect(7, 10 + b, 1, 2, LINE); g.rect(12, 10 + b, 1, 2, LINE); g.rect(8, 13 + b, 4, 1, riso);
    if (bone) { layer(g, (l) => { l.ell(9.5, 5 + b, 6, 4.4, bone); l.rect(2, 8 + b, 16, 6, null); l.rect(4, 7 + b, 12, 2, bone); }); for (const x of [5, 7, 9, 11, 13]) g.rect(x, 4 + b, 1, 2, "#f1eef2"); g.rect(5, 8 + b, 10, 1, "#45424d"); }
    if (chapeu) layer(g, (l) => { l.ell(6, 4 + b, 3, 3, "#fffaf0"); l.ell(13, 4 + b, 3, 3, "#fffaf0"); l.rect(5, 4 + b, 10, 4, "#fffaf0"); });
  }));
}
export const SPR = {
  me: [false, true].map((av) => ({ baixo: [0, 1].map((b) => garcom("baixo", b, av)), cima: [0, 1].map((b) => garcom("cima", b, av)), direita: [0, 1].map((b) => garcom("lado", b, av)) })), // sem e com avental
  katia: pessoa({ pele: "#e2ab88", cabelo: "#2a1a17", roupa: "#2b2832", longo: true, detalhe: (g, b) => { g.rect(8, 16 + b, 4, 1, "#e2ab88"); g.rect(9, 17 + b, 2, 1, "#e2ab88"); g.px(9, 18 + b, GOLD); } }),
  ronan: pessoa({ pele: "#d69f7a", cabelo: "#c18a66", roupa: "#63666e", bone: "#1f1d24", riso: "#ffffff", detalhe: (g, b) => { for (const [x, y] of [[6, 17], [12, 18], [8, 20], [13, 21], [5, 21], [10, 22]]) g.rect(x, y + (y < 22 ? b : 0), 2, 1, "#83868e"); } }),
  letreiroBone: make(25, 9, (g) => { g.rect(0, 0, 25, 9, "#1f1d24"); escreve(g, 4, 2, "CITTÀ", "#ffffff"); }), // o "Città" do boné, legível quando ele aparece grande
  colega: pessoa({ pele: "#8f5a3c", cabelo: "#22150f", roupa: "#fffaf0", detalhe: (g, b) => { g.rect(6, 17 + b, 8, 7 - b, BO); g.rect(9, 18 + b, 2, 2, GOLD); } }),
  cliente: pessoa({ pele: "#e2ac82", cabelo: "#8a3f1d", roupa: "#2f8f86", longo: true, detalhe: (g, b) => { g.rect(6, 19 + b, 8, 1, "#bfe8df"); g.rect(9, 16 + b, 2, 1, GOLD); } }),
  cozinheira: pessoa({ roupa: "#fffaf0", chapeu: true, detalhe: (g, b) => g.rect(6, 17 + b, 8, 7 - b, BO) }),
  adega: pessoa({ pele: "#a86e48", cabelo: "#6d6661", roupa: "#5e2622", detalhe: (g, b) => { g.rect(6, 17 + b, 8, 7 - b, "#2d2726"); g.rect(12, 18 + b, 2, 3, GOLD); } }),
  vinhateira: pessoa({ pele: "#b87a52", cabelo: "#2a1a12", roupa: "#d98d3a", longo: true, detalhe: (g, b) => { g.rect(6, 17 + b, 8, 7 - b, "#3f6fb0"); layer(g, (l) => { l.rect(2, 6 + b, 16, 2, "#ecd08a"); l.rect(6, 2 + b, 8, 4, "#ecd08a"); }); } }),
  baratinha: [0, 1].map((b) => bake(barata(b))), // a mesma do treino
  muda: make(9, 14, (g) => layer(g, (l) => { l.rect(4, 4, 1, 6, "#8a5a33"); l.rect(1, 1, 3, 3, "#7cc25a"); l.rect(5, 2, 3, 3, "#9be070"); l.rect(2, 10, 5, 3, "#6b4226"); })),
  filoxera: [0, 1].map((b) => make(34, 32, (g) => { // pulgão gigante de faz de conta
    for (const s of [-1, 1]) for (const [y, k] of [[13, b], [18, 1 - b], [23, b]]) { g.rect(17 + s * 11 - (s < 0 ? 4 : 0), y + k, 4, 2, "#7a5a1c"); g.rect(17 + s * 14 - (s < 0 ? 1 : 0), y + 1 + k, 2, 3, "#7a5a1c"); }
    layer(g, (l) => { l.ell(16.5, 19, 10.5, 10.5, "#e0b63a"); l.ell(19, 22, 7, 7, "#b98a24", ["#e0b63a"]); l.ell(12.5, 14, 3, 2, "#fae28a", ["#e0b63a"]); }); for (const y of [19, 23, 27]) g.rect(9 + (y - 19) / 4, y, 15 - (y - 19) / 2, 1, "#8f6a18");
    layer(g, (l) => l.ell(16.5, 9, 7.5, 5.5, "#eac653")); for (const x of [12, 19]) { g.rect(x, 7, 4, 4, "#fff"); g.rect(x + 1, 8 + b, 2, 2, "#a62a2a"); } g.rect(11, 5, 4, 1, LINE); g.rect(20, 5, 4, 1, LINE); g.rect(16, 13, 2, 5, LINE); g.rect(10, 1 + b, 1, 4, LINE); g.rect(23, 1 + b, 1, 4, LINE); g.rect(8, 1 + b, 2, 1, LINE); g.rect(24, 1 + b, 2, 1, LINE);
  })),
  comanda: make(12, 12, (g) => { layer(g, (l) => { l.rect(1, 1, 8, 10, "#fff8e7"); l.rect(9, 2, 2, 7, "#3f6fb0"); }); for (const y of [3, 5, 7]) g.rect(3, y, 4, 1, "#a63446"); }),
  saca: make(12, 12, (g) => layer(g, (l) => { l.rect(1, 1, 10, 3, "#d8345f"); l.rect(5, 4, 2, 2, "#e6ebee"); for (let y = 6; y < 11; y++) l.rect(y % 2 ? 4 : 6, y, 2, 1, "#e6ebee"); })),
  bandeja: make(14, 12, (g) => { layer(g, (l) => l.ell(6.5, 6, 5.6, 4, "#cfd6da")); g.ell(6.5, 6, 3.6, 2.2, "#eef3f5"); }),
  pano: make(12, 12, (g) => { layer(g, (l) => { l.rect(1, 3, 10, 7, "#fff"); }); g.rect(1, 5, 10, 1, "#3f8a55"); g.rect(1, 8, 10, 1, "#3f8a55"); }),
  lascada: make(12, 12, (g) => { layer(g, (l) => { l.rect(3, 1, 6, 5, "#e6f4f7"); l.rect(5, 6, 2, 3, "#e6f4f7"); l.rect(3, 9, 6, 2, "#e6f4f7"); }); g.rect(7, 0, 3, 3, null); g.px(7, 3, LINE); g.px(6, 2, LINE); g.px(6, 1, LINE); }),
  vinho: make(12, 14, (g) => { layer(g, (l) => { l.rect(2, 1, 8, 6, "#f3dce2"); l.rect(5, 7, 2, 4, "#e6f4f7"); l.rect(3, 11, 6, 2, "#e6f4f7"); }); g.rect(2, 4, 8, 3, WINE); }),
  broche: make(13, 13, (g) => { layer(g, (l) => { l.ell(6, 6, 5, 5, GOLD); }); g.rect(5, 3, 2, 7, "#fff3c4"); g.rect(3, 5, 7, 2, "#fff3c4"); }),
  placa: make(16, 16, (g) => { layer(g, (l) => { l.rect(7, 9, 2, 6, "#6b4226"); l.rect(2, 2, 12, 8, "#c98a4e"); }); g.rect(4, 4, 8, 1, LINE); g.rect(4, 7, 6, 1, LINE); }),
  capa: make(16, 16, (g) => { layer(g, (l) => { l.poly([[4, 2], [11, 2], [14, 14], [1, 14]], "#8a3b36"); l.rect(6, 1, 4, 3, "#5e2622"); }); g.rect(3, 11, 10, 1, "#f6e6cd"); g.rect(6, 5, 1, 9, "#5e2622"); }),
  escudo: make(16, 16, (g) => { layer(g, (l) => l.ell(7.5, 7.5, 6.4, 6.4, "#8391a0")); g.ell(7.5, 7.5, 5, 5, "#c5ccd2"); g.ell(7.5, 7.5, 1.6, 1.6, "#3a2c24"); g.rect(4, 4, 3, 1, "#f4f8fa"); }),
  espada: make(16, 16, (g) => { layer(g, (l) => { l.rect(3, 11, 10, 3, "#8a3b36"); for (let i = 0; i < 5; i++) l.rect(i % 2 ? 8 : 6, 1 + i * 2, 3, 2, i % 2 ? "#8391a0" : "#c5ccd2"); }); }),
  elmo: make(16, 16, (g) => { layer(g, (l) => { l.ell(7.5, 10, 6, 7.5, "#c5ccd2"); l.rect(0, 11, 16, 5, null); l.rect(1, 10, 14, 2, "#f4f8fa"); }); for (const [x, y] of [[7, 5], [4, 7], [10, 7], [7, 8]]) g.px(x, y, "#4a5560"); }),
  uva: make(9, 9, (g) => { layer(g, (l) => { l.rect(1, 3, 7, 2, "#c43a7c"); l.rect(2, 5, 5, 2, "#c43a7c"); l.px(4, 7, "#c43a7c"); l.rect(4, 1, 2, 1, "#7cc25a"); }); g.px(2, 3, "#ffc3dc"); }),
  fone: make(10, 14, (g) => { layer(g, (l) => l.rect(1, 1, 8, 12, "#3b2a4a")); g.rect(2, 3, 6, 7, "#fff3dc"); g.rect(3, 4, 4, 2, "#d8345f"); g.rect(3, 7, 4, 1, GOLD); g.px(4, 11, "#fff"); g.px(5, 11, "#fff"); }),
  fachada: make(160, 48, (g) => { // muro de blocos, portão aberto e o letreiro aceso
    ["#16285e", "#1f3a83", "#2c51a3", "#3f6cbb"].forEach((c, k) => g.rect(0, k * 3, 160, 4, c)); g.rect(0, 12, 160, 36, "#7f7e80"); for (let y = 14; y < 48; y += 6) { g.rect(74, y, 86, 1, "#68676b"); for (let x = 76 + (y % 4 ? 0 : 7); x < 160; x += 14) g.rect(x, y, 1, 6, "#68676b"); }
    g.rect(0, 9, 82, 5, "#2d2020"); g.rect(0, 13, 72, 1, LINE); g.rect(74, 12, 86, 2, "#565560"); for (let x = 90; x < 158; x += 4) g.rect(x, 10 - (x % 3), 3, 3, x % 8 ? "#4f9a4c" : "#7cc25a");
    g.rect(0, 14, 72, 34, "#f3d79f"); g.rect(0, 14, 72, 2, "#fff6d2"); g.rect(0, 17, 72, 9, "#b8653f"); g.rect(0, 34, 72, 14, "#dcc292"); g.rect(3, 18, 9, 12, "#5a2c1e"); for (const x of [4, 8]) g.rect(x, 19, 3, 10, "#7cc25a"); g.rect(18, 26, 14, 7, "#b9773a"); g.rect(18, 25, 14, 1, LINE);
    g.rect(48, 17, 17, 17, "#2f6b3a"); g.rect(51, 20, 11, 1, "#ff9bf0"); g.rect(52, 22, 9, 1, "#ff9bf0"); g.rect(56, 24, 1, 4, "#ffd9b8"); for (let x = 0; x < 72; x += 4) g.rect(x, 15 + (x % 3), 3, 2, x % 8 ? "#4f9a4c" : "#a9b74f"); for (const x of [6, 18, 30, 42, 54, 66]) g.rect(x, 18, 1, 2, "#fffbe0");
    for (const x of [4, 14, 36, 52]) { g.rect(x, 33, 9, 2, "#a65a22"); g.rect(x + 1, 35, 1, 4, "#6f3a14"); g.rect(x + 7, 35, 1, 4, "#6f3a14"); } layer(g, (l) => l.rect(70, 12, 5, 35, "#a9a69c"));
    layer(g, (l) => l.rect(104, 15, 34, 26, "#141016")); g.rect(117, 17, 8, 4, "#fff"); g.rect(118, 19, 6, 2, "#ff7fae"); g.rect(119, 21, 4, 2, "#ff7fae"); g.rect(120, 23, 2, 3, "#fff"); g.rect(118, 26, 6, 1, "#fff"); g.rect(112, 22, 4, 2, "#e9e4da"); g.rect(126, 22, 4, 2, "#e9e4da"); escreve(g, 112, 30, "CITTÀ", "#ffffff"); g.rect(110, 37, 22, 1, "#ff9bc0");
    for (const [x, c] of [[80, "#3f7a4a"], [84, "#62a35c"], [146, "#8a2f4f"], [150, "#b0446a"], [154, "#8a2f4f"]]) for (const k of [-1, 0, 1]) for (let y = 0; y < 9; y++) g.px(x + k * Math.round(y / 3), 47 - y, c); }),
  cachorro: [0, 1].map((b) => make(28, 18, (g) => { // a Dama, cochilando
    const C = "#b9783f", D = "#93592a"; layer(g, (l) => { l.rect(1, 13, 7, 2, D); l.rect(3, 15, 6, 2, "#f4ede2"); l.rect(18, 14, 8, 2, "#f4ede2"); }); layer(g, (l) => { l.ell(10.5, 10, 8, 5 + b * 0.5, C); l.ell(8, 12, 5, 2.5, D, [C]); l.ell(16.5, 9.5, 2.6, 4.4, "#fbf6ec", [C]); });
    layer(g, (l) => { l.ell(21, 10, 4.4, 4, C); l.rect(22, 11, 5, 4, "#fbf6ec"); }); g.rect(20, 6, 2, 5, "#fbf6ec"); layer(g, (l) => { l.rect(16, 7, 3, 5, "#4a3026"); l.rect(24, 6, 2, 3, "#4a3026"); }); g.rect(20, 10, 2, 1, LINE); g.rect(26, 11, 2, 2, LINE); }))
};
for (const m of SPR.me) m.esquerda = m.direita.map(flip);

export const LETRAS = make(56, 11, (g) => { layer(g, (l) => l.rect(1, 1, 54, 9, "#4a2a18")); escreve(g, 16, 3, "VINHOS", "#ffe9a8"); for (const x of [5, 9, 46, 50]) g.rect(x, 5, 1, 1, "#ffd36a"); });
export const MESINHA = mesinha(), CADEIRA = make(16, 22, (g) => layer(g, (l) => { l.rect(3, 1, 2, 12, MADD); l.rect(11, 1, 2, 12, MADD); l.rect(3, 2, 10, 4, MAD); l.rect(2, 11, 12, 4, MAD); l.rect(3, 15, 2, 6, MADD); l.rect(11, 15, 2, 6, MADD); }));
