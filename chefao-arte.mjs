// Chefão da semana — desenhos em pixel art, feitos por código (arte própria do Città, sem imagem externa).
// Cada desenho é uma grade de cores; bake() transforma em canvas. Chefão novo: criar a função de desenho,
// pôr em BOSS_ART com o mesmo id de BOSSES (chefao-regras.mjs) e seguir o quadro de 100 x 84.
export const W = 176, H = 132; // tamanho da cena, em pixels do jogo
export const LINE = "#2b1512";

// ---------- pixel art: cada desenho é uma grade de cores, sem suavização ----------
export function grid(w, h) {
  const d = new Array(w * h).fill(null);
  const g = { w, h, d,
    get: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : d[y * w + x]),
    // only: pinta apenas por cima dessas cores (sombra e luz sem vazar)
    px(x, y, c, only) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; if (only && !only.includes(d[y * w + x])) return; d[y * w + x] = c; },
    rect(x, y, a, b, c, only) { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) g.px(x + i, y + j, c, only); },
    ell(cx, cy, rx, ry, c, only) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) g.px(x, y, c, only); },
    line(pts, t, c, only) { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [e, f] = pts[i], n = Math.ceil(Math.max(Math.abs(e - a), Math.abs(f - b))) || 1; for (let k = 0; k <= n; k++) { const x = a + (e - a) * k / n, y = b + (f - b) * k / n; if (t < 2) g.px(x, y, c, only); else g.ell(x, y, t / 2, t / 2, c, only); } } },
    poly(p, c, only) { const ys = p.map((q) => q[1]); for (let y = Math.min(...ys); y <= Math.max(...ys); y++) { const xs = []; p.forEach(([a, b], i) => { const [e, f] = p[(i + 1) % p.length]; if ((b <= y) !== (f <= y)) xs.push(a + (y - b) * (e - a) / (f - b)); }); xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= xs[i + 1]; x++) g.px(x, y, c, only); } },
    outline(c = LINE) { const add = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!d[y * w + x] && (g.get(x - 1, y) || g.get(x + 1, y) || g.get(x, y - 1) || g.get(x, y + 1))) add.push(y * w + x); add.forEach((i) => (d[i] = c)); return g; },
    // carimba outro desenho por cima, já com o contorno dele
    put(o, x, y) { for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) { const c = o.get(i, j); if (c) g.px(x + i, y + j, c); } return g; },
  };
  return g;
}
export function layer(g, draw) { const l = grid(g.w, g.h); draw(l); l.outline(); g.put(l, 0, 0); }

// Capangas das fases: a mesma barata, sem o chapéu nem o garfo, de máscara e com outra cor por fase.
const TINTS = [null,
  ["#4f7a3a", "#2f5226", "#7ba655", "#d9d08a", "#b3a75c", "#3f6330"],
  ["#74508f", "#4c3163", "#9a78b5", "#e0c3d6", "#b993ab", "#5f4078"],
  ["#4a6f8f", "#2f4a63", "#7497b5", "#d5dcd0", "#a9b5ab", "#3c5b77"],
  ["#a8443a", "#74261f", "#cc7059", "#f0c9a0", "#c99a6c", "#8c352c"],
  ["#6f6a62", "#48443e", "#959087", "#ddd3bf", "#b3a994", "#5a554e"]];
