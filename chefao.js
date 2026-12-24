// Chefão da semana — tela da batalha (Academia › Enfrentar o chefão). Só mostra: quem sorteia as perguntas,
// confere a resposta e desce a vida do chefão é a função chefaoBatalha. Desenhos em chefao-arte.mjs.
import { BOOST, BOSS_RULES, foeInfo } from "./chefao-regras.mjs?v=20261223-cozinha1";
import { W, H, LINE, OX, OY, buildArt } from "./chefao-arte.mjs?v=20261224-dia1";
import { soundOn } from "./som.mjs?v=20261214-som1";

const FONT = "https://fonts.googleapis.com/css2?family=VT323&display=swap";
const SCALE = 6; // cada pixel do jogo vira 6 na tela do canvas (nítido em celular de alta resolução)
export function loadPixelFont() {
  if (document.querySelector(`link[href="${FONT}"]`)) return;
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = FONT; document.head.append(l);
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// --- Sons de 8 bits (respeitam Mais › Som) ---
let ac = null;
function beep(f, t, d, w = "square", v = 0.05, to = 0) {
  if (!soundOn()) return;
  try {
    ac ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    if (ac.state === "suspended") ac.resume().catch(() => {});
    const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + 0.02 + t;
    o.type = w; o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + d);
    g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + d);
    o.connect(g).connect(ac.destination); o.start(at); o.stop(at + d);
  } catch (e) { /* sem áudio, o jogo segue */ }
}
const sfx = {
  start: () => [262, 330, 392, 523, 392, 523, 659].forEach((f, i) => beep(f, i * 0.09, 0.12)),
  ok: () => { beep(660, 0, 0.08); beep(990, 0.08, 0.16); },
  no: () => beep(220, 0, 0.3, "square", 0.05, 110),
  hit: () => { beep(700, 0, 0.18, "sawtooth", 0.06, 90); beep(120, 0.08, 0.2, "square", 0.06, 50); },
  block: () => { beep(1500, 0, 0.06); beep(1900, 0.06, 0.25, "triangle", 0.1); },
  win: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.13, i === 7 ? 0.5 : 0.12)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => beep(f, i * 0.18, 0.2, "triangle", 0.1)),
};

function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const reasonOf = (e) => e?.details?.reason || "";

/** host: onde a batalha aparece. lessonId: fase do mapa (sem ele, é o chefão da semana). training: treino do XP turbinado. call(body): chama a função do servidor. back: texto do botão no fim do treino. elmo: a pessoa já ganhou o Elmo de Escorredor. onOver: batalha do dia usada. onExit: voltar. */
export async function mountBattle(host, { call, lessonId = null, training = false, back = "Voltar para a Academia", elmo = false, onOver, onExit }) {
  loadPixelFont();
  let start;
  try { start = await call(training ? { action: "iniciar", treino: true } : lessonId ? { action: "iniciar", lessonId } : { action: "iniciar" }); }
  catch (e) {
    if (!host.isConnected) return;
    const why = reasonOf(e);
    if (why === "hoje") onOver?.();
    host.innerHTML = '<div class="cf-panel"><p></p><div class="cf-opts"><button type="button" class="cf-go">Voltar</button></div></div>';
    host.querySelector("p").textContent = why ? e.message : "Não foi possível começar a batalha agora.\nConfira a internet e tente de novo.";
    host.querySelector("button").onclick = () => onExit?.();
    return;
  }
  if (host.isConnected) await new Battle(host, start, { call, back, elmo, onOver, onExit }).play();
}

