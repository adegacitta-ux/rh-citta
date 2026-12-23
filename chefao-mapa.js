// Mapa de fases da Academia: um caminho por curso, uma parada por aula, e a capivara andando entre elas.
// Pixel art própria do Città. mapPhases (pura, testada em chefao.test.mjs) diz o estado de cada parada:
//   weak = aula aprovada, mas falta força (XP) para o capanga
//   won = fase conquistada · open = aula aprovada, batalha liberada · next = aula a fazer · locked = aula ainda fechada
import { forceNeeded } from "./chefao-regras.mjs?v=20261223-ofensiva1";
import { grid, layer, bake, LINE } from "./chefao-arte.mjs?v=20261223-ofensiva1";

export function mapPhases(rows = [], { cleared = {}, opened = {}, force = 0 } = {}) {
  return rows.map((r, i) => {
    const id = r.lesson.id, need = forceNeeded(i + 1);
    const state = r.passed ? (cleared[id] ? "won" : opened[id] || force >= need ? "open" : "weak") : r.state === "locked" ? "locked" : "next";
    return { lesson: r.lesson, number: i + 1, need, state };
  });
}
/** Onde a capivara começa: a primeira fase por conquistar; com tudo conquistado, a última. */
export function startPhase(phases) { const i = phases.findIndex((p) => p.state !== "won"); return i < 0 ? phases.length - 1 : i; }

export const MAP_W = 176, STEP = 46, TOP = 34;
const XS = [44, 128, 72, 138, 50, 116];
export const nodeAt = (i) => ({ x: XS[i % XS.length], y: TOP + i * STEP });
export const mapHeight = (n) => TOP + (n - 1) * STEP + 34;
// Curva em S entre duas paradas (a mesma para desenhar o caminho e para andar).
export function pathPoint(a, b, t) { const e = t * t * (3 - 2 * t); return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * t }; }

const THEMES = {
  vinhedo: { base: "#8fb760", dot: "#7aa24e", light: "#a4c877", road: "#ecd3a0", edge: "#b98f58", deco: [drawVines, drawBarrel, drawTree] },
  cozinha: { base: "#f1d7ae", dot: "#e4c391", light: "#f8e6c6", road: "#a5544b", edge: "#713c36", deco: [drawTable, drawPan, drawPlant] },
};
const themeOf = (course, i) => (/vinho/i.test(`${course?.id} ${course?.title}`) ? THEMES.vinhedo : /cozinha|sal[aã]o|boas/i.test(`${course?.id} ${course?.title}`) ? THEMES.cozinha : Object.values(THEMES)[i % 2]);