export const HENCH_COLORS = TINTS.length - 1;
function drawBarata(tint = 0) {
  const g = grid(100, 84), X = 49;
  const [SH, SD, SL, BE, BD, LEG] = TINTS[tint] || ["#8a3b1e", "#5f2413", "#b95a2b", "#e3a552", "#bd7a35", "#74301a"];
  const EYE = "#fff6dc", HAT = "#fffaf0", HS = "#d8cbb8", ST = "#cfd6da";
  layer(g, (l) => { // antenas
    l.line([[X - 7, 24], [X - 15, 14], [X - 27, 9], [X - 38, 13], [X - 42, 21]], 1, SH); l.line([[X + 7, 24], [X + 15, 14], [X + 25, 11], [X + 32, 15], [X + 34, 21]], 1, SH);
  });
  layer(g, (l) => { // pernas e braços
    for (const s of [-1, 1]) {
      l.line([[X + s * 10, 68], [X + s * 15, 76], [X + s * 21, 78]], 4, LEG);
      l.line([[X + s * 17, 56], [X + s * 29, 58], [X + s * 32, 67]], 4, LEG); l.line([[X + s * 32, 67], [X + s * 28, 70]], 2, LEG);
      l.line([[X + s * 16, 46], [X + s * 30, 47], [X + s * 37, 37]], 4, LEG);
    }
  });
  layer(g, (l) => { // asas e barriga
    l.ell(X, 53, 21, 24, SH); l.ell(X + 6, 57, 16, 21, SD, [SH]); l.ell(X - 13, 48, 3, 11, SL, [SH]);
    l.ell(X, 54, 14, 20, BE); l.ell(X + 7, 56, 9, 19, BD, [BE]);
    for (const y of [43, 50, 57, 64]) l.line([[X - 14, y - 1], [X - 6, y + 1], [X + 6, y + 1], [X + 14, y - 1]], 1, "#8f5320", [BE, BD]);
  });
  layer(g, (l) => { l.ell(X, 38, 18, 6, SH); l.ell(X + 7, 40, 12, 5, SD, [SH]); l.line([[X - 13, 36], [X - 4, 34]], 1, SL, [SH]); });
  layer(g, (l) => { l.ell(X, 27, 17, 11, SH); l.ell(X + 9, 31, 11, 9, SD, [SH]); l.line([[X - 13, 23], [X - 10, 20]], 2, SL, [SH]); });
  if (tint) { g.rect(X - 16, 20, 33, 10, "#33261f"); g.poly([[X + 15, 21], [X + 25, 17], [X + 24, 23], [X + 15, 26]], "#33261f"); } // máscara
  // rosto bravo
  for (const s of [-1, 1]) { g.ell(X + s * 7, 25, 4.6, 5, LINE); g.ell(X + s * 7, 25, 3.6, 4, EYE); g.rect(X + s * 5 - 1, 25, 3, 3, "#c22a22"); g.px(X + s * 5, 26, LINE); g.poly([[X + s * 2, 23], [X + s * 13, 18], [X + s * 13, 21], [X + s * 2, 26]].map(([a, b]) => [a, b - 1]), SD); g.line([[X + s * 3, 24], [X + s * 12, 20]], 1, LINE); }
  g.poly([[X - 9, 32], [X + 9, 32], [X + 6, 37], [X - 6, 37]], LINE); for (const x of [-7, -3, 1, 5]) g.rect(X + x, 32, 2, 2, EYE); g.rect(X - 4, 36, 2, 1, EYE); g.rect(X + 2, 36, 2, 1, EYE);
  if (!tint) layer(g, (l) => { // chapéu de cozinheiro roubado
    l.ell(X - 7, 8, 6, 6, HAT); l.ell(X + 7, 8, 6, 6, HAT); l.ell(X, 6, 7, 5.5, HAT); l.rect(X - 9, 9, 19, 8, HAT); l.ell(X + 9, 10, 4, 4, HS, [HAT]); l.rect(X + 5, 11, 5, 6, HS, [HAT]); l.rect(X - 4, 9, 1, 5, HS); l.rect(X + 1, 9, 1, 5, HS); l.rect(X - 9, 14, 19, 1, HS); l.rect(X - 7, 11, 2, 1, "#a6483a"); 
  });
  if (!tint) layer(g, (l) => { // garfo roubado
    const f = X + 39; l.rect(f - 1, 24, 3, 32, ST); l.rect(f + 1, 24, 1, 32, "#98a3a9"); l.rect(f - 4, 19, 9, 5, ST); for (const x of [-4, 0, 4]) l.rect(f + x, 11, 1, 9, ST);
  });
  layer(g, (l) => l.ell(X + 38, 38, 3.4, 3, LEG)); 
  if (!tint) layer(g, (l) => { l.poly([[4, 30], [15, 26], [17, 35], [8, 38]], "#f0c25e"); l.ell(9, 32, 1.4, 1.4, "#c98a2c"); l.ell(13, 30, 1, 1, "#c98a2c"); }); // queijo
  layer(g, (l) => l.ell(X - 37, 38, 3.4, 3, LEG));
  return g;
}