class Battle {
  constructor(host, { boss, battle, resumed }, hooks) {
    Object.assign(this, { host, boss, battle, resumed, ...hooks });
    this.info = foeInfo(boss);
    this.phase = !!boss.phase; this.training = !!boss.training;
    this.gear = { ...battle.gear, elmo: this.elmo }; // o elmo vem da ofensiva, que só o app calcula; é só desenho
    this.still = !!globalThis.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
    this.art = buildArt(this.info.id, this.gear, boss.tint);
    // Posições e efeitos da cena, em pixels do jogo.
    this.late = 0; // vida que ainda vai cair, no golpe em dupla
    this.s = { bx: 0, by: 0, px: 0, py: 0, bossVis: 1, capyVis: 1, bossW: 0, capyW: 0, shake: 0, wipe: 0, drop: 0, fall: 0, pose: "parada", fx: [], ally: null, ax: 190 };
    host.innerHTML = `<div class="cf-scene"><canvas width="${W * SCALE}" height="${H * SCALE}" role="img"></canvas>
      <div class="cf-box cf-foe"><b></b><div class="cf-bar"><i></i></div><div class="cf-row"><span>Vida</span><span></span></div></div>
      <div class="cf-box cf-me"><b>Capivara</b><div class="cf-bar"><i></i></div><div class="cf-row"><span>Energia</span><span></span></div></div></div>
      <div class="cf-panel"><p aria-live="polite"></p><div class="cf-opts"></div><span class="cf-next" aria-hidden="true"></span></div>`;
    const $ = (q) => host.querySelector(q);
    this.el = { cv: $("canvas"), panel: $(".cf-panel"), msg: $(".cf-panel p"), opts: $(".cf-opts"), foe: $(".cf-foe"), me: $(".cf-me") };
    this.el.cv.setAttribute("aria-label", `A capivara enfrenta: ${this.info.name}`);
    this.el.foe.querySelector("b").textContent = this.info.name + (boss.level > 1 ? ` nv ${boss.level}` : "");
    this.ctx = this.el.cv.getContext("2d");
    this.el.panel.addEventListener("click", (e) => { if (this.skip && !e.target.closest("button")) this.skip(); });
    this.el.opts.addEventListener("keydown", (e) => {
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault(); const b = [...this.el.opts.children]; b[(b.indexOf(document.activeElement) + d + b.length) % b.length].focus();
    });
    this.bars();
    this.last = 0;
    this.loop = (t) => { if (!host.isConnected) return; if (t - this.last > 32) { this.last = t; this.draw(t); } requestAnimationFrame(this.loop); };
    this.draw(performance.now());
    requestAnimationFrame(this.loop);
  }
  get alive() { return this.host.isConnected; }

