// Cozinha explorável (Academia › Treino): a capivara anda pela cozinha e encosta na Baratinha para começar o treino.
// Só mostra e move: quem sorteia as perguntas e liga o XP turbinado é a função chefaoBatalha. Desenhos em cozinha-arte.mjs.
import { T, COLS, ROWS, room, furniture, capy, barata, cozinheira, flip, bake } from "./cozinha-arte.mjs?v=20261223-cozinha1";

const VW = 176, VH = 176, STEP = 165; // tamanho da janela do jogo e tempo de cada passo
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DIRS = { cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0] };

// Móveis: quadradinho de baixo à esquerda, largura e fundo em quadradinhos, e o que a capivara descobre ali.
const THINGS = [
  { art: "geladeira", x: 1, y: 2, w: 2, tip: "Geladeira a 4 °C. Está certo: tem que ficar em 4 °C ou menos." },
  { art: "fogao", x: 4, y: 2, w: 3, tip: "Molho no fogo! O centro do alimento precisa chegar a 75 °C." },
  { art: "bancada", x: 7, y: 2, w: 2, tip: "Cru e pronto não se misturam. Troque ou lave a tábua e a faca entre um e outro." },
  { art: "pia", x: 9, y: 2, w: 2, tip: "Hora de lavar as mãos: de 40 a 60 segundos, com sabonete." },
  { art: "prateleira", x: 12, y: 2, w: 3, tip: "Todo pote tem etiqueta: o que é, a data do preparo e o usar até." },
  { art: "mesa", x: 5, y: 8, w: 6, d: 2, tip: "Pizza e tábua de frios prontas para a mesa 7. Pegue os pratos sempre pela borda!" },
  { art: "lixo", x: 1, y: 8, w: 1, tip: "Tampa fechada, muito bem. Lixo aberto chama a Barata." },
  { art: "lixo", x: 1, y: 9, w: 1, same: 6 },
  { art: "caixas", x: 14, y: 6, w: 1, tip: "Caixas do estoque. Primeiro que vence, primeiro que sai." },
  { art: "caixas", x: 14, y: 7, w: 1, same: 8 },
  { art: "barril", x: 1, y: 13, w: 1 }, { art: "barril", x: 2, y: 13, w: 1 },
];
const TIPS = THINGS.filter((t) => t.tip).length;
const solid = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => (y < 3 || y > 13 || x < 1 || x > 14 ? -1 : null)));
THINGS.forEach((t, i) => { for (let y = 0; y < (t.d || 1); y++) for (let x = 0; x < t.w; x++) solid[t.y - y][t.x + x] = t.same ?? i; });
const COOK = { x: 11, y: 4 }; solid[COOK.y][COOK.x] = "cook";
const DOORS = [{ at: (x, y) => y === 14 && (x === 7 || x === 8), text: ["A porta do salão ainda está fechada.", "Hoje o trabalho é aqui na cozinha!"] }, { at: (x, y) => x === 15 && (y === 10 || y === 11), text: ["Porta da adega. Está trancada."] }];
export const free = (x, y) => solid[y]?.[x] === null;

export function route(me, tx, ty) { // caminho mais curto até o lugar, ou até o lado do móvel tocado
  const done = (x, y) => (free(tx, ty) ? x === tx && y === ty : Math.abs(x - tx) + Math.abs(y - ty) === 1);
  const from = new Map([[me.y * COLS + me.x, null]]), q = [[me.x, me.y]];
  while (q.length) {
    const [x, y] = q.shift();
    if (done(x, y)) { const path = []; let k = y * COLS + x; while (from.get(k)) { const [d, prev] = from.get(k); path.unshift(d); k = prev; } return path; }
    for (const d in DIRS) { const nx = x + DIRS[d][0], ny = y + DIRS[d][1], k = ny * COLS + nx; if (free(nx, ny) && !from.has(k)) { from.set(k, [d, y * COLS + x]); q.push([nx, ny]); } }
  }
  return null;
}