function drawCapy(gear) { // de costas, com o focinho virado para o chefão
  const g = grid(106, 80), gold = !!gear.lendaria;
  const F = "#a8774f", FD = "#825334", FL = "#c4946a", SN = "#8a5a3a", BO = "#8a3b36", BD = "#5e2622", CR = "#f6e6cd";
  const M = gold ? ["#e6b64c", "#fff0b0", "#a9771f"] : ["#c5ccd2", "#f4f8fa", "#8391a0"];
  layer(g, (l) => { l.ell(41, 66, 27, 25, F); l.ell(53, 70, 17, 22, FD, [F]); l.ell(24, 58, 5, 10, FL, [F]); });
  if (gear.capa) layer(g, (l) => { // capa de guardanapo
    l.poly([[25, 47], [58, 47], [70, 80], [12, 80]], BO); l.poly([[50, 47], [58, 47], [70, 80], [57, 80]], BD);
    l.line([[34, 50], [27, 80]], 2, BD, [BO]);
    if (gold) { l.line([[13, 70], [30, 73], [55, 73], [69, 70]], 3, M[0], [BO, BD]); }
    else { l.line([[16, 64], [30, 66], [52, 66], [66, 64]], 2, CR, [BO, BD]); l.line([[14, 71], [30, 73], [52, 73], [68, 71]], 1, CR, [BO, BD]); for (const x of [32, 41, 50]) l.line([[x, 60], [x + (x - 41) / 5, 80]], 1, CR, [BO, BD]); }
  });
  layer(g, (l) => { l.ell(27, 16, 5, 5, FD); l.ell(27, 17, 2.4, 2.4, "#d99c86"); l.ell(54, 15, 4.5, 4.5, FD); });
  layer(g, (l) => { // cabeça e focinho
    l.ell(62, 35, 11, 9, SN); l.rect(23, 22, 37, 20, F); l.ell(41, 24, 19, 11, F); l.ell(41, 39, 19, 10, F);
    l.ell(48, 44, 16, 6, FD, [F]); l.ell(30, 22, 7, 4, FL, [F]); l.rect(23, 28, 2, 9, FL, [F]);
    l.ell(65, 32, 6, 3, "#a26d49", [SN]);
  });
  g.rect(69, 31, 2, 2, LINE); g.line([[66, 40], [70, 39]], 1, LINE); // nariz e boca
  g.rect(56, 25, 3, 5, LINE); g.px(57, 25, "#fff"); if (!gold) g.line([[53, 22], [58, 23]], 1, FD); g.rect(55, 33, 3, 2, "#dc9277");
  for (const [x, y] of [[34, 34], [38, 38], [31, 40], [43, 33]]) g.rect(x, y, 1, 3, FD);
  if (gear.capa) layer(g, (l) => { l.poly([[24, 45], [60, 45], [58, 51], [27, 51]], BO); l.rect(27, 49, 32, 2, BD, [BO]); });
  if (gold) { const l = grid(g.w, g.h); // elmo escorredor dourado
    l.line([[23, 19], [14, 17], [14, 10], [22, 10]], 3, M[0]); l.line([[60, 19], [69, 17], [69, 10], [61, 10]], 3, M[2]);
    l.ell(41, 21, 20, 16, M[0]); l.rect(20, 21, 43, 20, null); l.ell(52, 18, 11, 14, M[2], [M[0]]); l.ell(30, 13, 5, 3, M[1], [M[0]]);
    for (const [x, y] of [[41, 9], [34, 12], [48, 12], [30, 17], [38, 16], [46, 16], [54, 17]]) l.rect(x, y, 2, 2, "#6b4711");
    l.rect(18, 20, 47, 4, M[1]); l.rect(18, 23, 47, 1, M[0]);
    l.poly([[34, 6], [33, 0], [37, 3], [41, 0], [45, 3], [49, 0], [48, 6]], M[1]); l.rect(40, 3, 3, 3, "#c22a3f");
  l.outline(); g.put(l, 0, 0); }
  if (!gear.espada) layer(g, (l) => l.ell(67, 56, 5, 8, FD));
  if (!gear.escudo) layer(g, (l) => l.ell(15, 60, 5, 9, F));
  if (!gold) layer(g, (l) => { l.rect(40, 7, 2, 7, "#4f8a3a"); l.ell(45, 6, 4, 2.5, "#7cc25a"); l.ell(36, 8, 4, 2.5, "#6ab04c"); }); // folhinha
  if (gear.escudo) layer(g, (l) => { // escudo de tampa
    l.ell(14, 60, 14, 15, M[2]); l.ell(13, 59, 12, 13, M[0]); l.ell(14, 60, 8, 9, M[2]); l.ell(14, 60, 7, 8, M[0]); l.line([[5, 57], [7, 51], [12, 48]], 2, M[1]); l.ell(14, 60, 4, 4, gold ? BO : "#3a2c24"); l.rect(12, 58, 2, 1, gold ? M[1] : "#9c8a78");
    for (const [x, y] of [[2, 60], [26, 60], [14, 47], [14, 73]]) l.rect(x, y, 1, 1, M[1]);
  });
  return g;
}