  // --- cena ---
  block(x, y, w, h, c) { this.ctx.fillStyle = c; this.ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  draw(now) {
    const { ctx, s, art, still } = this;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.imageSmoothingEnabled = false;
    const beat = (ms) => (still ? 0 : Math.floor(now / ms) % 2);
    ctx.drawImage(art.back, 0, 0);
    ctx.translate(s.shake && !still ? (beat(50) ? s.shake : -s.shake) : 0, 0);
    if (s.bossVis) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 91); ctx.clip();
      ctx.drawImage(s.bossW ? art.bossW : art.boss, Math.round(78 + s.bx), Math.round(7 + s.by + beat(520) + s.drop)); ctx.restore();
    }
    if (s.capyVis) {
      const x = Math.round(2 + s.px), y = Math.round(54 + s.py + beat(640) + s.fall), w = art.sword[s.pose];
      ctx.drawImage(s.capyW ? art.capyW : art.capy, x, y);
      if (w) ctx.drawImage(w[s.capyW], x - OX, y - OY);
    }
    if (s.ally) ctx.drawImage(s.ally, Math.round(2 + s.ax), Math.round(58 + beat(560)));
    s.fx = s.fx.filter((f) => { const p = (now - f.t0) / f.d; if (p >= 1) return false; if (p >= 0) f.draw(p); return true; });
    if (s.wipe > 0) for (let i = 0; i < 12; i++) this.block(i % 2 ? W - W * s.wipe : 0, i * 11, Math.ceil(W * s.wipe), 11, LINE);
  }
  move(k, to, ms) {
    const s = this.s, from = s[k];
    if (this.still) { s[k] = to; return Promise.resolve(); }
    return new Promise((r) => { const t0 = performance.now(); const f = () => { const p = Math.min(1, (performance.now() - t0) / ms); s[k] = from + (to - from) * p; if (p < 1) setTimeout(f, 16); else r(); }; f(); });
  }
  effect(d, draw, delay = 0) { this.s.fx.push({ t0: performance.now() + delay, d, draw }); }
  burst(x, y, c, n = 10, r = 26, delay = 0) {
    this.effect(380, (p) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, q = 4 + r * p, z = p < 0.5 ? 3 : 2; this.block(x + Math.cos(a) * q - 1, y + Math.sin(a) * q - 1, z, z, c); } }, delay);
  }
  slash(dir, c) {
    this.effect(260, (p) => { const n = 26; for (let i = 0; i < n; i++) { if (i / n > p * 1.7 || i / n < p * 1.7 - 0.8) continue; const x = 127 + dir * (i - n / 2) * 1.7, y = 48 + (i - n / 2) * 1.6 + Math.sin(i * 1.2) * 3; this.block(x - 2, y - 2, 6, 6, LINE); this.block(x - 1, y - 1, 4, 4, c); } });
  }
  async hurt(who) {
    const s = this.s;
    s[who + "W"] = 1; await wait(90); s[who + "W"] = 0;
    if (!this.still) for (let i = 0; i < 3; i++) { s[who + "Vis"] = 0; await wait(80); s[who + "Vis"] = 1; await wait(110); }
  }

  // --- texto, barras e escolhas ---
  bars() {
    const set = (box, now, max) => {
      const i = box.querySelector(".cf-bar i"), p = Math.max(0, now / max);
      i.style.width = p * 100 + "%"; i.className = p <= 0.2 ? "low" : p <= 0.5 ? "mid" : "";
      box.querySelector(".cf-row span:last-child").textContent = `${now} de ${max}`;
    };
    set(this.el.foe, this.boss.hp + this.late, this.boss.maxHp); set(this.el.me, this.battle.energy, BOSS_RULES.energy);
  }
  async say(text, hold = 1100) { // letra por letra; um toque adianta
    const { msg, opts, panel } = this.el;
    opts.replaceChildren();
    let fast = this.still;
    const live = document.createTextNode(""), ghost = document.createElement("span");
    ghost.style.opacity = 0; msg.replaceChildren(live, ghost);
    this.skip = () => { fast = true; };
    for (let i = 1; i <= text.length && !fast; i++) { live.data = text.slice(0, i); ghost.textContent = text.slice(i); await wait(20); }
    msg.textContent = text; panel.classList.add("cf-tap");
    await Promise.race([wait(hold), new Promise((r) => { this.skip = r; })]);
    this.skip = null; panel.classList.remove("cf-tap");
  }
  choose(text, options, go = false) {
    this.el.msg.textContent = text;
    return new Promise((r) => {
      const buttons = options.map((t, i) => {
        const b = document.createElement("button"); b.type = "button"; b.textContent = t; if (go) b.className = "cf-go";
        b.onclick = () => { buttons.forEach((x) => { x.disabled = true; }); b.classList.add("on"); r(i); };
        return b;
      });
      this.el.opts.replaceChildren(...buttons);
    });
  }

  // --- golpes ---
  async capyAttack(turn) {
    const s = this.s, { espada, lendaria } = this.gear, color = lendaria ? "#ffd75e" : "#ffffff";
    await this.say(`Certo! A capivara usou ${lendaria ? "Fúria Dourada" : espada ? "Golpe Saca-Rolhas" : "Cabeçada"}!`, 250);
    s.pose = "sobe"; await this.move("px", -8, 160); if (espada) await wait(160);
    this.move("py", -10, 110); await this.move("px", espada ? 22 : 44, 140);
    const strike = async (dir) => {
      sfx.hit(); s.pose = "corta"; if (espada) this.slash(dir, color);
      this.burst(127, 48, espada ? color : "#f2cf7a", turn.crit ? 16 : 10, turn.crit ? 40 : 26, 60);
      s.shake = turn.crit ? 2 : 1; s.bx = 5; await wait(110); s.pose = "fim";
    };
    await strike(1);
    if (espada && turn.crit) { await wait(140); s.pose = "sobe"; s.bx = 0; await wait(150); await strike(-1); } // crítico: dois cortes cruzados
    await this.hurt("boss"); s.shake = 0; this.move("bx", 0, 150); s.pose = "parada"; this.move("py", 0, 220); await this.move("px", 0, 240);
    this.bars(); await wait(700);
    if (turn.crit) await this.say("Golpe crítico! Três acertos seguidos.");
  }
  // Golpe em dupla: a capivara do colega entra, e as duas batem juntas.
  async duoAttack(duo) {
    if (!duo.complete) return this.say(`Sua parte da dupla está feita!\nAgora falta ${duo.name}.`, 1800);
    if (!duo.damage) return this.say(`Você e ${duo.name} fecharam a dupla!`, 1500);
    const s = this.s; s.fall = 0;
    s.ally = buildArt(this.info.id, duo.gear || {}).capy; sfx.start();
    this.el.me.hidden = true; this.move("px", -16, 300); await this.move("ax", 62, 450); await this.say(`${duo.name} chegou! Golpe em dupla!`, 500);
    s.pose = "sobe"; this.move("ax", 78, 160); await this.move("px", 12, 180);
    s.pose = "corta"; s.shake = 3; sfx.hit(); this.slash(1, "#ffd75e"); this.slash(-1, "#ffffff");
    this.burst(127, 48, "#ffd75e", 18, 44); this.burst(118, 40, "#ffffff", 12, 30, 140); await wait(160); s.pose = "fim"; sfx.hit();
    await this.hurt("boss"); s.shake = 0; s.pose = "parada"; this.move("px", -16, 240); await this.move("ax", 62, 240);
    this.late = 0; this.bars(); await wait(500); await this.say(`Juntos vocês tiraram mais ${duo.damage} de vida!`, 1300);
  }
  async bossAttack(turn) {
    const s = this.s, a = this.info.attacks;
    sfx.no(); await this.say(`Essa não! ${this.info.article} ${this.info.name} usou ${a[Math.floor(Math.random() * a.length)]}!`, 250);
    await this.move("bx", 8, 120); this.move("by", 8, 120); await this.move("bx", -26, 130);
    this.move("bx", 0, 220); this.move("by", 0, 220);
    if (turn.blocked) { sfx.block(); this.burst(20, 108, "#ffffff", 12, 20); await wait(350); await this.say("O Escudo de Tampa segurou o golpe!"); return; }
    sfx.hit(); this.burst(44, 88, "#e0962c", 12, 30); s.shake = 2; await this.hurt("capy"); s.shake = 0; this.bars(); await wait(700);
  }

  // --- batalha ---
  async answer(index, option) { // sem internet: tenta de novo; o servidor não bate duas vezes
    for (;;) {
      try { return await this.call({ action: "responder", index, answer: option, ...(this.training ? { treino: true } : this.phase ? { fase: true } : {}) }); }
      catch (e) {
        if (!this.alive) return null;
        if (reasonOf(e)) { await this.choose(e.message, ["Voltar"], true); this.onExit?.(); return null; }
        await this.choose("A internet falhou. Sua resposta está guardada aqui.", ["Tentar de novo"], true);
      }
    }
  }
  async play() {
    const { info, s } = this, who = `${info.article} ${info.name}`;
    this.host.scrollIntoView?.({ block: "start" });
    await this.choose(this.resumed ? "Sua batalha ficou pela metade. Vamos continuar?" : this.training ? `${who} apareceu no treino!\nAcerte 2 de 3 para turbinar o seu XP.` : this.phase ? `${who} bloqueou o caminho!\nTire ${this.boss.hp} de vida dele para conquistar a fase.` : `${who} ${info.intro}\nA equipe precisa tirar ${this.boss.hp} de vida até domingo.`, [this.resumed ? "Continuar" : "Começar a batalha"], true);
    sfx.start(); await this.move("wipe", 1, 380); s.bx = 90; s.px = -90; await wait(120); await this.move("wipe", 0, 300);
    this.move("bx", 0, 600); await this.move("px", 0, 600);
    await this.say("Responda certo para atacar!", 900);
    while (this.alive && !this.battle.over) {
      const i = this.battle.index, q = this.battle.questions[i], order = shuffled([0, 1, 2, 3]);
      const pick = await this.choose(q.text, order.map((o) => q.options[o]));
      const res = await this.answer(i, order[pick]);
      if (!res || !this.alive) return;
      this.boss = res.boss; this.battle = res.battle;
      this.lastTurn = res.turn; this.late = res.turn?.duo?.damage || 0;
      if (!res.turn) break; // um colega derrotou o chefão no meio da batalha
      if (res.turn.right) { sfx.ok(); await this.capyAttack(res.turn); }
      else { await this.bossAttack(res.turn); if (res.turn.hint && this.alive) await this.choose("Dica da Academia: " + res.turn.hint, ["Continuar"], true); }
    }
    if (!this.alive) return;
    const duo = this.battle.over && this.lastTurn?.duo;
    if (duo) await this.duoAttack(duo);
    this.bars(); this.onOver?.();
    await this.ending(who);
    this.onExit?.();
  }
  async ending(who) {
    if (this.training) return this.trainingEnding(who);
    if (this.phase) return this.phaseEnding(who);
    const { boss, battle } = this, dealt = `Você tirou ${battle.damage} de vida.`;
    if (boss.defeated) {
      await this.fallDown();
      await this.say(`${who} já era!`, 1400);
      return this.choose(`Vitória da equipe!\n${dealt} Segunda-feira chega outro chefão.`, ["Voltar para a Academia"], true);
    }
    if (battle.energy <= 0) {
      sfx.lose(); await this.move("fall", 90, 700); await this.say("A capivara cansou e recuou…", 1300);
      return this.choose(`${dealt}\nRevise a aula e volte amanhã. Perder não tira XP.`, ["Voltar para a Academia"], true);
    }
    return this.choose(`Fim do seu turno!\n${dealt} O chefão ainda tem ${boss.hp}. Agora é a vez dos colegas, e amanhã você luta de novo.`, ["Voltar para a Academia"], true);
  }
  fallDown() {
    this.move("drop", 90, 900);
    return wait(500).then(() => { sfx.win(); for (let i = 0; i < 4; i++) this.burst(40 + i * 32, 30 + (i % 2) * 24, "#f2cf7a", 10, 26, i * 160); });
  }
  async trainingEnding(who) {
    if (this.boss.defeated) { await this.fallDown(); await this.say(`${who} saiu correndo!`, 1300); return this.choose(`XP turbinado!\nPor ${BOOST.hours} horas, suas tarefas e aulas valem ${BOOST.percent}% a mais.`, [this.back], true); }
    sfx.lose();
    return this.choose(`Quase! ${who} escapou.\nRespire e treine de novo quando quiser.`, [this.back], true);
  }
  async phaseEnding(who) {
    if (this.boss.defeated) { await this.fallDown(); await this.say(`${who} saiu correndo!`, 1300); return this.choose("Fase conquistada!", ["Voltar para o mapa"], true); }
    sfx.lose(); if (this.battle.energy <= 0) await this.move("fall", 90, 700);
    return this.choose(`Quase! ${who} ainda está no caminho.\nReveja a aula e tente de novo quando quiser.`, ["Voltar para o mapa"], true);
  }
}
