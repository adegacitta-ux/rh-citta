// Desenhos da cozinha explorável (Academia › Treino): sala, móveis e personagens vistos de cima, em pixel art própria.
import { grid, layer, bake, LINE } from "./chefao-arte.mjs?v=20261223-cozinha1";
export const T = 16, COLS = 16, ROWS = 15;
const S = "#cfd6da", SD = "#98a3a9", SL = "#eef3f5", BO = "#8a3b36", BD = "#5e2622", G = "#e6b64c", CREAM = "#fff4da";
const F = "#a8774f", FD = "#825334", FL = "#c4946a", SN = "#8a5a3a";

// ---------- chão e paredes ----------
export function room() {
  const g = grid(COLS * T, ROWS * T);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const a = (x + y) % 2; g.rect(x * T, y * T, T, T, a ? "#efd9b4" : "#f8e9cb"); g.rect(x * T, y * T, T, 1, a ? "#f5e2c0" : "#fdf2da"); g.rect(x * T, y * T + 15, T, 1, "#dfc69b"); }
  g.rect(0, 0, COLS * T, 34, "#f6ead0"); // azulejo da parede
  for (let y = 0; y < 34; y += 8) { g.rect(0, y, COLS * T, 1, "#e2cfa8"); for (let x = (y / 8 % 2) * 8; x < COLS * T; x += 16) g.rect(x, y, 1, 8, "#e2cfa8"); }
  g.rect(0, 0, COLS * T, 5, BO); g.rect(0, 5, COLS * T, 1, BD); g.rect(0, 32, COLS * T, 2, "#b98a5d"); g.rect(0, 34, COLS * T, 3, "#d9bf92");
  for (const x of [0, COLS * T - 10]) { g.rect(x, 0, 10, ROWS * T, BO); g.rect(x ? x : 9, 0, 1, ROWS * T, BD); }
  g.rect(0, ROWS * T - 12, COLS * T, 12, BO); g.rect(0, ROWS * T - 12, COLS * T, 1, BD);
  g.rect(7 * T, ROWS * T - 14, 2 * T, 14, "#b0703a"); g.rect(7 * T, ROWS * T - 14, 2 * T, 1, LINE); g.rect(8 * T, ROWS * T - 14, 1, 14, LINE); g.rect(8 * T - 4, ROWS * T - 7, 2, 2, G); g.rect(8 * T + 3, ROWS * T - 7, 2, 2, G); g.rect(7 * T - 1, ROWS * T - 14, 1, 14, LINE); g.rect(9 * T, ROWS * T - 14, 1, 14, LINE); // porta do salão
  g.rect(6 * T + 8, 12 * T + 15, 3 * T, 12, "#a24a42"); g.rect(6 * T + 10, 12 * T + 17, 3 * T - 4, 8, "#b9645a"); // capacho
  g.rect(COLS * T - 11, 10 * T - 4, 11, 26, "#6b4226"); g.rect(COLS * T - 11, 10 * T - 4, 1, 26, LINE); g.rect(COLS * T - 11, 10 * T - 5, 11, 1, LINE); g.rect(COLS * T - 11, 10 * T + 22, 11, 1, LINE); g.rect(COLS * T - 8, 10 * T + 7, 3, 4, G); // porta da adega
  layer(g, (l) => { l.rect(72, 11, 46, 14, SD); l.rect(74, 9, 42, 14, S); l.rect(76, 11, 38, 2, SL); }); // coifa
  layer(g, (l) => { l.rect(151, 9, 22, 17, CREAM); l.rect(153, 12, 14, 1, BO); l.rect(153, 16, 17, 1, SD); l.rect(153, 20, 11, 1, SD); }); // quadro de avisos
  return g;
}