// Espada e mão em separado, para o braço girar no golpe. pose: mão (x, y) e giro em graus.
const POSES = { parada: null, sobe: [77, 37, -32], corta: [90, 44, 48], fim: [90, 58, 96] };
export const OX = 20, OY = 40; // folga do quadro da espada em volta da capivara
function drawSword(gear, pose) {
  const gold = !!gear.lendaria, F = "#a8774f", FD = "#825334", BO = "#8a3b36", BD = "#5e2622";
  const M = gold ? ["#e6b64c", "#fff0b0", "#a9771f"] : ["#c5ccd2", "#f4f8fa", "#8391a0"];
  const g = grid(106, 80);
  layer(g, (l) => { // espada saca-rolhas
    for (let i = 0; i < 6; i++) { const y = 40 - i * 5, x = 82 + i, r = i > 4 ? 3 : 5; l.line([[x - r, y], [x + r, y - 4]], 3, M[0]); l.line([[x - r + 1, y - 1], [x + r - 1, y - 5]], 1, M[1]); l.line([[x + r, y - 4], [x - r + 1, y - 5]], 1, M[2]); }
    l.poly([[86, 11], [90, 11], [91, 2]], M[1]); l.rect(81, 41, 3, 6, M[0]);
  });
  layer(g, (l) => { const w = gold ? BO : "#b0703a", d = gold ? BD : "#7a4720"; l.rect(71, 46, 21, 5, w); l.rect(70, 47, 23, 3, w); l.rect(71, 49, 21, 2, d, [w]); l.rect(79, 51, 4, 12, d); l.rect(78, 62, 6, 6, "#dcb98a"); });
  layer(g, (l) => { l.ell(80, 56, 5, 4.5, F); l.rect(78, 53, 1, 6, FD); l.rect(81, 53, 1, 6, FD); });
  const out = grid(170, 140);
  if (!pose) return out.put(g, OX, OY);
  const [hx, hy, deg] = pose, c = Math.cos(deg * Math.PI / 180), n = Math.sin(deg * Math.PI / 180);
  layer(out, (l) => { l.line([[62 + OX, 57 + OY], [hx + OX, hy + OY]], 8, F); l.line([[63 + OX, 60 + OY], [hx + OX, hy + 3 + OY]], 2, FD, [F]); });
  // gira em volta da mão (80, 56); o contorno é refeito depois, para não furar
  layer(out, (l) => { for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) { const u = x - OX - hx, v = y - OY - hy, k = g.get(Math.round(80 + u * c + v * n), Math.round(56 - u * n + v * c)); if (k && k !== LINE) l.px(x, y, k); } });
  return out;
}