/** host: onde a cozinha aparece. talked: já conversou com a cozinheira outra vez. onTalk: conversou agora. fight(arena): faz a batalha do treino e responde se venceu. */
export function mountKitchen(host, { talked = false, onTalk, fight }) {
  const off = new AbortController(), root = document.createElement("div"), $ = (q) => root.querySelector(q);
  root.className = "cz"; host.replaceChildren(root);
  const G = { me: { x: 7, y: 12, px: 7, py: 12, dir: "cima", step: 0 }, bug: null, found: new Set(), talked, won: false, path: [], goal: null, held: null, busy: true, fx: 0 };
  const spawnBug = () => { G.bug = { x: 3, y: 5, px: 3, py: 5, step: 0, next: 0 }; };

  root.innerHTML = `<div class="cz-hud"><b class="cz-missao"></b><span class="cz-dicas"></span></div>
    <div class="cz-tela"><canvas role="img" aria-label="Cozinha do Città vista de cima, com a capivara, a cozinheira e a Baratinha"></canvas><div class="cz-fala" role="status" hidden><p></p><i aria-hidden="true">▼</i></div></div>
    <div class="cz-controles"><div class="cz-pad" role="group" aria-label="Direções">${[["cima", "▲"], ["esquerda", "◀"], ["direita", "▶"], ["baixo", "▼"]].map(([d, s]) => `<span class="cz-${d}" data-d="${d}">${s}</span>`).join("")}<em></em></div>
    <button type="button" class="cz-acao"><b>A</b><small>Ver / falar</small></button></div>
    <p class="cz-ajuda">Use as setas ou toque num lugar da cozinha para a capivara ir até lá.</p>`;
  const cv = $(".cz-tela canvas"), ctx = cv.getContext("2d"), box = $(".cz-fala"), pad = $(".cz-pad");
  const SCALE = Math.max(2, Math.min(4, Math.ceil((Math.min(480, innerWidth) * Math.min(3, devicePixelRatio || 1)) / VW)));
  cv.width = VW * SCALE; cv.height = VH * SCALE;
  const art = { room: bake(room()), things: THINGS.map((t) => bake(furniture[t.art]())), me: { baixo: [0, 1].map((s) => bake(capy("baixo", s))), cima: [0, 1].map((s) => bake(capy("cima", s))), direita: [0, 1].map((s) => bake(capy("lado", s))) }, bug: [0, 1].map((s) => bake(barata(s))), cook: [0, 1].map((s) => bake(cozinheira(s))) };
  art.me.esquerda = art.me.direita.map(flip);

  function hud() {
    $(".cz-missao").textContent = G.won ? (G.found.size === TIPS ? "Cozinha completa!" : "Baratinha vencida!") : G.talked ? "Pegue a Baratinha!" : "Fale com a cozinheira";
    $(".cz-dicas").textContent = `Descobertas: ${G.found.size} de ${TIPS}`;
  }

  // ---------- falas ----------
  let advance = null;
  async function talk(lines) {
    G.busy = true; G.held = null; G.path = []; box.hidden = false;
    const p = box.querySelector("p");
    for (const line of lines) {
      let fast = false; box.classList.remove("pronta"); advance = () => { fast = true; };
      for (let i = 1; i <= line.length && !fast; i++) { p.textContent = line.slice(0, i); await sleep(18); }
      p.textContent = line; box.classList.add("pronta");
      await new Promise((r) => { advance = r; });
    }
    advance = null; box.hidden = true; G.busy = false;
  }
  function lookAt(x, y) {
    const s = solid[y]?.[x], door = DOORS.find((d) => d.at(x, y));
    if (door) return talk(door.text);
    if (s === "cook") return cookTalk();
    if (typeof s === "number" && s >= 0 && THINGS[s].tip) { G.found.add(s); hud(); return talk([THINGS[s].tip, ...(G.found.size === TIPS && !G.allTips ? [(G.allTips = true, "Você descobriu tudo o que a cozinha tinha para ensinar!")] : [])]); }
    return null;
  }
  async function cookTalk() {
    if (G.won) return talk(["Minha cozinha está limpa de novo. Valeu, capivara!"]);
    const first = !G.talked; G.talked = true; onTalk?.(); hud();
    await talk(first ? ["Que bom que você chegou! Tem uma Baratinha solta na minha cozinha.", "Encoste nela para começar a batalha. Ela foge, então tente encurralar!"] : ["A Baratinha ainda está por aí. Ela costuma ficar perto do lixo."]);
  }
  function action() {
    if (advance) return advance();
    if (G.busy || moving) return;
    const [dx, dy] = DIRS[G.me.dir]; lookAt(G.me.x + dx, G.me.y + dy);
  }

  // ---------- andar ----------
  let moving = null; // { fx, fy, t0 }
  function tryStep(dir, now) {
    const m = G.me, [dx, dy] = DIRS[dir], x = m.x + dx, y = m.y + dy; m.dir = dir;
    if (!free(x, y)) return false;
    moving = { fx: m.x, fy: m.y, t0: now }; m.x = x; m.y = y; m.step ^= 1; return true;
  }
  function bugThink(now) {
    const b = G.bug; if (!b || now < b.next) return;
    const near = Math.abs(b.x - G.me.x) + Math.abs(b.y - G.me.y), opts = Object.values(DIRS).map(([dx, dy]) => [b.x + dx, b.y + dy]).filter(([x, y]) => free(x, y) && !(x === G.me.x && y === G.me.y));
    const scared = near <= 4 && G.talked, wait = scared ? 290 : 340;
    if (!opts.length || (!scared && Math.random() < 0.3)) { b.next = now + 500; return; }
    const away = ([x, y]) => Math.abs(x - G.me.x) + Math.abs(y - G.me.y);
    const [x, y] = scared && Math.random() < 0.8 ? opts.sort((p, q) => away(q) - away(p))[0] : opts[Math.floor(Math.random() * opts.length)];
    b.from = [b.x, b.y, now, wait]; b.x = x; b.y = y; b.step ^= 1; b.next = now + wait + (scared && Math.random() < 0.35 ? 420 : 0); // às vezes ela cansa
  }

  // ---------- batalha: o treino que já existe, com perguntas e bônus decididos no servidor ----------
  async function encounter() {
    G.busy = true; G.held = null; G.path = []; paintPad();
    G.alert = performance.now(); await sleep(650);
    G.fx = performance.now(); await sleep(620);
    running = false; root.hidden = true;
    const arena = document.createElement("div"); arena.className = "cf-game"; root.after(arena);
    const won = await fight(arena);
    if (!host.isConnected) return;
    arena.remove(); root.hidden = false; G.fx = 0; G.alert = 0; moving = null; G.won = won;
    if (won) G.bug = null; else { spawnBug(); if (Math.abs(G.me.x - 3) + Math.abs(G.me.y - 5) < 5) Object.assign(G.bug, { x: 13, y: 12, px: 13, py: 12 }); }
    hud(); G.busy = false; start(); (host.previousElementSibling || host).scrollIntoView({ block: "start" });
    talk(won ? ["A Baratinha foi embora! Fale com a cozinheira."] : ["A Baratinha escapou. Respire e tente de novo!"]);
  }

  // ---------- desenho ----------
  const lerp = (a, b, p) => a + (b - a) * p;
  let running = false;
  function frame(now) {
    if (!running) return;
    if (!host.isConnected) { running = false; off.abort(); return; } // saiu da cozinha
    requestAnimationFrame(frame);
    if (!root.offsetParent) { if (G.held) { G.held = null; paintPad(); } return; } // outra aba do app aberta
    const m = G.me; let p = 1; G.stepped = !!moving;
    if (moving) { p = Math.min(1, (now - moving.t0) / STEP); m.px = lerp(moving.fx, m.x, p); m.py = lerp(moving.fy, m.y, p); if (p >= 1) moving = null; }
    if (!G.busy) {
      bugThink(now);
      if (!moving) {
        if (G.talked && G.bug && Math.abs(G.bug.x - m.x) + Math.abs(G.bug.y - m.y) <= 1) encounter();
        else if (G.held) { G.path = []; G.goal = null; tryStep(G.held, now); }
        else if (G.path.length) tryStep(G.path.shift(), now);
        else if (G.goal) { const [x, y] = G.goal; G.goal = null; const d = Object.keys(DIRS).find((k) => DIRS[k][0] === x - m.x && DIRS[k][1] === y - m.y); if (d) { m.dir = d; lookAt(x, y); } }
      }
    }
    if (G.bug?.from) { const [fx, fy, t0, d] = G.bug.from, q = Math.min(1, (now - t0) / d); G.bug.px = lerp(fx, G.bug.x, q); G.bug.py = lerp(fy, G.bug.y, q); } else if (G.bug) { G.bug.px = G.bug.x; G.bug.py = G.bug.y; }
    draw(now);
  }
  function draw(now) {
    const m = G.me, camX = Math.round(Math.max(0, Math.min(COLS * T - VW, m.px * T + 8 - VW / 2)) * SCALE) / SCALE, camY = Math.round(Math.max(0, Math.min(ROWS * T - VH, m.py * T + 8 - VH / 2)) * SCALE) / SCALE;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.imageSmoothingEnabled = false; ctx.translate(-camX, -camY);
    ctx.drawImage(art.room, 0, 0);
    const list = THINGS.map((t, i) => [t.y * T + T - 0.5, () => ctx.drawImage(art.things[i], t.x * T, (t.y + 1) * T - art.things[i].height)]);
    const actor = (img, px, py, dy = 0) => list.push([py * T + T, () => { ctx.fillStyle = "rgba(60,25,15,.22)"; ctx.beginPath(); ctx.ellipse(px * T + 8, py * T + 14, 7, 2.6, 0, 0, 7); ctx.fill(); ctx.drawImage(img, Math.round(px * T + 8 - img.width / 2), Math.round(py * T + 16 - img.height + dy)); }]);
    actor(art.cook[Math.floor(now / 600) % 2], COOK.x, COOK.y);
    if (G.bug) actor(art.bug[Math.floor(now / 110) % 2], G.bug.px, G.bug.py);
    actor(art.me[m.dir][moving ? Math.floor(now / 90) % 2 : 0], m.px, m.py);
    list.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
    if (!G.talked) mark(COOK.x, COOK.y - 1.1 + Math.sin(now / 220) * 0.08, "!");
    if (G.alert) mark(m.px, m.py - 0.8, "!");
    if (G.goal || G.path.length) { const [x, y] = G.goal || G.target; ctx.strokeStyle = "#713c36"; ctx.lineWidth = 1; ctx.strokeRect(x * T + 1.5, y * T + 1.5, 13, 13); }
    if (G.fx) { ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.fillStyle = "#2b1512"; const k = Math.min(1, (now - G.fx) / 560); for (let i = 0; i < 11; i++) ctx.fillRect(i % 2 ? VW - VW * k : 0, i * 16, VW * k, 16); }
  }
  function mark(x, y, s) { const X = x * T + 4, Y = y * T; ctx.fillStyle = "#2b1512"; ctx.fillRect(X - 1, Y - 1, 10, 13); ctx.fillStyle = "#fff8e7"; ctx.fillRect(X, Y, 8, 11); ctx.fillStyle = "#c22a22"; ctx.fillRect(X + 3, Y + 2, 2, 4); ctx.fillRect(X + 3, Y + 7, 2, 2); }
  function start() { if (running) return; running = true; requestAnimationFrame(frame); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { running = false; G.held = null; paintPad(); } else if (!root.hidden) start(); }, { signal: off.signal });

  // ---------- toque e teclado ----------
  function paintPad() { pad.querySelectorAll("[data-d]").forEach((s) => s.classList.toggle("on", s.dataset.d === G.held)); }
  let padId = null;
  const padDir = (e) => { const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) < r.width * 0.09) return G.held; return Math.abs(x) > Math.abs(y) ? (x > 0 ? "direita" : "esquerda") : y > 0 ? "baixo" : "cima"; };
  pad.addEventListener("pointerdown", (e) => { e.preventDefault(); if (advance) return advance(); if (padId !== null) return; padId = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch { /* segue sem captura */ } G.held = padDir(e); paintPad(); });
  pad.addEventListener("pointermove", (e) => { if (e.pointerId === padId) { const d = padDir(e); if (d !== G.held) { G.held = G.busy ? null : d; paintPad(); } } });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(t, (e) => { if (e.pointerId === padId) { padId = null; const quick = G.held; G.held = null; paintPad(); if (t === "pointerup" && quick && !moving && !G.busy && !G.stepped) tryStep(quick, performance.now()); } });
  $(".cz-acao").addEventListener("pointerdown", (e) => { e.preventDefault(); action(); });
  $(".cz-acao").addEventListener("click", (e) => { if (e.detail === 0) action(); }); // teclado e leitor de tela
  $(".cz-tela").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (advance) return advance();
    if (G.busy) return;
    const r = cv.getBoundingClientRect(), m = G.me, camX = Math.max(0, Math.min(COLS * T - VW, m.px * T + 8 - VW / 2)), camY = Math.max(0, Math.min(ROWS * T - VH, m.py * T + 8 - VH / 2));
    let x = Math.floor(((e.clientX - r.left) / r.width * VW + camX) / T), y = Math.floor(((e.clientY - r.top) / r.height * VH + camY) / T);
    x = Math.max(0, Math.min(COLS - 1, x)); y = Math.max(0, Math.min(ROWS - 1, y));
    if (y < 2 && typeof solid[2][x] === "number" && solid[2][x] >= 0) y = 2; // tocou na parte de cima de um móvel alto
    if (y === COOK.y - 1 && x === COOK.x) y = COOK.y; // cabeça da cozinheira
    const path = route(G.me, x, y); if (!path) return;
    G.held = null; G.path = path; G.target = [x, y]; G.goal = free(x, y) ? null : [x, y];
  });
  root.addEventListener("contextmenu", (e) => e.preventDefault());
  const KEYS = { ArrowUp: "cima", ArrowDown: "baixo", ArrowLeft: "esquerda", ArrowRight: "direita", w: "cima", s: "baixo", a: "esquerda", d: "direita" };
  addEventListener("keydown", (e) => { if (root.hidden || !root.offsetParent) return; if (KEYS[e.key]) { e.preventDefault(); if (!G.busy) { G.held = KEYS[e.key]; paintPad(); } } else if (["Enter", " "].includes(e.key) && !e.repeat && !e.target.closest?.("button,a,input")) { e.preventDefault(); action(); } }, { signal: off.signal });
  addEventListener("keyup", (e) => { if (KEYS[e.key] === G.held) { G.held = null; paintPad(); } }, { signal: off.signal });
  addEventListener("blur", () => { G.held = null; paintPad(); }, { signal: off.signal });

  spawnBug(); hud(); start();
  talk([talked ? "A Baratinha voltou para a cozinha. Encoste nela para treinar!" : "Esta é a cozinha do Città. Fale com a cozinheira para começar!"]);
  return G;
}