// ---------- móveis: { x, y } = quadradinho de baixo à esquerda; w = largura em quadradinhos ----------
const box = (w, h, draw) => { const g = grid(w * T, h); layer(g, draw); return g; };
const counter = (w, more) => { const g = box(w, 26, (l) => { l.rect(1, 7, w * T - 2, 18, SD); l.rect(1, 1, w * T - 2, 11, S); l.rect(2, 2, w * T - 4, 1, SL); }); for (let i = 0; i < w; i++) { g.rect(i * T + 3, 15, 10, 7, "#aab4b9"); g.rect(i * T + 6, 16, 4, 1, LINE); } more?.(g); return g; };
const jar = (g, x, y, c) => layer(g, (l) => { l.rect(x, y, 6, 7, c); l.rect(x, y - 2, 6, 2, S); l.rect(x + 1, y + 2, 4, 3, "#fff"); });
export const furniture = {
  geladeira: () => box(2, 42, (l) => { l.rect(1, 1, 30, 39, S); l.rect(1, 1, 30, 2, SL); l.rect(1, 14, 30, 1, LINE); l.rect(1, 36, 30, 4, SD); l.rect(26, 5, 2, 7, SD); l.rect(26, 18, 2, 12, SD); l.rect(5, 5, 11, 6, "#24323a"); l.rect(7, 7, 2, 3, "#7fe0a0"); l.rect(11, 7, 3, 1, "#7fe0a0"); l.rect(3, 3, 1, 32, SL); }),
  fogao: () => { const g = counter(3); g.rect(2, 2, 44, 9, "#4a4f55"); for (const x of [6, 20, 34]) { g.ell(x + 3, 6, 5, 3.4, "#2b2f33"); g.ell(x + 3, 6, 2, 1.4, "#e08a3c"); } layer(g, (l) => { l.ell(23, 3, 7, 4, SD); l.rect(16, 0, 15, 4, SD); l.ell(23, 1, 7, 2, "#c0572e"); }); g.rect(3, 14, 42, 9, "#5a6066"); g.rect(8, 16, 32, 5, "#2b1512"); g.rect(10, 17, 28, 3, "#d9772e"); return g; },
  bancada: () => counter(2, (g) => { layer(g, (l) => { l.rect(3, 2, 17, 7, "#d2a06a"); l.rect(4, 3, 15, 1, "#eac48f"); l.ell(9, 5, 3, 2, "#c0434a"); l.ell(14, 6, 2, 1.5, "#f0c25e"); }); g.line([[23, 2], [27, 6]], 2, SL); g.line([[27, 6], [29, 9]], 2, BD); }),
  pia: () => counter(2, (g) => { g.rect(4, 3, 24, 7, "#6f7d84"); g.rect(5, 4, 22, 5, "#9fd0dd"); g.rect(7, 5, 6, 1, "#e4f6fa"); layer(g, (l) => { l.rect(15, 0, 2, 5, SD); l.rect(15, 0, 6, 2, SD); }); }),
  prateleira: () => { const g = box(3, 42, (l) => { l.rect(1, 1, 46, 39, "#8a5a33"); l.rect(3, 3, 42, 10, "#5f3c20"); l.rect(3, 16, 42, 10, "#5f3c20"); l.rect(3, 29, 42, 9, "#5f3c20"); }); [[5, 6, "#c0434a"], [13, 6, "#7fa35a"], [21, 6, G], [30, 6, "#d98d5a"], [38, 6, "#a8385c"], [6, 19, "#e8d9b8"], [15, 19, "#c0572e"], [24, 19, "#7fa35a"], [34, 19, "#e8d9b8"]].forEach(([x, y, c]) => jar(g, x, y, c)); layer(g, (l) => { l.rect(6, 31, 14, 7, "#c99a5e"); l.rect(25, 31, 17, 7, "#d8c49a"); }); return g; },
  mesa: () => { const g = box(6, 42, (l) => { l.rect(1, 16, 94, 24, "#8a5a33"); l.rect(1, 1, 94, 28, "#c08a55"); l.rect(2, 2, 92, 2, "#dcae7c"); }); for (const y of [10, 19]) g.rect(2, y, 92, 1, "#ab7643"); g.rect(4, 31, 4, 9, "#6b4226"); g.rect(88, 31, 4, 9, "#6b4226");
    layer(g, (l) => { l.ell(19, 14, 13, 9, "#d9a35a"); l.ell(19, 13, 10, 6.5, "#f0c25e"); }); for (const [x, y] of [[14, 11], [21, 10], [18, 15], [25, 14], [12, 15]]) g.ell(x, y, 1.6, 1.4, "#b8322f"); g.line([[19, 7], [19, 19]], 1, "#c98a2c"); g.line([[9, 13], [29, 13]], 1, "#c98a2c"); // pizza
    layer(g, (l) => { l.rect(41, 7, 25, 14, "#8f5a30"); l.rect(66, 12, 6, 3, "#8f5a30"); }); for (const [x, y, c] of [[45, 10, "#c0434a"], [50, 10, "#c0434a"], [55, 10, "#e39a8a"], [45, 15, "#f0c25e"], [50, 16, "#f0c25e"], [56, 15, "#6f8f3f"], [61, 12, "#e39a8a"]]) g.ell(x, y, 2, 2, c); // tábua de frios
    layer(g, (l) => { l.ell(82, 14, 7, 5, SL); l.ell(82, 13, 4, 2.6, "#7fa35a"); }); return g; },
  lixo: () => box(1, 26, (l) => { l.rect(2, 8, 12, 16, "#5b6b52"); l.rect(1, 5, 14, 4, "#74886a"); l.rect(6, 3, 4, 2, "#74886a"); l.rect(4, 12, 1, 9, "#3f4c39"); l.rect(8, 12, 1, 9, "#3f4c39"); l.rect(11, 12, 1, 9, "#3f4c39"); }),
  caixas: () => { const g = box(1, 42, (l) => { l.rect(1, 22, 14, 18, "#c99a5e"); l.rect(1, 22, 14, 2, "#e0b679"); l.rect(6, 22, 3, 18, "#ecd9a8"); }); layer(g, (l) => { l.rect(2, 6, 12, 16, "#b98a50"); l.rect(2, 6, 12, 2, "#dcb27a"); l.rect(6, 6, 3, 16, "#ecd9a8"); }); return g; },
  barril: () => box(1, 25, (l) => { l.ell(8, 13, 7, 11, "#9a5f35"); l.rect(1, 7, 14, 2, SD); l.rect(1, 17, 14, 2, SD); l.ell(8, 4, 6, 3, "#c08a55"); }),
};