function drawVines() { const g = grid(38, 24); layer(g, (l) => { for (const y of [3, 12]) { l.rect(1, y + 4, 36, 1, "#7a4f2c"); for (const x of [3, 14, 25]) { l.ell(x + 4, y + 2, 5, 3, "#4f8a3a"); l.ell(x + 2, y + 1, 2, 1, "#74b04f"); l.ell(x + 4, y + 7, 2.4, 2.6, "#6d3a72"); l.px(x + 3, y + 6, "#a56fae"); } } }); return g; }
function drawBarrel() { const g = grid(22, 20); layer(g, (l) => { l.ell(11, 10, 9, 8, "#a86a35"); l.ell(14, 12, 6, 6, "#8a5327", ["#a86a35"]); l.rect(2, 6, 18, 2, "#5f5148", ["#a86a35", "#8a5327"]); l.rect(2, 13, 18, 2, "#5f5148", ["#a86a35", "#8a5327"]); l.ell(11, 10, 1.4, 1.4, "#3a2417"); }); return g; }
function drawTree() { const g = grid(24, 28); layer(g, (l) => { l.rect(10, 18, 4, 9, "#7a4f2c"); l.ell(12, 11, 10, 9, "#4f8a3a"); l.ell(16, 14, 6, 6, "#3c7030", ["#4f8a3a"]); l.ell(8, 7, 3, 2, "#74b04f"); }); return g; }
function drawTable() { const g = grid(36, 26); layer(g, (l) => { l.rect(16, 14, 4, 10, "#7a4a28"); l.ell(18, 24, 7, 1.6, "#7a4a28"); l.ell(18, 11, 16, 7, "#8a3b36"); l.ell(18, 10, 15, 6, "#b3564e"); }); layer(g, (l) => { l.ell(11, 9, 5, 2.4, "#fff6dc"); l.ell(11, 9, 2.6, 1.2, "#e0962c"); }); layer(g, (l) => { l.rect(23, 3, 3, 7, "#4f8a3a"); l.rect(24, 0, 1, 3, "#4f8a3a"); l.rect(23, 5, 3, 2, "#fff6dc"); }); return g; }
function drawPan() { const g = grid(32, 18); layer(g, (l) => { l.rect(18, 6, 13, 3, "#7a4a28"); l.ell(10, 8, 9, 7, "#59636e"); l.ell(10, 7, 7, 5, "#33393f"); }); layer(g, (l) => { l.ell(10, 7, 4.4, 3, "#fffaf0"); l.ell(10, 7, 1.7, 1.4, "#f2b63c"); }); return g; }
function drawPlant() { const g = grid(20, 26); layer(g, (l) => { l.ell(10, 8, 8, 7, "#4f8a3a"); l.ell(6, 5, 2, 2, "#74b04f"); l.poly([[4, 15], [16, 15], [14, 25], [6, 25]], "#b3643f"); l.rect(4, 15, 13, 2, "#d08258"); }); return g; }

// Capivara pequena, de lado, em dois passos. peças: capa, escudo, espada e dourado aparecem no mapa também.
function drawWalker(step, gear = {}) {
  const g = grid(34, 28), F = "#a8774f", FD = "#825334", gold = !!gear.lendaria;
  layer(g, (l) => { const a = step ? 2 : 0; for (const [x, k] of [[8, FD], [18, FD], [11, F], [21, F]]) l.rect(x + (k === F ? a : -a / 2), 20, 4, 6, k); });
  layer(g, (l) => { l.ell(15, 16, 10, 7, F); l.ell(15, 20, 9, 3, FD, [F]); });
  if (gear.capa) layer(g, (l) => { l.poly([[19, 9], [8, 10], [2 - step, 20], [14, 21]], "#8a3b36"); l.line([[3, 18], [14, 19]], 1, gold ? "#e6b64c" : "#f6e6cd", ["#8a3b36"]); });
  layer(g, (l) => { l.ell(20, 4, 2, 2, FD); l.rect(17, 5, 12, 10, F); l.ell(27, 11, 5, 4, "#8a5a3a"); });
  g.rect(24, 7, 2, 3, LINE); g.px(24, 7, "#fff"); g.px(31, 9, LINE); g.px(30, 9, LINE);
  if (gold) layer(g, (l) => { l.ell(22, 4, 7, 4, "#e6b64c"); l.rect(14, 5, 17, 4, null); l.rect(14, 5, 16, 1, "#fff0b0"); });
  if (gear.escudo) layer(g, (l) => { l.ell(15, 17, 4.4, 4.4, gold ? "#e6b64c" : "#c5ccd2"); l.ell(15, 17, 1.4, 1.4, gold ? "#8a3b36" : "#3a2c24"); });
  return g;
}