function drawBack() { // cozinha do boteco ao fundo
  const g = grid(W, H);
  g.rect(0, 0, W, H, "#fbeccb");
  for (let y = 0; y < 72; y += 9) { g.rect(0, y, W, 1, "#f3dfb8"); for (let x = (y / 9 % 2) * 9; x < W; x += 18) g.rect(x, y, 1, 9, "#f3dfb8"); }
  // prateleira de garrafas
  const cols = ["#c98d86", "#a9b98d", "#e2bd78", "#c98d86", "#b7a5a0"];
  for (let i = 0; i < 9; i++) { const x = 92 + i * 9 + (i % 3), h = 12 + (i * 5) % 4, c = cols[i % 5]; g.rect(x, 22 - h, 5, h, c); g.rect(x + 1, 22 - h - 5, 3, 5, c); g.rect(x + 1, 22 - h + 5, 3, 4, "#fff4da"); }
  g.rect(88, 22, 88, 3, "#d2a273"); g.rect(88, 25, 88, 1, "#b98a5d");
  // rodapé e piso xadrez em perspectiva
  g.rect(0, 70, W, 4, "#dcb483"); g.rect(0, 74, W, 1, "#b98a5d");
  for (let y = 75; y < H; y++) { const z = 34 / (y - 62), r = Math.floor(z * 5); for (let x = 0; x < W; x++) if ((Math.floor((x - W / 2) * z / 12 + 50) + r) % 2) g.px(x, y, "#efd3a4"); else g.px(x, y, "#f8e4bd"); }
  // mesa redonda do chefão
  g.ell(127, 88, 44, 9, "#a8713f"); g.ell(127, 86, 44, 9, "#7a4a28"); g.ell(127, 85, 43, 8, "#d39a5e"); g.ell(127, 84, 36, 6, "#e0ad70");
  g.ell(127, 84, 24, 4, "#b98049");
  // tapete da capivara
  g.ell(44, 133, 60, 12, "#5e2622"); g.ell(44, 134, 57, 11, "#a24a42");
  return g;
}

export const BOSS_ART = { barata: () => drawBarata() };
const drawFoe = (id, tint) => (tint ? drawBarata(tint) : (BOSS_ART[id] || BOSS_ART.barata)());

export function bake(g, flat) {
  const c = document.createElement("canvas"); c.width = g.w; c.height = g.h;
  const x = c.getContext("2d");
  g.d.forEach((v, i) => { if (v) { x.fillStyle = flat || v; x.fillRect(i % g.w, Math.floor(i / g.w), 1, 1); } });
  return c;
}
/** gear = peças da capivara ({ capa, escudo, espada, lendaria }, de gearFor). */
export function buildArt(bossId, gear = {}, tint = 0) {
  const boss = drawFoe(bossId, tint), capy = drawCapy(gear);
  const art = { back: bake(drawBack()), boss: bake(boss), bossW: bake(boss, "#ffffff"), capy: bake(capy), capyW: bake(capy, "#ffffff"), sword: {} };
  if (gear.espada) for (const k in POSES) { const w = drawSword(gear, POSES[k]); art.sword[k] = [bake(w), bake(w, "#ffffff")]; }
  return art;
}
/** Desenho parado do chefão, para o cartão da Academia. */
export function bossCanvas(bossId, tint = 0) { return bake(drawFoe(bossId, tint)); }