// ---------- personagens (2 passos por direção) ----------
export function capy(dir, step) {
  const g = grid(22, 24), b = step ? 1 : 0;
  if (dir === "lado") {
    layer(g, (l) => { l.rect(5 + b * 2, 20, 3, 3, FD); l.rect(14 - b * 2, 20, 3, 3, FD); });
    layer(g, (l) => { l.ell(9, 16 - b, 7, 5.5, F); l.ell(9, 18 - b, 6, 3.5, FD, [F]); });
    layer(g, (l) => { l.ell(8, 5 - b, 2, 2, FD); l.ell(12, 9 - b, 6, 5, F); l.rect(14, 8 - b, 6, 5, SN); l.ell(10, 7 - b, 3, 1.6, FL, [F]); });
    g.rect(13, 7 - b, 1, 2, LINE); g.px(19, 8 - b, LINE); g.rect(5, 13 - b, 8, 2, BO);
  } else {
    layer(g, (l) => { l.rect(6, 20 + (b ? -1 : 0), 4, 3, FD); l.rect(12, 20 + (b ? 0 : -1), 4, 3, FD); });
    layer(g, (l) => { l.ell(10.5, 16, 7, 5.5, F); l.ell(12, 18, 6, 3.6, FD, [F]); });
    layer(g, (l) => { l.ell(5, 4 + b, 2, 2, FD); l.ell(16, 4 + b, 2, 2, FD); l.ell(10.5, 8.5 + b, 7.5, 6, F); l.ell(7, 5 + b, 3, 1.6, FL, [F]); });
    if (dir === "baixo") { layer(g, (l) => l.ell(10.5, 11 + b, 4.5, 3, SN)); g.rect(9, 10 + b, 1, 1, LINE); g.rect(12, 10 + b, 1, 1, LINE); g.rect(5, 7 + b, 2, 2, LINE); g.rect(14, 7 + b, 2, 2, LINE); g.px(5, 7 + b, "#fff"); g.px(14, 7 + b, "#fff"); }
    g.rect(5, 14 + b, 12, 2, BO); if (dir === "baixo") g.rect(10, 16 + b, 2, 2, BO);
  }
  layer(g, (l) => { const x = dir === "lado" ? 11 : 10; l.rect(x, 1, 1, 2, "#4f8a3a"); l.rect(x + 1, 1, 3, 1, "#7cc25a"); l.rect(x - 3, 1, 3, 1, "#6ab04c"); });
  return g;
}
export function barata(step) {
  const g = grid(24, 22), b = step ? 1 : 0, C = "#8a3b1e", D = "#5f2413";
  for (const s of [-1, 1]) { g.line([[12 + s * 2, 7], [12 + s * 6, 3 + b], [12 + s * 10, 5 - b]], 1, LINE); for (const [y, k] of [[11, b], [14, -b], [17, b]]) g.line([[12 + s * 5, y], [12 + s * 9, y + k], [12 + s * 10, y + 2 + k]], 2, D); }
  layer(g, (l) => { l.ell(11.5, 14, 6, 7, C); l.ell(13, 15, 4, 6, D, [C]); l.ell(9, 12, 1.4, 3, "#b95a2b", [C]); });
  g.line([[11.5, 11], [11.5, 20]], 1, D);
  layer(g, (l) => l.ell(11.5, 8, 5, 3.6, C)); g.rect(8, 8, 2, 2, "#fff6dc"); g.rect(13, 8, 2, 2, "#fff6dc"); g.px(9, 9, "#c22a22"); g.px(13, 9, "#c22a22");
  layer(g, (l) => { l.rect(8, 3, 7, 3, "#fffaf0"); l.ell(9, 2, 2, 1.6, "#fffaf0"); l.ell(13, 2, 2, 1.6, "#fffaf0"); });
  return g;
}
export function cozinheira(step) {
  const g = grid(20, 30), b = step ? 1 : 0, SK = "#c98d66", H = "#3a2219";
  layer(g, (l) => { l.rect(6, 25, 3, 4, "#3a2c2a"); l.rect(11, 25, 3, 4, "#3a2c2a"); });
  layer(g, (l) => { l.rect(4, 16 + b, 12, 10 - b, "#fffaf0"); l.rect(2, 17 + b, 3, 6, "#fffaf0"); l.rect(15, 17 + b, 3, 6, "#fffaf0"); l.rect(6, 18 + b, 8, 8 - b, BO); l.rect(2, 23 + b, 3, 2, SK); l.rect(15, 23 + b, 3, 2, SK); });
  layer(g, (l) => { l.ell(9.5, 11 + b, 6, 5, H); l.ell(9.5, 12 + b, 4.6, 4, SK); }); g.rect(7, 11 + b, 1, 2, LINE); g.rect(12, 11 + b, 1, 2, LINE); g.rect(8, 14 + b, 4, 1, "#8a3b36");
  layer(g, (l) => { l.ell(6, 4 + b, 3, 3, "#fffaf0"); l.ell(13, 4 + b, 3, 3, "#fffaf0"); l.ell(9.5, 3 + b, 3.5, 3, "#fffaf0"); l.rect(5, 5 + b, 10, 4, "#fffaf0"); }); g.rect(5, 8 + b, 10, 1, "#d8cbb8");
  return g;
}
export const flip = (cv) => { const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; const x = c.getContext("2d"); x.translate(cv.width, 0); x.scale(-1, 1); x.drawImage(cv, 0, 0); return c; };
export { bake };