function drawGround(course, index, phases) {
  const T = themeOf(course, index), n = phases.length, h = mapHeight(n), g = grid(MAP_W, h);
  g.rect(0, 0, MAP_W, h, T.base);
  for (let y = 2; y < h; y += 9) for (let x = (y * 7) % 13; x < MAP_W; x += 17) { g.rect(x, y, 2, 1, T.dot); if ((x + y) % 3 === 0) g.rect(x + 7, y + 4, 1, 1, T.light); }
  const road = (r, c) => { for (let i = 1; i < n; i++) { const a = nodeAt(i - 1), b = nodeAt(i); for (let t = 0; t <= 1; t += 0.01) { const p = pathPoint(a, b, t); g.ell(p.x, p.y, r, r * 0.8, c); } } };
  road(8, T.edge); road(6, T.road);
  // enfeites no lado vazio de cada parada
  phases.forEach((p, i) => { const { x, y } = nodeAt(i), d = T.deco[(i + index) % T.deco.length](), left = x > MAP_W / 2; g.put(d, left ? 8 + (i * 5) % 12 : MAP_W - d.w - 8 - (i * 5) % 10, y - Math.floor(d.h / 2) - 2); });
  // paradas
  for (let i = 0; i < n; i++) {
    const { x, y } = nodeAt(i), c = { won: ["#e6b64c", "#fff0b0"], open: ["#c9423a", "#f08a72"], weak: ["#7d6a9c", "#a796c2"], next: ["#fff8e7", "#ffffff"], locked: ["#a79c90", "#c4bbb0"] }[phases[i].state];
    layer(g, (l) => { l.ell(x, y + 3, 14, 11, "#5e2622"); l.ell(x, y, 14, 11, c[0]); l.line([[x - 9, y - 4], [x - 4, y - 8]], 2, c[1], [c[0]]); });
  }
  return bake(g);
}

/** Desenha um mundo (curso). onPick(i) avisa a parada escolhida depois que a capivara chega nela. */
export function mountWorld(host, { course, index, phases, gear, at, onPick }) {
  const SCALE = 4, still = !!globalThis.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
  const h = mapHeight(phases.length), ground = drawGround(course, index, phases), feet = [0, 1].map((s) => bake(drawWalker(s, gear)));
  const label = { won: "fase conquistada", open: "batalha liberada", weak: "falta força", next: "aula a fazer", locked: "fechada" };
  host.innerHTML = `<canvas width="${MAP_W * SCALE}" height="${h * SCALE}" aria-hidden="true"></canvas>`;
  const ctx = host.querySelector("canvas").getContext("2d");
  let pos = at, me = { ...nodeAt(at) }, flip = false, walking = false;
  phases.forEach((p, i) => {
    const b = document.createElement("button"), n = nodeAt(i);
    b.type = "button"; b.className = `cf-node is-${p.state}`; b.style.left = (n.x / MAP_W) * 100 + "%"; b.style.top = (n.y / h) * 100 + "%";
    b.textContent = p.state === "won" ? "★" : String(p.number);
    b.setAttribute("aria-label", `Fase ${p.number}: ${p.lesson.title} (${label[p.state]})`);
    b.onclick = () => walk(i);
    host.append(b);
  });
  const buttons = [...host.querySelectorAll(".cf-node")];
  const mark = () => buttons.forEach((b, i) => (i === pos ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
  function draw(now) {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ground, 0, 0);
    const f = feet[walking ? Math.floor(now / 130) % 2 : 0], y = Math.round(me.y - 34 + (walking || still ? 0 : Math.floor(now / 560) % 2)), x = Math.round(me.x - 17);
    if (flip) { ctx.save(); ctx.translate(x + 34, y); ctx.scale(-1, 1); ctx.drawImage(f, 0, 0); ctx.restore(); } else ctx.drawImage(f, x, y);
  }
  async function walk(to) {
    if (walking) return;
    walking = true;
    while (pos !== to && !still) {
      const next = pos + Math.sign(to - pos), a = nodeAt(pos), b = nodeAt(next);
      flip = b.x < a.x;
      await new Promise((r) => { const t0 = performance.now(); const go = () => { const t = Math.min(1, (performance.now() - t0) / 520); me = pathPoint(a, b, t); if (t < 1 && host.isConnected) setTimeout(go, 16); else r(); }; go(); });
      pos = next;
    }
    pos = to; me = { ...nodeAt(to) }; walking = false; mark();
    if (host.isConnected) onPick(to);
  }
  let last = 0;
  const loop = (t) => { if (!host.isConnected) return; if (t - last > 40) { last = t; draw(t); } requestAnimationFrame(loop); };
  mark(); draw(0); requestAnimationFrame(loop);
}
