// Capivara Città, "O primeiro dia" (Academia): a capivara trabalha no boteco, aprende a rotina e, pela passagem da adega,
// veste as peças conquistadas nas aulas e enfrenta o Chefão da semana. Aberto a todos; a batalha segue as regras dela.
// Aqui nada vale XP nem R$, e o progresso fica só neste aparelho. Dados em primeiro-dia-dados.mjs, desenhos em primeiro-dia-arte.mjs.
// O jogo mora num shadow root: o CSS e os ids dele não se misturam com os do app.
import { LINE, buildArt, OX, OY } from "./chefao-arte.mjs?v=20261224-dia1";
import { T, GOLD, WINE, GD, F, FD, FL, ART, MOVEL, LADOS, PECA, SPR, LETRAS, MESINHA, CADEIRA } from "./primeiro-dia-arte.mjs?v=20261224-dia1";
import { MAPA, COISAS, MATERIAIS, FIM, PASSOS, LISTA, AVALIA, lerDia, primeiroNome, comentarios } from "./primeiro-dia-dados.mjs?v=20261224-dia1";
import { soundOn, setSoundOn } from "./som.mjs?v=20261214-som1";

const COLS = 10, ROWS = 8, HUD = 16, FONT = "https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@600&family=VT323&display=swap";
const DIRS = { cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CSS = `
*{box-sizing:border-box}[hidden]{display:none!important}
:host{display:block;min-height:100%;background:#4c1d22;color:#fff3dc;font:700 15px/1.35 "DM Sans",Arial,sans-serif;overscroll-behavior:none;}
#jogo{outline:none;margin:auto;--w:min(100vw - 28px,460px,(100svh - 304px)*1.111);width:min(100%,488px);padding:10px 14px 14px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
header{display:flex;justify-content:space-between;align-items:center;gap:8px;width:max(var(--w),290px);max-width:100%;margin:0 auto 8px}
header div{display:flex;gap:6px}
header button{min-height:44px;padding:0 11px;border:2px solid #8f4a4a;border-radius:10px;background:none;color:inherit;font:inherit;font-size:14px;cursor:pointer}
.tela{position:relative;width:var(--w);margin:auto;border-radius:10px;background:#1d0c0e;box-shadow:0 0 0 8px #1d0c0e}
canvas{display:block;width:100%;aspect-ratio:160/144;image-rendering:pixelated}
#fala{position:absolute;left:2%;right:2%;bottom:2%;padding:8px 24px 9px 12px;min-height:33%;border:3px solid #2b1512;background:#fff8e7;color:#2b1512;font:400 22px/1.08 VT323,ui-monospace,monospace;cursor:pointer}
#fala.alto{bottom:auto;top:13%}
#fala p{margin:0}#fala i{position:absolute;right:8px;bottom:4px;font:14px/1 Arial}
#fala button{display:block;width:100%;min-height:44px;margin-top:6px;padding:4px 10px;border:2px solid #713c36;background:#fff;color:inherit;font:inherit;line-height:1;text-align:left;cursor:pointer}
#fala.quiz{top:2%;bottom:auto;padding-right:12px}
.tela{container-type:inline-size}
#abre{position:absolute;inset:0;overflow:hidden;pointer-events:none;text-align:center;font-family:"Pixelify Sans",VT323,monospace;line-height:.95}#abre p{display:none;position:absolute;left:0;right:0;margin:0}
#abre small{display:block;font-size:.5em}
.marca{top:45%;font-size:11cqw;color:#f4cf73}.estrela .marca{display:block!important;animation:surge .5s .9s both}.marca small{margin-top:.4em;color:#fff3dc}
.logo{top:3%;font-size:19cqw;color:#ff5c8a;text-shadow:.045em 0 #2b1512,-.045em 0 #2b1512,0 .045em #2b1512,0 -.045em #2b1512,.05em .1em #2b1512}.logo small{color:#f4cf73;font-size:.8em;margin-top:.1em;text-shadow:.08em 0 #2b1512,-.08em 0 #2b1512,0 .08em #2b1512,0 -.08em #2b1512}.logo em{display:block;margin-top:.15em;font-style:normal;font-size:.36em;color:#fff3dc;text-shadow:none}.titulo .logo{display:block!important;animation:cai .95s both}
.aperte{bottom:3%;font-size:8cqw;color:#fff3dc}.titulo .aperte{display:block!important;animation:pisca 1.1s 1.2s steps(2,jump-none) infinite both}.ligar .aperte{display:block!important;bottom:20%;color:#f4cf73;animation:pisca 1.1s steps(2,jump-none) infinite}
.verde .logo,.verde .logo small{color:#d6e29a}.verde .marca,.verde .marca small,.verde.ligar .aperte{color:#d6e29a}
@keyframes surge{from{opacity:0}}@keyframes cai{0%{transform:translateY(-150%)}45%{transform:none}60%{transform:translateY(-16%)}75%{transform:none}86%{transform:translateY(-5%)}100%{transform:none}}@keyframes pisca{from{opacity:1}to{opacity:0}}
@media(prefers-reduced-motion:reduce){#abre p{animation:none!important}}
#fala.quiz{max-height:96%;overflow-y:auto}#fala.baixo{top:auto;bottom:2%}
#painel{position:absolute;inset:2%;padding:10px 14px;overflow-y:auto;border:3px solid #2b1512;background:#fff8e7;color:#2b1512;font:400 20px/1.1 VT323,ui-monospace,monospace;cursor:pointer}#painel h2{margin:0 0 6px;font:600 23px/1.05 "Pixelify Sans",monospace;color:#a63446}#painel ul{margin:0;padding:0;list-style:none}#painel li{padding:1px 0 1px 22px;text-indent:-22px;color:#6b5552}#painel li::before{content:"□";display:inline-block;width:22px;text-indent:0}#painel .ok{color:#1d6b45}#painel .ok::before{content:"✓"}#painel .ja{color:#2b1512;background:#f9dfa0}#painel .ja::before{content:"▶"}#painel p{margin:8px 0 0}
#fone{position:absolute;inset:0;display:grid;place-items:center;background:#170a0cb3;border-radius:4px}#fone>div{width:min(84%,250px);padding:12px 14px;border:5px solid #2b1b36;border-radius:20px;background:#fff8f4;color:#2b1512;text-align:center;line-height:1.25}
#fone p{margin:3px 0}#fone b{color:#a63446;font-size:17px}#fone-dia{font-size:19px}#fone-ok{padding:12px 4px;border-radius:10px;background:#dff3e6;color:#1d6b45}#fone-botoes{display:flex;gap:8px;margin:9px 0 6px}#fone button{flex:1;min-height:44px;border:2px solid #713c36;border-radius:12px;background:#fff;color:#713c36;font:inherit;cursor:pointer}#fone #vou{background:#713c36;color:#fff}#fone small{font-size:13px;color:#6b5552}
.meta{width:var(--w);margin:14px auto 0;min-height:42px;text-align:center;font-size:16px}
.controles{display:flex;justify-content:space-between;align-items:center;max-width:400px;margin:6px auto 0}
#pad{position:relative;width:156px;height:156px;touch-action:none;cursor:pointer;flex:none}
#pad span,#pad em{position:absolute;width:52px;height:52px;display:grid;place-items:center;background:#fff3dc;color:#4c1d22;font-size:19px;font-style:normal;pointer-events:none}
#pad em{left:52px;top:52px}#pad .on{background:#f4cf73}
#pad [data-d=cima]{left:52px;top:0;border-radius:12px 12px 0 0}#pad [data-d=baixo]{left:52px;top:104px;border-radius:0 0 12px 12px}
#pad [data-d=esquerda]{left:0;top:52px;border-radius:12px 0 0 12px}#pad [data-d=direita]{left:104px;top:52px;border-radius:0 12px 12px 0}
.botoes{position:relative;width:166px;height:150px;flex:none}
.botoes button{position:absolute;width:82px;height:82px;border:0;border-radius:50%;background:#d8345f;color:#fff;font:inherit;line-height:1.05;touch-action:none;cursor:pointer}
.botoes b{display:block;font-size:26px}.botoes small{font-size:13px}
#a{right:0;top:0}#b{left:0;bottom:0;background:#f4cf73!important;color:#3a1518!important}#b:disabled{opacity:.35}
.botoes button:active{transform:translateY(2px)}
button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#sair{border-color:transparent;padding-left:0}
#loja{position:absolute;inset:0;display:flex;flex-direction:column;gap:5px;padding:7px;overflow-y:auto;background:#1d0c0ee8}#loja p{margin:0 2px;font:400 20px/1.05 VT323,ui-monospace,monospace;color:#fff8e7}
#loja button{display:flex;align-items:center;gap:9px;flex:1 0 44px;width:100%;padding:3px 9px;border:2px solid #713c36;background:#fff8e7;color:#2b1512;font:400 19px/1 VT323,ui-monospace,monospace;text-align:left;cursor:pointer}#loja canvas{width:32px;height:32px;aspect-ratio:auto;flex:none}
#loja .falta{background:#e2d3bd}#loja .falta canvas{filter:brightness(0);opacity:.35}#loja .nova{background:#f9dfa0}#loja button span{flex:1;min-width:0}#loja small{display:block;font-size:17px;color:#6b4a42}
#loja>div{display:flex;gap:6px;flex:none}#loja>div button{justify-content:center;text-align:center;background:#713c36;color:#fff}#loja>div button+button{background:#fff8e7;color:#2b1512}
`;
const TELA = `
<main id="jogo" tabindex="-1">
<header><button type="button" id="sair">‹ Sair</button><div><button type="button" id="cor">Verde</button><button type="button" id="som" aria-pressed="true">Som</button><button type="button" id="zero">Zerar</button></div></header>
<div class="tela"><canvas id="cena" width="160" height="144" role="img" aria-label="Boteco visto de cima com a capivara"></canvas>
<div id="abre"><p class="marca">Città Boteco<small>apresenta</small></p><p class="logo">Capivara<small>Città</small><em>O primeiro dia</em></p><p class="aperte">Aperte A</p></div>
<div id="fone" role="dialog" aria-label="Celular da capivara" hidden><div><b id="fone-nome"></b><p>Você tem uma escala nova</p><p id="fone-dia"></p><p id="fone-hora"></p><p id="fone-ok" role="status" hidden></p><div id="fone-botoes"><button type="button" id="vou">Vou</button><button type="button" id="naovou">Não vou</button></div><small>Escala de faz de conta, só do jogo</small></div></div>
<div id="painel" role="dialog" aria-label="Tarefas do dia" hidden><h2></h2><ul></ul><p></p></div>
<div id="loja" role="group" aria-label="Peças da capivara" hidden></div>
<div id="fala" role="status" hidden><p></p><div></div><i aria-hidden="true">▼</i></div></div>
<p class="meta" id="meta"></p>
<div class="controles"><div id="pad" role="group" aria-label="Direções"><span data-d="cima">▲</span><span data-d="esquerda">◀</span><span data-d="direita">▶</span><span data-d="baixo">▼</span><em></em></div>
<div class="botoes"><button type="button" id="b"><b>B</b><small>Tarefas</small></button><button type="button" id="a"><b>A</b><small>Falar</small></button></div></div>
</main>`;

/**
 * Abre o jogo em tela cheia, por cima do app.
 * nome: de quem entrou. ler()/guardar(dados ou null): progresso neste aparelho.
 * pecas: [{ id, name, how, tem, curso }]. chefao(): { estado: "livre"|"aula"|"hoje"|"vencido"|"fora", quem }.
 * novidades(): promessa de { meta, xp } da própria pessoa, para os personagens comentarem.
 * treino(): { estado: "livre"|"aula"|"fora", horas } (horas de XP turbinado que restam).
 * lutar(arena, treino): faz a batalha do chefão, ou o treino com a Baratinha, e responde se venceu quando a pessoa volta. onExit(curso): fechou o jogo; curso, se pediu para estudar.
 */
export function abrirPrimeiroDia(host, { nome, ler, guardar, pecas = [], chefao, treino, novidades, lutar, onExit }) {
  if (!document.querySelector(`link[href="${FONT}"]`)) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = FONT; document.head.append(l); }
  const dialog = document.createElement("dialog"), casa = document.createElement("div"), arena = document.createElement("div");
  dialog.className = "pd-jogo"; dialog.setAttribute("aria-label", "Capivara Città: o primeiro dia"); arena.className = "cf-game"; arena.hidden = true;
  dialog.append(casa, arena); host.append(dialog); dialog.showModal();
  const shadow = casa.attachShadow({ mode: "open" }); let off, curso, jogo;
  const monta = () => {
    off?.abort(); off = new AbortController(); shadow.innerHTML = `<style>${CSS}</style>${TELA}`;
    jogo = joga(shadow, off, {
      nome, ler, guardar, pecas, chefao, treino, novidades,
      lutar: async (treinando) => { arena.hidden = false; try { return await lutar(arena, treinando); } finally { arena.hidden = true; arena.replaceChildren(); } },
      zerar: () => { guardar(null); monta(); },
      sair: (c) => { curso = c; dialog.close(); },
    });
  };
  dialog.addEventListener("close", () => { off.abort(); dialog.remove(); onExit?.(curso); });
  try { monta(); } catch (e) { off.abort(); dialog.remove(); throw e; } // deu errado: o app não pode ficar atrás de uma tela vazia
  return { dialog, get jogo() { return jogo; } };
}

function joga(root, off, { nome, ler, guardar, pecas, chefao, treino, novidades, lutar, zerar, sair }) {
  // Pessoas da casa e quando cada uma tem algo a dizer (aparece o "!")
  const NPC = { G: { img: "katia", chama: () => [0, 11].includes(G.f.passo) }, R: { img: "ronan", chama: () => G.f.passo > 0 && !G.f.ronan }, N: { img: "cozinheira", chama: () => G.f.passo === 6 }, V: { img: "vinhateira", chama: () => !G.f.filo }, A: { img: "colega", chama: () => G.f.passo === 2 && !G.f.colega } };

  // ===== Estado =====
  const $ = (q) => root.querySelector(q);
  const cv = $("#cena"), out = cv.getContext("2d", { willReadFrequently: true }), buf = document.createElement("canvas"); buf.width = 160; buf.height = 144;
  const ctx = buf.getContext("2d", { willReadFrequently: true });
  // f guarda o progresso: passo da missão, pontos, decisões certas de primeira, materiais e treinos extras
  const { f, safe, saved } = lerDia(ler());
  const G = { room: safe.room, f, me: { x: safe.x, y: safe.y, dir: "baixo", t: 0 }, map: [], puffs: [], cliente: null, held: null, busy: false, slide: null, fade: 0, show: null, safe, verde: false, som: soundOn(), intro: null, mini: null, adega: null, praga: null, cortina: 0, luta: false, bicho: null, muda: false, painel: false, ringing: 0, espera: 4, nome: primeiroNome(nome) };
  const save = () => { if (!off.signal.aborted) guardar({ f: G.f, safe: G.safe }); };
  const ganha = (n) => { G.f.pontos += n; };
  function avanca(de) { if (G.f.passo === de) { G.f.passo++; bip([659, 0.08], [784, 0.08], [1047, 0.18]); } save(); goal(); }

  function load(name) {
    G.room = name; G.map = MAPA[name].rows.map((r) => [...r]); G.puffs = []; G.ringing = 0; G.espera = 4;
    if (G.f.passo > 3) troca("M", "m", true);
    if (G.f.t_louca) troca("P", "q", true);
    if (name === "salao" && G.f.passo === 8) G.map[4][6] = "u";
    G.cliente = G.f.passo < 4 ? null : G.f.passo === 4 ? { x: 5, y: 6, rota: [] } : { x: 1, y: 5, rota: [] };
    G.praga = name === "cozinha" && G.f.passo > 1 && treino().estado !== "fora" ? { x: 136, y: 44, tx: 136, ty: 44, calma: 2.5 } : null;
    G.muda = false; G.bicho = name === "parreiral" && G.f.filo === 1 ? { x: 64, y: 64, t: 0, sai: 0 } : null;
    if (name === "parreiral") G.map.forEach((l, y) => l.forEach((c, x) => { if (c === "d" && G.f.enx?.includes(x + "," + y)) l[x] = "e"; }));
    goal();
  }
  const troca = (de, para, quieto) => G.map.forEach((l, y) => l.forEach((c, x) => { if (c === de) { l[x] = para; if (!quieto) puff(x * T + 8, y * T + 8, "#fff"); } }));
  const puff = (x, y, c) => { for (let i = 0; i < 7; i++) G.puffs.push({ x, y, vx: Math.cos(i * 0.9) * 34, vy: Math.sin(i * 0.9) * 34, t: 0.4, c }); };
  const at = (x, y) => G.map[y]?.[x];
  function solidTile(x, y) {
    const c = at(x, y), cl = G.cliente; if (c === undefined) return true;
    if (cl && G.room === "salao" && !cl.rota.length && cl.x === x && cl.y === y) return true;
    return !".,piXD".includes(c);
  }
  const boxHits = (x, y, w, h) => { for (const [a, b] of [[-w, -h], [w, -h], [-w, h], [w, h]]) if (solidTile(Math.floor((x + a) / T), Math.floor((y + b) / T))) return true; return false; };
  function andaCliente(dt) { // a cliente segue os quadradinhos da rota
    const c = G.cliente; if (!c?.rota.length) return; const [tx, ty] = c.rota[0], s = 3.4 * dt, dx = tx - c.x, dy = ty - c.y;
    if (Math.abs(dx) + Math.abs(dy) <= s) { c.x = tx; c.y = ty; c.rota.shift(); } else { c.x += Math.sign(dx) * Math.min(s, Math.abs(dx)); c.y += Math.sign(dy) * Math.min(s, Math.abs(dy)); }
  }

  function goal() {
    const p = G.f.passo, faltam = MATERIAIS.filter((k) => !G.f[k]).length;
    $("#meta").textContent = p === 2 ? `Junte os materiais nas mesinhas do salão, do bar e da cozinha. ${faltam === 1 ? "Falta 1." : `Faltam ${faltam}.`}` : PASSOS[p][0];
    if (p === 2 && !faltam) $("#meta").textContent = "Estação de serviço completa!";
    if (G.room === "parreiral") $("#meta").textContent = !G.f.filo ? "Desafio especial: fale com quem cuida da vinha." : G.f.filo === 2 ? "Parreira salva! O quintal fica à esquerda." : G.muda ? "Leve a muda até uma parreira amarela. Fuja da filoxera!" : `Pegue uma muda na caixa. Parreiras salvas: ${G.f.enx.length} de 4.`; labelA();
  }
  let lastA = "";
  function labelA() { const s = target()?.verb || (G.ringing > 0 ? "Atender" : "Falar"); if (s !== lastA) { lastA = s; $("#a small").textContent = s; } }

  // Painel de tarefas (botão B) e cartão do fim
  function abrePainel(titulo, itens, rodape) {
    const el = $("#painel"); G.busy = true; G.painel = true; G.held = null; paintPad(); el.querySelector("h2").textContent = titulo; el.querySelector("p").textContent = rodape; el.hidden = false; el.scrollTop = 0;
    el.querySelector("ul").replaceChildren(...itens.map(([t, c]) => { const li = document.createElement("li"); li.textContent = t; li.className = c; return li; })); $("#a small").textContent = "Fechar"; lastA = "";
  }
  let depoisPainel = null;
  function fechaPainel() { $("#painel").hidden = true; G.painel = false; G.busy = false; const f = depoisPainel; depoisPainel = null; goal(); f?.(); }
  $("#painel").addEventListener("click", () => fechaPainel());
  const tarefas = () => { const atual = PASSOS[G.f.passo][1]; abrePainel("Tarefas do dia", LISTA.map((t, i) => [t, i < atual ? "ok" : i === atual ? "ja" : ""]), `${G.f.pontos} pontos. Extras: louça ${G.f.t_louca ? "✓" : "□"} etiqueta ${G.f.t_etiqueta ? "✓" : "□"} filoxera ${G.f.filo === 2 ? "✓" : "□"}`); };

  // ===== Som (opcional): bipes curtos feitos na hora =====
  let ac = null;
  function bip(...notes) { if (!G.som || !ac) return; let t = ac.currentTime; for (const [hz, d, type = "square"] of notes) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.value = hz; v.gain.setValueAtTime(0.05, t); v.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d); t += d * 0.8; } }

  // ===== Falas =====
  const box = $("#fala"), say = box.querySelector("p"), opts = box.querySelector("div"); let advance = null;
  function openBox(quiz) { G.busy = true; G.held = null; paintPad(); box.hidden = false; box.classList.toggle("quiz", quiz); box.classList.toggle("baixo", quiz && !!G.adega); box.classList.toggle("alto", !quiz && !G.intro && G.me.y > 72); opts.replaceChildren(); }
  async function talk(...lines) {
    openBox(false);
    for (const raw of lines) {
      const line = raw.replaceAll("{nome}", G.nome);
      let fast = false; advance = () => { fast = true; };
      box.querySelector("i").hidden = true;
      for (let i = 2; i <= line.length && !fast; i += 2) { say.textContent = line.slice(0, i); if (i % 6 === 0) bip([520, 0.03]); await sleep(26); }
      say.textContent = line; box.querySelector("i").hidden = false;
      await new Promise((r) => { advance = r; });
    }
    advance = null; box.hidden = true; G.busy = false;
  }
  function ask({ q, o }) { // devolve o número da opção tocada
    openBox(true); say.textContent = q; box.querySelector("i").hidden = true;
    return new Promise((r) => { o.forEach((t, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = (e) => { e.stopPropagation(); opts.replaceChildren(); box.hidden = true; r(i); }; opts.append(b); }); });
  }

  // Decisão: três atitudes, cada uma com resposta. Acertar de primeira vale 10 pontos; depois de errar, 5.
  const embaralha = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  async function decide(q, opcoes) { // opcoes: [texto, retorno]; a primeira é a certa
    let resta = embaralha(opcoes), primeira = true;
    for (;;) {
      const i = await ask({ q, o: resta.map((o) => o[0]) }), o = resta[i];
      if (o === opcoes[0]) { ganha(primeira ? 10 : 5); G.f.total++; if (primeira) G.f.certas++; save(); bip([784, 0.08], [1047, 0.15]); await talk(o[1], `Boa decisão! +${primeira ? 10 : 5} pontos.`); return; }
      primeira = false; bip([180, 0.2]); await talk(o[1], "Vamos pensar em outro jeito."); resta = resta.filter((x) => x !== o);
    }
  }

  // ===== O que está na frente da capivara =====
  function target() {
    const m = G.me, [dx, dy] = DIRS[m.dir], x = Math.floor((m.x + dx * 13) / T), y = Math.floor((m.y + dy * 12) / T), c = at(x, y), cl = G.cliente;
    if (cl && G.room === "salao" && !cl.rota.length && cl.x === x && cl.y === y) return { verb: "Falar", run: cliente };
    if (c === "s" && cl && G.f.passo > 4) return { verb: "Falar", run: cliente };
    if (COISAS[c]) return G.f[COISAS[c].id] ? null : { verb: c === "5" ? "Olhar" : "Pegar", run: () => pega(COISAS[c]) };
    if (c === "c" && G.f.passo === 9) return { verb: "Pegar", run: pegaTaca };
    if (c === "S") return { verb: "Ler", run: () => talk(MAPA[G.room].sign) };
    return ACOES[c] || null;
  }
  const dica = (verb, ...t) => ({ verb, run: () => talk(...t) });
  const ACOES = {
    B: { verb: "Entrar", run: adega }, V: { verb: "Falar", run: vinhateira }, x: { verb: "Pegar", run: pegaMuda }, d: { verb: "Enxertar", run: enxerta },
    e: dica("Olhar", "Parreira enxertada: em cima, a uva de vinho. Embaixo, a raiz que resiste à filoxera."),
    G: { verb: "Falar", run: katia }, R: { verb: "Falar", run: ronan }, N: { verb: "Falar", run: cozinheira }, A: { verb: "Falar", run: colega },
    M: { verb: "Limpar", run: limpaMesa }, u: { verb: "Secar", run: secaChao }, W: { verb: "Lavar", run: () => mini("maos") }, P: { verb: "Lavar", run: () => mini("louca") }, f: { verb: "Abrir", run: geladeira },
    s: dica("Olhar", "Cadeira firme e alinhada. Mesa e cadeira prontas antes de abrir!"),
    q: dica("Olhar", "Louça limpa! Detergente, enxágue e só depois desinfetar. Nessa ordem."),
    m: dica("Olhar", "Dica do curso: confira a taça contra a luz. Mancha volta para lavar. Lasca não vai para a mesa."),
    k: dica("Olhar", "Taças penduradas de boca para baixo. Dica do curso: confira cada uma contra a luz antes de servir."),
    E: dica("Ler", "O neon do muro verde diz: \"Encha minha taça, não meu saco\"."),
    o: dica("Olhar", "O cobogó com as plantas. Folha seca no chão? Recolha antes de abrir."),
    z: dica("Olhar", "O freezer de sorvetes. Dica do curso: o que vence primeiro sai primeiro."),
    T: dica("Olhar", "O palco, com as cortinas brancas. Corredor e saída sempre livres, mesmo em noite de música!"),
    l: dica("Olhar", "O sofá do quintal. Almofada no lugar também é recepção."),
    Y: { verb: "Carinho", run: carinho },
    c: dica("Olhar", "O balcão do bar. Daqui saem as taças para o salão."),
    h: dica("Olhar", "Molho no fogo! Dica do curso: o centro do alimento precisa chegar a 75 °C."),
    t: dica("Olhar", "Dica do curso: cru e pronto não se misturam. Tábua e faca diferentes, ou lave e desinfete entre um e outro."),
    L: dica("Olhar", "Dica do curso: lixeira com tampa e pedal. Mexeu no lixo? Lave as mãos."),
  };

  async function carinho() { // a Dama, cachorra comunitária da rua, visita o boteco todo dia
    if (!G.f.dama) {
      await talk("Esta é a Dama! Ela é da rua, todo mundo cuida, e passa aqui todo dia para ver se ganha um petisco.");
      await decide("A Dama sentiu o cheiro e quer ir com você para a cozinha.", [["Faço ela ficar no quintal", "Ela deita de novo, feliz. Cozinha é lugar de alimento: bicho fica do lado de fora."], ["Deixo entrar só um pouquinho", "Pelo e pata suja contaminam o alimento, mesmo num minutinho."], ["Finjo que não vi", "Ela vai entrar atrás de você! Alguém precisa cuidar disso."]]);
      G.f.dama = true; save();
    }
    for (let i = 0; i < 4; i++) G.puffs.push({ x: 82 + i * 5, y: 78 - (i % 2) * 4, vx: (i - 1.5) * 5, vy: -16, t: 1.1, c: "#ff6f9a" }); bip([660, 0.06], [880, 0.12]); G.busy = true; await sleep(700); G.busy = false;
    await talk("A Dama abana o rabo. Que carinho bom!", "Agora lave as mãos antes de voltar ao serviço."); return goal();
  }
  // Dados da própria pessoa no app (meta que ela já vê e XP do checklist dela). Sem o dado, a fala não aparece.
  let reais = {}; Promise.resolve(novidades?.()).then((n) => { reais = comentarios(n || {}); }).catch(() => {});
  const real = (k) => (reais[k] ? [reais[k]] : []);
  async function ronan() {
    if (G.f.passo === 0) return talk("Fala, {nome}! Eu sou o Ronan. A Kátia está com o seu avental, fale com ela primeiro.");
    if (!G.f.ronan) { G.f.ronan = true; save(); await talk("Eu e a Kátia somos os donos da casa. Precisou, é só chamar!", "Está vendo a passagem ao lado do neon? Ela vai para a adega, onde aparece o Chefão da semana."); }
    return talk(G.f.passo >= FIM ? "Gostei de ver, {nome}. O boteco é seu para explorar!" : "Capricha aí, {nome}! Cliente bem recebido volta.", ...real("meta"));
  }
  async function katia() {
    const p = G.f.passo;
    if (p === 0) {
      await talk("{nome}, que bom que você chegou! Este é o seu avental.");
      G.show = "broche"; avanca(0); await talk("Avental limpo, usado só no trabalho. Ficou ótimo!"); G.show = null;
      return talk("Aqui é assim: cliente bem recebido, alimento seguro e um colega ajudando o outro.", "Primeira regra: mãos limpas. A pia branca fica na cozinha: vá pela direita até o bar e suba ao lado do balcão.", "Ficou na dúvida? Aperte B para ver as tarefas.");
    }
    if (p === 11) return avaliacao();
    if (p >= FIM) return talk("Que primeiro dia, {nome}! Amanhã tem mais.", G.f.dama ? "Até a Dama gostou de você!" : "Já conheceu a Dama, lá no quintal?");
    return talk("Agora: " + $("#meta").textContent);
  }
  async function colega() {
    if (!G.f.colega) { G.f.colega = true; save(); return talk("Oi, {nome}! Eu trabalho aqui no bar.", "Antes de abrir, a gente confere a estação: comanda, saca-rolhas, bandeja e pano limpo.", "Olho vivo: nem tudo o que está nas mesinhas serve para o cliente."); }
    return talk(G.f.passo === 9 ? "A taça está no balcão, {nome}. Pode pegar!" : "Precisou de ajuda, peça com clareza: \"Leva a água da mesa 4, por favor?\" funciona melhor que \"me ajuda aí\".", ...real("xp"));
  }
  async function cozinheira() {
    if (G.f.passo === 6) { await talk("Alergia a amendoim? Fez muito bem em perguntar!", "Deixa eu conferir a receita e o rótulo... Pronto: o petisco do dia não leva amendoim.", "Vou preparar com utensílio limpo e separado. Pode avisar a cliente!"); return avanca(6); }
    return talk("Na cozinha, cabelo preso e coberto, unha curta e nada de aliança ou relógio.", G.f.t_louca ? "E obrigada pela louça, {nome}!" : "Se sobrar um tempo, a louça está na pia. Vale treino extra!", ...falaTreino());
  }
  // ===== Treino na cozinha: a Baratinha passeia; encostou, a pessoa escolhe se luta. Regras, perguntas e bônus são os do treino da Academia. =====
  function falaTreino() {
    const { estado, horas } = treino(); if (estado === "fora" || G.f.passo < 2) return [];
    return [horas ? `Seu XP está turbinado por mais ${horas} h. Aproveite as tarefas e as aulas!` : "Viu a Baratinha solta por aqui? Encoste nela para treinar.", ...(horas || estado === "aula" ? [] : ["Vencendo o treino, suas tarefas e aulas valem 20% a mais de XP por 48 horas."])];
  }
  function andaPraga(dt) {
    const b = G.praga, m = G.me; b.calma -= dt;
    const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy), s = 24 * dt;
    if (d > s) { b.x += dx / d * s; b.y += dy / d * s; }
    else { b.x = b.tx; b.y = b.ty; const x = Math.floor(b.x / T), y = Math.floor(b.y / T), livres = Object.values(DIRS).map(([a, c]) => [x + a, y + c]).filter(([a, c]) => c > 1 && c < 6 && !solidTile(a, c)), alvo = livres[Math.floor(Math.random() * livres.length)]; if (alvo) { b.tx = alvo[0] * T + 8; b.ty = alvo[1] * T + 12; } }
    if (b.calma <= 0 && Math.abs(m.x - b.x) < 12 && Math.abs(m.y - b.y) < 11) encontra();
  }
  async function encontra() {
    const b = G.praga; b.calma = 6; bip([880, 0.06], [660, 0.06], [880, 0.12]);
    if (treino().estado === "aula") { b.calma = 40; return talk("A Baratinha! Para treinar contra ela, passe na sua primeira aula da Academia."); }
    if (await ask({ q: "Você achou a Baratinha! Quer treinar agora? São 3 perguntas.", o: ["Treinar", "Agora não"] })) { G.busy = false; return; }
    G.busy = true; const venceu = await batalha(true); if (off.signal.aborted) return;
    if (venceu) { G.praga = null; puff(b.x, b.y, GOLD); return talk("A Baratinha fugiu! XP turbinado: suas tarefas e aulas valem 20% a mais por 48 horas.", "Lave as mãos e bom serviço, {nome}!"); }
    Object.assign(b, { x: 136, y: 44, tx: 136, ty: 44, calma: 4 }); return talk("A Baratinha escapou. Respire e tente de novo quando quiser!");
  }
  async function batalha(treinando) { // a cortina fecha, a batalha abre por cima e o jogo volta de onde estava
    G.cortina = 0.001; await sleep(calm ? 50 : 620); if (off.signal.aborted) return false; G.luta = true; $("#jogo").hidden = true;
    const venceu = await lutar(treinando); if (off.signal.aborted) return false;
    $("#jogo").hidden = false; G.luta = false; G.cortina = 0; G.busy = false; $("#jogo").focus({ preventScroll: true }); return venceu;
  }
  const FIM_MINI = {
    maos: async () => { const nova = G.f.passo === 1; if (nova) ganha(10); await talk("Mãos limpas!" + (nova ? " +10 pontos." : ""), "De 40 a 60 segundos, e secar com papel toalha. Nunca no pano ou no avental."); if (nova) { avanca(1); await talk("Agora junte os materiais: eles estão nas mesinhas do salão, do bar e da cozinha."); } },
    louca: async () => { const nova = !G.f.t_louca; G.f.t_louca = true; if (nova) ganha(10); troca("P", "q"); save(); await talk("Louça brilhando!" + (nova ? " +10 pontos de treino extra." : ""), "Dica do curso: primeiro detergente, depois enxágue e só então desinfetar."); goal(); },
  };
  async function pega(o) {
    if (o.id === "lascada") {
      await talk("Uma taça... com uma lasca na borda."); await decide("O que você faz com a taça lascada?", [["Separo e aviso", "Isso! Taça lascada não vai para a mesa: pode cortar alguém."], ["Uso com a lasca virada para dentro", "A lasca continua ali. O cliente pode se cortar."], ["Deixo para servir água", "Água também vai à boca! O risco é o mesmo."]]);
      G.f.lascada = true; save(); return goal();
    }
    G.f[o.id] = true; G.show = o.id; G.me.dir = "baixo"; bip([523, 0.08], [659, 0.08], [784, 0.2]); save(); goal(); await talk(o.texto); G.show = null;
    if (G.f.passo === 2 && MATERIAIS.every((k) => G.f[k])) { ganha(10); avanca(2); await talk("Estação completa! +10 pontos.", "Tem uma mesa suja no salão. Vamos deixar tudo pronto antes de o cliente chegar."); }
  }
  async function limpaMesa() {
    if (G.f.passo < 3) return talk(G.f.pano ? "Primeiro junte todos os materiais. A mesa é a próxima!" : "Esta mesa precisa de limpeza. Falta achar um pano limpo.");
    troca("M", "m"); ganha(10); avanca(3); await talk("Mesa limpa e montada! +10 pontos.", "Dica do curso: cliente saiu, mesa limpa e remontada rápido. Mesa suja parada parece descuido.");
    G.cliente = { x: 5, y: 7, rota: [[5, 6]] }; bip([988, 0.1], [784, 0.2]); return talk("A porta abriu. Chegou uma cliente!");
  }
  async function cliente() {
    const p = G.f.passo;
    if (p === 4) {
      await decide("A cliente parou na porta. O que você faz?", [["\"Boa noite! Que bom receber você.\"", "\"Boa noite! Que lugar gostoso.\" Um sorriso e um olá logo na chegada mudam tudo."], ["Espero ela me chamar", "Ela olha em volta, sem saber se pode entrar."], ["\"Senta aí que já vai.\"", "Ela franze a testa. Faltou acolher."]]);
      avanca(4); G.busy = true; G.cliente.rota = [[5, 6], [1, 6], [1, 5]]; while (G.cliente.rota.length) await sleep(80); G.busy = false;
      return talk("Você levou a cliente até a mesa. Vá até lá para entregar o cardápio.");
    }
    if (p === 5) {
      await decide("Como você entrega o cardápio?", [["\"É sua primeira vez aqui? Posso explicar a casa.\"", "\"É sim! Me conta como funciona.\" Uma pergunta simples já mostra por onde começar."], ["Deixo na mesa e saio", "Ela abre o cardápio e fica sem saber por onde começar."], ["\"O que vai querer?\"", "\"Calma, acabei de sentar!\" Dê um tempo e ofereça ajuda."]]);
      await talk("\"Queria o petisco do dia. Mas tenho alergia a amendoim. Ele leva?\"");
      await decide("Você não tem certeza. O que responde?", [["\"Vou confirmar com a cozinha.\"", "\"Obrigada pelo cuidado!\" Alergia é coisa séria: na dúvida, confirme."], ["\"Acho que não leva.\"", "Um \"acho\" pode mandar alguém para o hospital."], ["\"Pode comer tranquila.\"", "Sem confirmar, não dá para prometer isso."]]);
      return avanca(5);
    }
    if (p === 6) return talk("\"Pode confirmar com calma, eu espero.\"");
    if (p === 7) {
      await talk("Você: \"Confirmei com a cozinha: não leva amendoim, e vão preparar separado.\"", "\"Que alívio! Então quero o petisco e uma taça de tinto.\"");
      await decide("Antes de sair da mesa, você...", [["Repito o pedido e a alergia", "\"Isso mesmo!\" Repetir evita troca e deixa a alergia bem anotada."], ["Saio correndo para agilizar", "Pressa sem conferir é o caminho mais curto para o prato errado."], ["Digo que já decorei tudo", "Memória falha, comanda não. Anote e repita."]]);
      avanca(7); G.map[4][6] = "u"; puff(6 * T + 8, 4 * T + 8, WINE); return talk("Opa! Caiu bebida no chão do salão. Alguém pode escorregar.");
    }
    if (p === 8 || p === 9) return talk("\"Sem pressa! Estou adorando a música.\"");
    if (p === 10) {
      await decide("Por onde você segura a taça ao servir?", [["Pela haste", "Taça pela base ou haste, e a mão longe da boca do copo."], ["Pela borda", "É onde a cliente vai beber! Mão não encosta ali."], ["Com a mão toda no bojo", "Esquenta o vinho e deixa marca de dedo."]]);
      avanca(10); return talk("\"Atendimento nota dez, {nome}! Vou voltar com os amigos.\"", "Missão cumprida no salão. A Kátia quer falar com você!");
    }
    return talk("\"Está tudo ótimo, {nome}. Obrigada!\"");
  }
  function secaChao() { troca("u", "."); ganha(10); avanca(8); return talk("Chão seco! +10 pontos.", "Dica do curso: caiu líquido, seque na hora e, se precisar, sinalize.", "Agora sim: a taça está no balcão do bar."); }
  async function pegaTaca() { G.show = "vinho"; G.me.dir = "baixo"; avanca(9); await talk("Uma taça de tinto. Contra a luz: sem mancha, sem batom, sem lasca. Pode levar!"); G.show = null; }
  async function geladeira() {
    if (G.f.t_etiqueta) return talk("Tudo com etiqueta. Dica do curso: pote sem etiqueta, não use e avise o responsável.");
    await talk("Treino extra: tem um pote de molho feito hoje, sem etiqueta.");
    await decide("O que vai na etiqueta?", [["Nome, preparo e validade", "Assim todo mundo sabe o que é, de quando é e até quando vale."], ["Só o nome do molho", "Falta saber de quando ele é."], ["Nome e preço", "Preço não diz se ainda está bom."]]);
    await decide("Pronto na geladeira a 4 °C: até quantos dias?", [["3 dias", "Três dias, e o dia do preparo conta como dia 1."], ["7 dias", "É tempo demais para comida preparada na casa."], ["15 dias", "É tempo demais para comida preparada na casa."]]);
    G.f.t_etiqueta = true; save(); return goal();
  }

  // ===== Desafio especial: a filoxera =====
  // Fatos conferidos em Embrapa/Cultivar e Decanter: inseto de cerca de 1 mm, nativo da América do Norte, chegou à França
  // nos anos 1860 em mudas americanas, suga a raiz, e a saída foi enxertar a videira europeia em raiz americana resistente.
  async function vinhateira() {
    if (G.f.filo === 2) return talk("Quase todo vinhedo do mundo ainda usa essa ideia: uva de um lado, raiz resistente do outro.", "Boa história para contar à mesa, {nome}!");
    if (G.f.filo === 1) return talk("Uma muda por vez, da caixa até a parreira amarela. Espere a filoxera ir para o outro lado e corra! Se a filoxera encostar, a muda cai!");
    await talk("{nome}, me ajuda! As parreiras do quintal estão amarelando, uma atrás da outra.");
    await decide("As folhas estão fracas. Onde você procura a causa?", [["Na raiz", "Achou! Um inseto de 1 milímetro, sugando a raiz: é a filoxera."], ["Só na uva", "A uva está murcha, mas isso é efeito. A causa está escondida."], ["Na garrafa", "O vinho nem foi feito ainda!"]]);
    await talk("Ela veio da América do Norte e chegou à França por volta de 1860, em mudas de videira.", "Em poucas décadas, destruiu vinhedos pela Europa quase inteira.");
    await decide("Como salvar a vinha?", [["Enxertar em raiz americana", "Isso! A videira americana aprendeu a conviver com a praga. A raiz dela resiste."], ["Regar mais", "Água não tira o inseto da raiz."], ["Cortar todas as folhas", "Sem folha a planta fica ainda mais fraca, e a praga continua na raiz."]]);
    G.f.filo = 1; G.f.enx = []; G.bicho = { x: 64, y: 64, t: 0, sai: 0 }; puff(64, 64, GOLD); bip([140, 0.15], [110, 0.15], [90, 0.3]); save(); goal();
    return talk("Lá vem ela! No jogo é gigante; de verdade, mal dá para ver.", "Pegue as mudas na caixa e enxerte as 4 parreiras.");
  }
  function pegaMuda() {
    if (G.f.filo !== 1) return talk("Mudas com raiz de videira americana, prontas para enxertar.");
    if (G.muda) return talk("Uma muda por vez!"); G.muda = true; bip([523, 0.06], [784, 0.1]); goal();
  }
  async function enxerta() {
    if (!G.f.filo) return talk("Folhas amarelas e fracas. Fale com quem cuida da vinha.");
    if (!G.muda) return talk("Falta a muda. Pegue uma na caixa, à direita.");
    const m = G.me, [dx, dy] = DIRS[m.dir], x = Math.floor((m.x + dx * 13) / T), y = Math.floor((m.y + dy * 12) / T);
    G.map[y][x] = "e"; G.muda = false; G.f.enx.push(x + "," + y); puff(x * T + 8, y * T + 8, "#9be070"); bip([659, 0.08], [880, 0.15]); save(); goal();
    if (G.f.enx.length < 4) return;
    G.f.filo = 2; ganha(20); G.bicho.sai = 0.001; save(); await talk("Raiz resistente em todas! A filoxera não tem mais como vencer."); G.f.uva = true; G.show = "uva"; G.me.dir = "baixo"; bip([523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.35]); save(); goal();
    await talk("Conquista: Parreira salva! +20 pontos.", "E é verdade: a enxertia segue sendo a principal defesa dos vinhedos."); G.show = null;
  }
  function andaBicho(dt) { // persegue devagar; encostou, a capivara é empurrada e a muda cai
    const b = G.bicho, m = G.me; if (!b) return; b.t -= dt; const longe = m.x > 112, ax = longe ? 64 : m.x, ay = longe ? 64 + 38 * Math.sin(now * 0.8) : m.y; // longe da capivara, ela ronda de cima para baixo: dá para esperar a hora certa
    const d = Math.hypot(ax - b.x, ay - b.y) || 1, v = b.t > 0 ? 0 : Math.min(22 + G.f.enx.length * 2, d / dt);
    const nx = b.x + (ax - b.x) / d * v * dt, ny = b.y + (ay - b.y) / d * v * dt;
    if (nx < 110 && nx > 22 && !boxHits(nx, b.y, 8, 5)) b.x = nx; if (ny > 24 && ny < 104 && !boxHits(b.x, ny, 8, 5)) b.y = ny;
    if (b.t <= 0 && Math.abs(m.x - b.x) < 15 && Math.abs(m.y - b.y) < 12) {
      b.t = 2.6; bip([180, 0.12], [110, 0.15]); for (let i = 0; i < 20; i++) { const ex = m.x + (m.x - b.x) / d, ey = m.y + (m.y - b.y) / d; if (ex > 8 && ex < 152 && !boxHits(ex, m.y, 5, 4)) m.x = ex; if (ey > 8 && ey < 120 && !boxHits(m.x, ey, 5, 4)) m.y = ey; }
      if (G.muda) { G.muda = false; puff(m.x, m.y - 6, "#c98a4e"); $("#meta").textContent = "Ela derrubou a muda! Pegue outra na caixa."; }
    }
  }

  // ===== Avaliação: 5 perguntas dos cursos, passa com 4 (os mesmos 80% da Academia) =====
  async function avaliacao() {
    await talk("Você foi muito bem na prática! Agora, 5 perguntas rápidas. Para passar, acerte 4.");
    let ok = 0; const erros = [];
    for (const [n, [q, o]] of embaralha(AVALIA).slice(0, 5).entries()) { const lista = embaralha(o), certo = lista[await ask({ q: `${n + 1} de 5. ${q}`, o: lista })] === o[0]; if (certo) { ok++; bip([784, 0.08], [1047, 0.12]); } else { erros.push(`${q} Resposta: ${o[0]}.`); bip([180, 0.2]); } G.busy = true; await sleep(250); }
    if (ok < 4) return talk(`Você acertou ${ok} de 5. Falta pouco! Vamos rever:`, ...erros, "Quando quiser tentar de novo, fale comigo.");
    ganha(ok * 10); G.f.nota = ok; await talk(`${ok} de 5! +${ok * 10} pontos.`, ...(erros.length ? ["Só para lembrar: " + erros[0]] : []));
    G.f.broche = true; avanca(11); G.show = "broche"; G.me.dir = "baixo"; bip([523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.35]); await talk("Conquista: Primeiro dia! Este broche é seu, {nome}."); G.show = null;
    abrePainel("Primeiro dia concluído!", [[`${G.f.pontos} pontos`, "ok"], [`${G.f.certas} de ${G.f.total} decisões certas de primeira`, "ok"], [`Avaliação: ${ok} de 5`, "ok"], ["Conquista: broche Primeiro dia", "ok"]], "Os pontos são só do jogo. As aulas da Academia é que dão XP e peças para a sua capivara.");
  }

  // Lavar a louça e lavar as mãos: tela própria, aperta A em cada passo
  function mini(kind) { G.busy = true; G.held = null; paintPad(); G.mini = { kind, n: 0, prato: 0, t: 0, hit: 9, bolhas: [] }; miniTexto(); }
  const PARTES = ["Palmas", "Dorso", "Entre os dedos", "Unhas", "Punhos"];
  function miniTexto() {
    const g = G.mini, louca = g.kind === "louca"; lastA = "";
    $("#a small").textContent = louca ? (g.n < 4 ? "Esfregar" : g.n === 4 ? "Enxaguar" : "Desinfetar") : g.n < 10 ? "Esfregar" : "Secar";
    $("#meta").textContent = louca ? `Prato ${g.prato + 1} de 3: ${g.n < 4 ? "esfregue com detergente." : g.n === 4 ? "agora enxágue." : "por último, desinfete."}` : g.n < 10 ? `${PARTES[Math.floor(g.n / 2)]}: ${g.n * 4} de 40 segundos.` : "40 segundos! Seque com papel toalha.";
  }
  function miniA() {
    const g = G.mini; if (g.hit < 0.12) return; g.hit = 0; g.n++;
    for (let i = 0; i < 5; i++) g.bolhas.push({ x: 60 + Math.random() * 40, y: 78 + Math.random() * 24, r: 2 + Math.random() * 3, t: 1.4 });
    bip([500 + g.n * 60, 0.05]); if (g.kind === "louca" && g.n === 6 && g.prato < 2) { g.prato++; g.n = 0; }
    if (g.kind === "louca" ? g.n === 6 : g.n === 11) { G.mini = null; return void FIM_MINI[g.kind](); }
    miniTexto();
  }
  function miniDraw(dt) {
    const g = G.mini, rub = g.hit < 0.25 ? Math.round(Math.sin(g.hit * 50) * 3) : 0; g.t += dt; g.hit += dt; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 10; x++) ctx.drawImage(ART.cozinha["#"], 0, 0, 16, 12, x * 16, y * 12, 16, 12);
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }, O = (x, y, rx, ry, c) => { ctx.fillStyle = c; for (let j = -Math.ceil(ry); j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2))); ctx.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 1); } };
    R(0, 58, 160, 86, LINE); R(0, 59, 160, 85, "#cfd6da"); R(0, 59, 160, 2, "#fff"); R(18, 68, 124, 66, LINE); R(19, 69, 122, 64, "#7d8b92"); R(19, 76, 122, 57, "#8fc6d6"); for (let k = 0; k < 6; k++) R(26 + ((k * 37 + g.t * 6) % 104), 82 + k * 8, 8, 1, "#d8f0f5");
    R(74, 28, 13, 5, LINE); R(75, 29, 11, 3, "#98a3a9"); R(74, 28, 5, 14, LINE); R(75, 29, 3, 12, "#dfe5e8"); R(83, 28, 6, 32, LINE); R(84, 29, 4, 31, "#98a3a9");
    const agua = g.kind === "maos" || g.n >= 4; if (agua) { R(75, 42, 3, 50, "#bfe6f0"); R(76, 42 + Math.floor(g.t * 40) % 8, 1, 44, "#fff"); }
    if (g.kind === "louca") {
      O(78, 101, 35, 25, LINE); O(78, 101, 34, 24, "#fff"); O(78, 102, 23, 15, "#dfe5e8"); O(78, 101, 22, 14, "#fdfdfd");
      [[62, 95], [88, 92], [74, 108], [94, 106]].forEach(([x, y], k) => { if (k >= g.n) { O(x, y, 7, 4, "#a8552e"); O(x - 1, y - 1, 3, 1.5, "#cf7d45"); } });
      if (g.n < 4) { const [x, y] = [[62, 95], [88, 92], [74, 108], [94, 106]][g.n]; R(x - 2 + rub, y - 8, 18, 12, LINE); R(x - 1 + rub, y - 7, 16, 6, GOLD); R(x - 1 + rub, y - 1, 16, 4, GD); }
      if (g.n === 5) { R(116, 78, 14, 26, LINE); R(117, 86, 12, 17, "#d8345f"); R(120, 79, 6, 7, "#fff"); R(108, 80, 12, 4, LINE); for (let k = 0; k < 6; k++) R(104 - (g.t * 30 + k * 7) % 34, 80 + (k % 3) * 5, 2, 2, "#fff"); }
      for (let k = 0; k < 3; k++) { const x = 122 + k * 9, limpo = k < g.prato; O(x, 48, 7, 9, LINE); O(x, 48, 6, 8, limpo ? "#fff" : "#d9b28c"); }
    } else {
      const a = g.n < 10 ? rub : 0; for (const k of [-1, 1]) { const x = 78 + k * (13 + (g.n < 10 ? 0 : 8)) + a * k; O(x, 100 + a * k, 15, 17, LINE); O(x, 100 + a * k, 14, 16, F); O(x, 104 + a * k, 9, 8, FL); for (let f = -1; f <= 1; f++) { O(x + f * 8, 85 + a * k + Math.abs(f) * 2, 5, 6, LINE); O(x + f * 8, 85 + a * k + Math.abs(f) * 2, 4, 5, FD); } }
      if (g.n < 10) for (let k = 0; k < g.n; k++) O(60 + (k * 23) % 38, 88 + (k * 17) % 26, 3 + k % 3, 3 + k % 3, "#fff");
      R(20, 6, 120, 9, LINE); R(21, 7, Math.round(118 * g.n / 10 > 118 ? 118 : 118 * g.n / 10), 7, GOLD); if (g.n >= 10) { R(112, 66, 22, 26, LINE); R(113, 67, 20, 24, "#fff"); R(113, 78, 20, 1, "#c9c1ac"); }
    }
    g.bolhas = g.bolhas.filter((b) => { b.t -= dt; b.y -= 16 * dt; O(b.x, b.y, b.r, b.r, "#fff"); R(b.x - 1, b.y - 1, 1, 1, "#8fc6d6"); return b.t > 0; });
  }

  // ===== Celular: a escala chega e a capivara responde (de faz de conta: nada é lido nem gravado na escala) =====
  const CHAMADAS = [
    { quando: (f) => f.passo >= 3, dia: "Sexta-feira", hora: "18:00 às 00:00", dica: "No app é igual: a escala de verdade chega em Agenda. Responda logo e a equipe já se organiza." },
  ];
  function fone(dt) {
    if (G.ringing > 0) { const antes = G.ringing; G.ringing -= dt; if (Math.floor(antes / 0.9) !== Math.floor(G.ringing / 0.9)) bip([1318, 0.06], [1568, 0.06], [1318, 0.06], [1568, 0.06]); if (G.ringing <= 0) { G.espera = 14; $("#meta").textContent = "Chamada perdida. O celular vai tocar de novo."; } return; }
    const c = CHAMADAS[G.f.fones || 0]; if (!c || !c.quando(G.f) || G.room === "parreiral") return;
    G.espera -= dt; if (G.espera <= 0) { G.ringing = 15; $("#meta").textContent = "O celular está tocando! Aperte A para atender."; }
  }
  async function atender() {
    const c = CHAMADAS[G.f.fones || 0], tela = $("#fone"); G.ringing = 0; G.busy = true; G.held = null; paintPad(); goal();
    $("#fone-nome").textContent = "Olá, " + G.nome; $("#fone-dia").textContent = c.dia; $("#fone-hora").textContent = c.hora + ", salão"; $("#fone-ok").hidden = true; $("#fone-botoes").hidden = false; tela.hidden = false;
    const vou = await new Promise((r) => { $("#vou").onclick = () => r(true); $("#naovou").onclick = () => r(false); });
    $("#fone-botoes").hidden = true; const ok = $("#fone-ok"); ok.hidden = false; ok.textContent = vou ? "Presença confirmada" : "Resposta enviada: não vou"; bip([784, 0.08], [1047, 0.15]); await sleep(1100); tela.hidden = true;
    G.f.fones = (G.f.fones || 0) + 1; G.espera = 6; save();
    await talk(vou ? "Combinado, {nome}! A equipe já conta com você." : "Tudo bem, {nome}. Avisar cedo dá tempo de chamar outra pessoa.", c.dica, "E mexeu no celular? Lave as mãos antes de voltar ao preparo.");
  }

  // ===== Passagem da adega: a capivara troca o avental pela armadura e enfrenta o Chefão da semana =====
  // As peças vêm das aulas aprovadas (capivara-pecas.mjs) e a batalha é a mesma do cartão, com as mesmas regras do servidor.
  const vestida = () => { const v = Object.fromEntries(pecas.map((p) => [p.id, p.tem && !!G.f.vestiu?.[p.id]])); return { ...v, lendaria: !!(v.capa && v.escudo && v.espada) }; };
  const chamaAdega = () => chefao().estado === "livre" || pecas.some((p) => p.tem && !G.f.vestiu?.[p.id]);
  async function adega() {
    G.adega = { gear: vestida(), brilho: 0 }; G.fade = 0; $("#meta").textContent = "Passagem da adega: toque numa peça para saber mais."; $("#a small").textContent = "Seguir"; lastA = "";
    if (!G.f.adega) { await talk("Oi, {nome}! Eu cuido da adega.", "Nesta passagem a capivara deixa o avental e veste a armadura para enfrentar o Chefão da semana.", "Cada peça se conquista estudando. Toque numa delas e eu explico como."); G.f.adega = true; save(); }
    for (;;) {
      const e = await escolhePeca(), p = pecas.find((x) => x.id === e);
      if (!p) { if (e === "lutar") { if (await enfrenta()) break; continue; } break; }
      if (p.tem && !G.f.vestiu?.[p.id]) { await veste(p); continue; }
      if (p.tem) { await talk(`${p.name}: esta já é sua, {nome}!`); continue; }
      await talk(`${p.name}? ${p.how}, na Academia. ${p.id === "elmo" ? "Cada semana com uma aula aprovada ou um treino vencido conta." : "Passou na avaliação, a peça é sua para sempre."}`);
      if (p.curso && await ask({ q: "Quer ver o curso agora? O jogo fica salvo.", o: ["Ver o curso", "Continuar aqui"] }) === 0) return sair(p.curso);
    }
    G.adega = null; G.busy = false; G.fade = 0.5; goal();
    if (G.f.passo > 0) await talk("Armadura guardada e avental de volta. Bom serviço, {nome}!"); goal();
  }
  async function veste(p) {
    G.f.vestiu = { ...G.f.vestiu, [p.id]: true }; const antes = G.adega.gear; G.adega.gear = vestida(); G.adega.brilho = 0.6; save();
    bip([523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.25]); await talk(`Você vestiu: ${p.name}!`);
    if (G.adega.gear.lendaria && !antes.lendaria) { G.adega.brilho = 0.6; bip([784, 0.1], [988, 0.1], [1175, 0.1], [1568, 0.4]); await talk("Capa, escudo e espada: a armadura ficou dourada. Você é a Capivara Lendária!"); }
  }
  function escolhePeca() { // devolve o id da peça tocada, "lutar" ou "sair"
    const el = $("#loja"), p = document.createElement("p"), fim = document.createElement("div"); G.busy = true; G.held = null; paintPad();
    p.textContent = "Peças da sua capivara"; el.hidden = false;
    return new Promise((r) => {
      const botao = (id, ...dentro) => { const b = document.createElement("button"); b.type = "button"; b.append(...dentro); b.onclick = () => { el.hidden = true; r(id); }; return b; };
      const linhas = pecas.map((x) => {
        const nova = x.tem && !G.f.vestiu?.[x.id], img = document.createElement("canvas"), t = document.createElement("span"), s = document.createElement("small"); img.width = img.height = 16; img.getContext("2d").drawImage(SPR[x.id], 0, 0);
        s.textContent = !x.tem ? x.how : nova ? "Conquistada! Toque para vestir" : "✓ É sua"; t.append(x.name, s); const b = botao(x.id, img, t); b.className = !x.tem ? "falta" : nova ? "nova" : ""; return b;
      });
      fim.append(botao("lutar", "Ir ao chefão"), botao("sair", "Voltar ao salão")); el.replaceChildren(p, ...linhas, fim); el.scrollTop = 0;
    });
  }
  async function enfrenta() { // true quando a batalha aconteceu
    const c = chefao();
    if (c.estado !== "livre") { await talk({ aula: `Dá para ouvir ${c.quem} daqui... Para entrar na batalha, passe na sua primeira aula da Academia.`, hoje: "Você já lutou hoje. Amanhã tem mais!", vencido: `Silêncio total: a equipe já venceu ${c.quem} esta semana. Segunda-feira chega outro.` }[c.estado] || "A porta emperrou. Confira a internet e tente mais tarde."); return false; }
    for (const p of pecas) if (p.tem && !G.f.vestiu?.[p.id]) await veste(p); // na batalha ela leva tudo o que é dela
    await talk(`Do outro lado está ${c.quem}. É uma batalha por dia, e quem ataca é a resposta certa.`);
    if (await ask({ q: "Tudo pronto?", o: ["Enfrentar o chefão", "Ainda não"] })) return false;
    G.busy = true; await batalha(false); G.busy = true; return true;
  }
  const nuas = {}; // desenhos da capivara grande, um por conjunto de peças
  function adegaDraw(dt) { // o mesmo desenho da batalha, para as duas partes parecerem uma só
    const a = G.adega, k = Object.keys(a.gear).filter((x) => a.gear[x]).join(), art = (nuas[k] ||= buildArt("barata", a.gear)), X = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; X(0, 0, 160, 144, "#3a1d1a");
    for (let y = 0; y < 90; y += 9) { X(0, y, 160, 1, "#2a1210"); for (let x = (y / 9 % 2) * 10; x < 160; x += 20) X(x, y, 1, 9, "#2a1210"); }
    X(0, 88, 160, 56, "#7a4a28"); for (let y = 88; y < 144; y += 11) X(0, y, 160, 1, "#5a321a");
    for (const x of [8, 60, 112]) { X(x, 8, 40, 26, LINE); X(x + 1, 9, 38, 24, "#6b4226"); for (let i = 0; i < 6; i++) { X(x + 4 + i * 6, 12, 4, 4, "#2d1510"); X(x + 5 + i * 6, 13, 2, 2, i % 2 ? "#8c1f45" : "#4f8a3a"); X(x + 4 + i * 6, 23, 4, 4, "#2d1510"); X(x + 5 + i * 6, 24, 2, 2, i % 3 ? "#4f8a3a" : "#8c1f45"); } X(x + 1, 20, 38, 1, LINE); }
    const luz = 20 + Math.sin(now * 5) * 1.5; ctx.fillStyle = "rgba(255,214,130,.13)"; ctx.beginPath(); ctx.arc(104, 62, luz * 2.6, 0, 7); ctx.fill();
    big(SPR.adega[Math.floor(now * 1.6) % 2], 26, 92, 1.75);
    const y = 18 + Math.floor(now * 1.6) % 2, w = art.sword.parada; ctx.drawImage(art.capy, 52, y); if (w) ctx.drawImage(w[0], 52 - OX, y - OY);
    if (a.brilho > 0) { a.brilho -= dt; ctx.globalAlpha = Math.max(0, a.brilho); ctx.drawImage(art.capyW, 52, y); ctx.globalAlpha = 1; for (let i = 0; i < 8; i++) X(104 + Math.cos(i * 0.8) * (60 - a.brilho * 60), 58 + Math.sin(i * 0.8) * (50 - a.brilho * 50), 3, 3, i % 2 ? GOLD : "#fff"); }
  }

  // ===== Botões =====
  function pressA() {
    if (G.intro && !advance) return skip();
    if (advance) return advance();
    if (G.painel) return fechaPainel();
    if (G.mini) return miniA();
    if (G.busy || G.slide) return;
    const t = target(); if (t) return t.run();
    if (G.ringing > 0) return atender();
  }
  function pressB() { if (G.intro && !advance) return skip(); if (advance) return advance(); if (G.painel) return fechaPainel(); if (!G.busy && !G.slide) tarefas(); }

  // ===== Passagem de uma tela para outra =====
  function leave(dir) {
    const next = MAPA[G.room].to?.[dir]; if (!next) return;
    const old = document.createElement("canvas"); old.width = 160; old.height = 128; const save2 = G.me.hide; G.me.hide = true; scene(old.getContext("2d")); G.me.hide = save2;
    const [dx, dy] = DIRS[dir], m = G.me; load(next);
    const fx = m.x - dx * 160, fy = m.y - dy * 128, tx = dx ? (dx > 0 ? 9 : 151) : m.x, ty = dy ? (dy > 0 ? 9 : 117) : m.y;
    G.slide = { old, dx, dy, t: 0, fx, fy, tx, ty }; m.x = fx; m.y = fy;
  }
  function enter(room, x, y, dir) { load(room); Object.assign(G.me, { x, y, dir }); G.fade = 0.5; G.safe = { room, x, y }; save(); bip([300, 0.08], [220, 0.12]); }

  // ===== Um passo do jogo =====
  function walk(dt) {
    const m = G.me; if (!G.held) { m.t = 0; return; }
    m.dir = G.held; 
    const [dx, dy] = DIRS[m.dir], s = 72 * dt; m.t += dt;
    const nx = m.x + dx * s, ny = m.y + dy * s;
    if ((nx < 3 || nx > 157 || ny < 3 || ny > 125)) return leave(m.dir);
    const inside = (x, y) => boxHits(Math.max(5, Math.min(154, x)), Math.max(4, Math.min(123, y)), 5, 4);
    if (!inside(nx, ny)) { m.x = nx; m.y = ny; }
    else { // desliza nas quinas
      for (const k of [1, -1]) for (let i = 1; i <= 6; i++) if (!inside(m.x + dx * s + (dy ? k * i : 0), m.y + dy * s + (dx ? k * i : 0))) { if (dy) m.x += k * Math.min(s, i); else m.y += k * Math.min(s, i); return; }
    }
    const c = at(Math.floor(m.x / T), Math.floor(m.y / T));
    const go = MAPA[G.room];
    if (c === "D" && m.y < 45) enter(...go.porta);
    else if (c === "X" && m.y > 116) enter(...go.sai);
  }
  function step(dt) {
    G.fade = Math.max(0, G.fade - dt);
    G.puffs = G.puffs.filter((p) => { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t > 0; });
    andaCliente(dt); if (G.bicho?.sai) { G.bicho.sai += dt; if (G.bicho.sai > 1.6) G.bicho = null; }
    if (G.slide) { const s = G.slide, m = G.me; s.t = Math.min(1, s.t + dt / 0.45); m.x = s.fx + (s.tx - s.fx) * s.t; m.y = s.fy + (s.ty - s.fy) * s.t; m.t += dt; if (s.t >= 1) { G.slide = null; G.safe = { room: G.room, x: m.x, y: m.y }; save(); } return; }
    if (G.busy) return;
    walk(dt); if (G.busy || G.slide) return;
    if (G.bicho && !G.bicho.sai) andaBicho(dt);
    if (G.praga) andaPraga(dt);
    fone(dt); labelA();
  }

  // ===== Desenho =====
  let now = 0;
  function scene(c) {
    const sombra = (x, y, r) => { c.fillStyle = "rgba(35,12,18,.28)"; c.beginPath(); c.ellipse(x, y, r, r * 0.38, 0, 0, 7); c.fill(); };
    const alerta = (x, y) => { c.fillStyle = LINE; c.fillRect(x - 1, y - 1, 9, 11); c.fillStyle = "#fff8e7"; c.fillRect(x, y, 7, 9); c.fillStyle = "#d8345f"; c.fillRect(x + 3, y + 1, 2, 4); c.fillRect(x + 3, y + 6, 2, 2); };
    const m = MAPA[G.room], art = ART[m.zone], list = [];
    const spr = (img, x, y, foot) => list.push([foot, () => c.drawImage(img, Math.round(x - img.width / 2), Math.round(foot - img.height + (y || 0)))]);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const ch = G.map[y][x], t = ch === "#" && y > 0 && art.lado ? art.lado : art[ch], cx = x * T + 8, foot = y * T + 16;
      c.drawImage(Array.isArray(t) ? t[x % 2] : t || art["."], x * T, y * T);
      if (MOVEL[ch]) { let k = x; while (G.map[y][k - 1] === ch) k--; const n = LADOS[ch] || 2; if ((x - k) % n === 0) spr(MOVEL[ch], cx + (n - 1) * 8, 0, foot); }
      if (PECA[ch]) (ch === "u" ? c.drawImage(PECA.u, x * T, y * T + 2) : spr(PECA[ch], cx, 0, foot));
      if (ch === "S") spr(SPR.placa, cx, 0, foot);
      if (ch === "Y") { sombra(cx, foot - 2, 12); spr(SPR.cachorro[Math.floor(now / 0.9) % 2], cx, 0, foot); }
      if (ch === "s") spr(CADEIRA, cx, 0, foot - 3);
      if (ch === "B") list.push([foot + 0.1, () => { if (chefao().estado === "livre" && Math.floor(now * 1.3) % 5) { c.fillStyle = "#ff5a3c"; c.fillRect(cx - 3, foot - 15, 2, 2); c.fillRect(cx + 2, foot - 15, 2, 2); } }]);
      if (ch === "B" && chamaAdega() && Math.floor(now * 2.5) % 3) list.push([998, () => alerta(cx - 4, 1)]);
      if (NPC[ch]) { sombra(cx, foot - 2, 7); spr(SPR[NPC[ch].img][Math.floor(now / 0.6 + x) % 2], cx, 0, foot); if (NPC[ch].chama() && Math.floor(now * 2.5) % 3) list.push([998, () => alerta(cx - 4, foot - 42)]); }
      if (COISAS[ch]) { spr(MESINHA, cx, 0, foot); if (!G.f[COISAS[ch].id]) list.push([foot + 0.1, () => c.drawImage(SPR[COISAS[ch].id], cx - 6, foot - 24 + Math.round(Math.sin(now * 3)))]); }
    }
    if (G.room === "praca") list.push([47, () => c.drawImage(SPR.fachada, 0, 0)]);
    if (m.luzes) list.push([997, () => { // parreira e cordão de luzes por cima do quintal
      for (let x = 0; x < 160; x += 7) { const y = Math.round(3 + 2 * Math.sin(x / 9)); c.fillStyle = "#6b4226"; c.fillRect(x, 2, 7, 1); c.fillStyle = x % 2 ? "#4f9a4c" : "#7cc25a"; c.fillRect(x, y - 2, 6, 3); c.fillRect(x + 1, y + 1, 3, 1); if (x % 3 === 0) { c.fillStyle = "#b9b04a"; c.fillRect(x + 2, y - 1, 3, 2); } }
      for (let k = 0; k < 9; k++) { const x = 10 + k * 17, y = 11 + (k % 2) * 3; c.fillStyle = LINE; c.fillRect(x, 5, 1, y - 5); c.fillStyle = "rgba(255,226,140,.22)"; c.fillRect(x - 3, y - 2, 7, 7); c.fillStyle = Math.floor(now * 2 + k * 1.7) % 7 ? "#fff3b0" : "#ffd36a"; c.fillRect(x - 1, y, 3, 3); }
    }]);
    if (G.room === "bar") list.push([33, () => c.drawImage(LETRAS, 20, 1)]);
    const cl = G.cliente; if (cl && G.room === "salao") { sombra(cl.x * T + 8, cl.y * T + 14, 7); spr(SPR.cliente[Math.floor(now / (cl.rota.length ? 0.15 : 0.6)) % 2], cl.x * T + 8, 0, cl.y * T + 16); if (!cl.rota.length && [4, 5, 7, 10].includes(G.f.passo) && Math.floor(now * 2.5) % 3) list.push([998, () => alerta(cl.x * T + 4, cl.y * T - 26)]); }
    const pr = G.praga; if (pr) { sombra(pr.x, pr.y + 2, 8); spr(SPR.baratinha[Math.floor(now * 7) % 2], pr.x, 0, pr.y + 4); }
    const bi = G.bicho; if (bi) { const k = Math.max(0.12, (1 - (G.f.enx.length % 4) * 0.13) * (bi.sai ? 1 - bi.sai / 1.6 : 1)), im = SPR.filoxera[bi.t > 0 ? 0 : Math.floor(now * 6) % 2], w = Math.round(34 * k), h = Math.round(32 * k); sombra(bi.x, bi.y + 7, 11 * k); list.push([bi.y + 8, () => c.drawImage(im, Math.round(bi.x - w / 2), Math.round(bi.y + 9 - h), w, h)]); }
    if (G.room === "bar" && G.f.passo === 9) list.push([999, () => c.drawImage(SPR.vinho, 58, 18 + Math.round(Math.sin(now * 3)))]);
    if (!G.me.hide) me(c, list, sombra);
    list.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
    for (const p of G.puffs) { c.fillStyle = p.c; const r = p.t > 0.2 ? 3 : 2; c.fillRect(Math.round(p.x), Math.round(p.y), r, r); }
  }
  function me(c, list, shade) {
    const m = G.me;
    shade(m.x, m.y + 5, 7);
    const img = SPR.me[+(G.f.passo > 0)][m.dir][m.t ? Math.floor(m.t * 8) % 2 : 0];
    if (G.ringing > 0) list.push([999, () => { const k = Math.floor(now * 14) % 2, up = Math.max(28, m.y); c.drawImage(SPR.fone, Math.round(m.x + 7 + k), Math.round(up - 27)); c.fillStyle = "#d8345f"; for (const [a, b] of [[4, -25], [4, -21], [19, -25], [19, -21]]) c.fillRect(Math.round(m.x + a - 1 + k), Math.round(up + b), 2, 1); }]);
    list.push([m.y + 6, () => { c.drawImage(img, Math.round(m.x - 11), Math.round(m.y + 7 - 24)); if (G.muda) c.drawImage(SPR.muda, Math.round(m.x - 4), Math.round(m.y - 31)); if (G.show) { const it = SPR[G.show]; c.drawImage(it, Math.round(m.x - it.width / 2), Math.round(m.y - 19 - it.height)); } }]);
  }
  const hud = () => { // passos da missão à esquerda, materiais à direita
    ctx.fillStyle = "#2b1016"; ctx.fillRect(0, 0, 160, HUD);
    for (let i = 0; i < FIM; i++) { ctx.fillStyle = i < G.f.passo ? GOLD : i === G.f.passo && Math.floor(now * 2) % 2 ? "#d8345f" : "#6d4c5d"; ctx.fillRect(4 + i * 6, 5, 4, 6); }
    let x = 156; for (const k of ["uva", "broche", "vinho", "pano", "bandeja", "saca", "comanda"]) if (k === "vinho" ? G.f.passo === 10 : G.f[k]) { x -= SPR[k].width; ctx.drawImage(SPR[k], x, 2); }
  };
  function draw(dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.fillStyle = "#170a0c"; ctx.fillRect(0, 0, 160, 144);
    ctx.save(); ctx.translate(0, HUD);
    if (G.slide) { const s = G.slide, ox = Math.round(s.dx * 160 * (1 - s.t)), oy = Math.round(s.dy * 128 * (1 - s.t)); ctx.drawImage(s.old, ox - s.dx * 160, oy - s.dy * 128); ctx.translate(ox, oy); G.me.hide = false; scene(ctx); } else scene(ctx);
    ctx.restore();
    if (G.fade > 0) { ctx.globalAlpha = Math.min(1, G.fade * 2.4); ctx.fillStyle = "#170a0c"; ctx.fillRect(0, HUD, 160, 128); ctx.globalAlpha = 1; }
    hud(); paint(dt);
  }
  function paint(dt = 0) {
    if (G.cortina) { G.cortina += dt; const p = Math.min(1, G.cortina / 0.56); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = LINE; for (let i = 0; i < 9; i++) ctx.fillRect(Math.round(i % 2 ? 160 - 160 * p : 0), i * 16, Math.ceil(160 * p), 16); }
    if (!G.verde) return void out.drawImage(buf, 0, 0);
    const d = ctx.getImageData(0, 0, 160, 144), p = d.data, P = [[28, 52, 38], [62, 106, 62], [139, 172, 85], [214, 226, 154]]; // quatro tons de verde
    for (let i = 0; i < p.length; i += 4) { const l = p[i] * 0.3 + p[i + 1] * 0.55 + p[i + 2] * 0.15, q = P[l < 60 ? 0 : l < 120 ? 1 : l < 185 ? 2 : 3]; p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; }
    out.putImageData(d, 0, 0);
  }
  let last = 0, acc = 0;
  function frame(ms) {
    if (off.signal.aborted) return; requestAnimationFrame(frame); if (G.luta) { last = ms; return; }
    const dt = Math.min(0.05, (ms - last) / 1000 || 0); last = ms; now += dt; if (G.intro) { intro(dt); return paint(); } if (G.mini) { miniDraw(dt); return paint(); } if (G.adega) { adegaDraw(dt); return paint(dt); }
    acc += dt; while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; } draw(dt);
  }

  // ===== Abertura: ligar, estrela, duelo, título e a cozinheira =====
  const abre = $("#abre"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, ease = (p) => 1 - (1 - Math.max(0, Math.min(1, p))) ** 3;
  const big = (img, x, foot, k = 2, turn = false) => { ctx.save(); ctx.translate(Math.round(x), Math.round(foot)); if (turn) ctx.scale(-1, 1); ctx.drawImage(img, Math.round(-img.width * k / 2), Math.round(-img.height * k), Math.round(img.width * k), Math.round(img.height * k)); ctx.restore(); };
  const veil = (a, c = "#fff8e7") => { if (a > 0) { ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = c; ctx.fillRect(0, 0, 160, 144); ctx.globalAlpha = 1; } };
  function phase(name) { G.intro = { name, t: 0 }; abre.className = name + (G.verde ? " verde" : ""); music(name); $("#a small").textContent = name === "ligar" ? "Ligar" : name === "titulo" ? "Começar" : name === "ola" ? "Seguir" : "Pular"; lastA = ""; $("#meta").textContent = { ligar: "Aperte A para ligar.", titulo: saved ? `Que bom te ver de novo, ${G.nome}! Aperte A para continuar.` : "Aperte A para começar." }[name] || ""; }
  function skip() { // A, B, seta ou toque na tela
    const n = G.intro.name; if (G.intro.t < 0.2) return;
    if (n === "ligar") { if (G.som) sound(); phase(saved ? "titulo" : "estrela"); } else if (n === "estrela" || n === "chegada") phase("titulo");
    else if (n === "titulo") { bip([784, 0.08], [1047, 0.2]); if (saved) play(); else hello(); }
  }
  function play() { G.intro = null; abre.className = ""; music(null); G.busy = false; G.held = null; G.fade = 0.5; lastA = ""; goal(); }
  async function hello() {
    phase("ola"); G.busy = true; await sleep(700);
    await talk("Olá, {nome}! Boas-vindas ao Città Boteco de Vinhos!", "Nós somos a Kátia e o Ronan, os donos da casa. Hoje é o seu primeiro dia.");
    G.intro.who = "equipe"; await talk("Aqui tem cliente para receber, cozinha para cuidar e muita coisa para aprender.");
    G.intro.who = "capivara"; await talk("Você vai ser a nossa capivara. Espero você lá dentro!");
    G.busy = true; G.intro.who = "encolhe"; G.intro.t = 0; await sleep(1100); play();
  }
  const ELENCO = ["cliente", "cozinheira", "colega", "katia", "ronan", "filoxera"];
  function intro(dt) {
    const i = G.intro, t = (i.t += dt); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    if (i.name === "ligar") { ctx.fillStyle = "#170a0c"; ctx.fillRect(0, 0, 160, 144); big(SPR.me[0].baixo[0], 80, 78 + Math.round(Math.sin(now * 2)), 2); }
    if (i.name === "estrela") {
      ctx.fillStyle = "#170a0c"; ctx.fillRect(0, 0, 160, 144);
      const p = Math.min(1, t / 0.9), x = 170 - p * 100, y = -12 + p * 72; // uma uva cadente vira brilho
      if (p < 1) for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? GOLD : "#d2517f"; ctx.fillRect(Math.round(x + 8 + k * 7), Math.round(y - 4 - k * 5), 3 - (k >> 1), 3 - (k >> 1)); }
      if (p < 1) ctx.drawImage(SPR.uva, Math.round(x), Math.round(y), 18, 18);
      else for (let k = 0; k < 14; k++) { const a = t - 0.9 - k * 0.07; if (a > 0 && a < 0.9) { ctx.fillStyle = k % 3 ? GOLD : "#fff"; const px = 24 + (k * 47) % 114, py = 84 + (k * 13) % 12 + a * 26; ctx.fillRect(px, Math.round(py), 2, 2); ctx.fillRect(px - 1, Math.round(py) - 5, 1, 1); } }
      veil((t - 3) * 3, "#170a0c"); if (t > 3.4) phase("chegada");
    }
    if (i.name === "chegada") { // fim de tarde: a capivara chega para o primeiro dia
      ctx.fillStyle = "#16285e"; ctx.fillRect(0, 0, 160, 144); ctx.fillStyle = "#fff"; for (let k = 0; k < 9; k++) ctx.fillRect((k * 41 + 9) % 158, (k * 17) % 24 + 2, 1, 1);
      const cam = Math.round(160 - ease(t / 3.4) * 140), entra = t > 3.5, x = 262 - Math.min(1, t / 3.2) * 166; // anda do letreiro até o portão
      ctx.drawImage(SPR.fachada, -cam, 14, 320, 96); ctx.fillStyle = "#a8967f"; ctx.fillRect(0, 110, 160, 34); ctx.fillStyle = "#8d7c67"; ctx.fillRect(0, 110, 160, 2); ctx.fillStyle = "#4b4a57"; ctx.fillRect(0, 132, 160, 12);
      if (entra) { ctx.fillStyle = "rgba(255,236,170,.3)"; ctx.fillRect(-cam, 42, 142, 74); }
      if (t < 4.3) big(SPR.me[0][t > 3.2 ? "cima" : "esquerda"][t < 3.2 ? Math.floor(t * 7) % 2 : 0], x - cam, t > 3.2 ? 126 - Math.max(0, t - 3.6) * 16 : 126);
      if (!i.a && entra) { i.a = 1; bip([988, 0.08], [1319, 0.25]); }
      veil((t - 4.4) * 2.5); if (t > 4.9) phase("titulo");
    }
    if (i.name === "titulo") {
      ["#111f4d", "#16285e", "#1a3070", "#16285e"].forEach((cor, k) => { ctx.fillStyle = cor; ctx.fillRect(0, k * 16, 160, 16); }); ctx.fillStyle = "#cfe0ff"; for (let k = 0; k < 14; k++) ctx.fillRect((k * 41 + 5) % 158, (k * 23) % 56, 1, 1);
      ctx.drawImage(SPR.fachada, 0, 60); ctx.fillStyle = "#a8967f"; ctx.fillRect(0, 108, 160, 36); ctx.fillStyle = "#8d7c67"; ctx.fillRect(0, 108, 160, 1); ctx.fillStyle = "#4b4a57"; ctx.fillRect(0, 126, 160, 18);
      const c = t % 2.6, quem = ELENCO[Math.floor(t / 2.6) % ELENCO.length], x = c < 0.5 ? 200 - 76 * ease(c / 0.5) : c > 2.2 ? 124 + (c - 2.2) * 200 : 124, im = SPR[quem], hop = c > 1 && c < 1.4 ? Math.sin((c - 1) / 0.4 * Math.PI) * 8 : 0;
      ctx.fillStyle = "rgba(35,12,18,.3)"; ctx.fillRect(23, 118, 34, 4); ctx.fillRect(Math.round(x - 16), 118, 32, 4);
      big(im[Math.floor(now * 2) % 2], x, 121, 1.5); big(SPR.me[1].direita[0], 40, 121 - hop); if (t < 0.5) veil(1 - t * 2);
      if (!i.a && t > 0.42) { i.a = 1; bip([80, 0.25, "triangle"]); }
    }
    if (i.name === "ola") {
      ctx.fillStyle = "#f9e4bd"; ctx.fillRect(0, 0, 160, 144); ctx.fillStyle = "#f2c98f"; ctx.beginPath(); ctx.ellipse(80, 84, 46, 9, 0, 0, 7); ctx.fill();
      if (i.who === "equipe") ["cozinheira", "cliente", "colega"].forEach((k, n) => big(SPR[k][Math.floor(now * 1.6 + n) % 2], 40 + n * 40, 86));
      else if (i.who === "capivara") big(SPR.me[0].baixo[Math.floor(now * 2) % 2], 80, 86, 3);
      else if (i.who === "encolhe") { big(SPR.me[0].baixo[0], 80, 86, t < 0.35 ? 2 : t < 0.7 ? 1.5 : 1); veil((t - 0.75) * 3.5, "#170a0c"); }
      else ["katia", "ronan"].forEach((k, n) => big(SPR[k][Math.floor(now * 1.6 + n) % 2], 54 + n * 52 + 110 * (1 - ease(t / 0.6)), 86, 2.5));
      if (!i.who) ctx.drawImage(SPR.letreiroBone, Math.round(93 + 110 * (1 - ease(t / 0.6))), 23 + (Math.floor(now * 1.6 + 1) % 2) * 2);
    }
  }

  // Música própria: melodia e baixo em meias-notas (número MIDI, tempos); "titulo" repete
  const TUNES = { estrela: { bpm: 150, lead: [[88, 0.5], [83, 0.5], [79, 0.5], [76, 0.5], [0, 0.5], [79, 0.5], [83, 0.5], [88, 2]], bass: [] },
    chegada: { bpm: 116, lead: [[64, 0.5], [0, 0.5], [68, 0.5], [71, 0.5], [73, 1], [71, 0.5], [68, 0.5], [69, 0.5], [0, 0.5], [73, 0.5], [71, 0.5], [68, 1], [66, 0.5], [68, 0.5], [64, 1.5]], bass: [[40, 1], [47, 1], [40, 1], [47, 1], [45, 1], [52, 1], [47, 1], [47, 1], [40, 1.5]] },
    titulo: { bpm: 132, loop: true, lead: [[69, 1], [73, 0.5], [76, 0.5], [78, 1.5], [76, 0.5], [74, 1], [73, 0.5], [71, 0.5], [73, 2], [66, 1], [69, 0.5], [73, 0.5], [71, 1.5], [69, 0.5], [68, 0.5], [71, 0.5], [76, 1], [0, 0.5], [64, 0.5], [66, 0.5], [68, 0.5], [69, 1], [73, 0.5], [76, 0.5], [81, 1.5], [78, 0.5], [76, 1], [74, 0.5], [73, 0.5], [71, 2], [74, 0.5], [73, 0.5], [71, 0.5], [68, 0.5], [69, 1.5], [64, 0.5], [69, 2]], bass: [[45, 1], [52, 1], [50, 1], [57, 1], [50, 1], [52, 1], [45, 1], [52, 1], [42, 1], [49, 1], [47, 1], [54, 1], [40, 1], [47, 1], [40, 1], [52, 1], [45, 1], [52, 1], [50, 1], [57, 1], [50, 1], [52, 1], [47, 1], [54, 1], [40, 1], [47, 1], [45, 1], [40, 1], [45, 2]] } };
  let bus = null, again = 0;
  function music(name) {
    clearTimeout(again); if (bus) { bus.disconnect(); bus = null; }
    const tune = TUNES[name]; if (!tune || !G.som || !ac) return;
    bus = ac.createGain(); bus.gain.value = 0.045; bus.connect(ac.destination); const beat = 60 / tune.bpm, t0 = ac.currentTime + 0.05; let end = t0;
    for (const [part, type, vol] of [[tune.lead, "square", 1], [tune.bass, "triangle", 2.2]]) { let t = t0; for (const [n, d] of part) { if (n) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.value = 440 * 2 ** ((n - 69) / 12); v.gain.setValueAtTime(vol, t); v.gain.linearRampToValueAtTime(vol * 0.5, t + d * beat * 0.7); v.gain.linearRampToValueAtTime(0, t + d * beat * 0.95); o.connect(v).connect(bus); o.start(t); o.stop(t + d * beat); } t += d * beat; } end = Math.max(end, t); }
    if (tune.loop) again = setTimeout(() => music(name), (end - ac.currentTime) * 1000);
  }
  function sound() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { G.som = false; } }
  document.addEventListener("visibilitychange", () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); }, { signal: off.signal });
  off.signal.addEventListener("abort", () => { clearTimeout(again); ac?.close(); });

  // ===== Toque e teclado =====
  const pad = $("#pad"); let padId = null; const keys = [];
  function paintPad() { pad.querySelectorAll("[data-d]").forEach((s) => s.classList.toggle("on", s.dataset.d === G.held)); }
  const hold = (d) => { if ((G.busy || G.intro) && d) return; if (d !== G.held) { G.held = d; paintPad(); } };
  const padDir = (e) => { const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return Math.hypot(x, y) < 12 ? G.held : Math.abs(x) > Math.abs(y) ? (x > 0 ? "direita" : "esquerda") : y > 0 ? "baixo" : "cima"; };
  pad.addEventListener("pointerdown", (e) => { e.preventDefault(); if (advance) return advance(); if (G.painel) return fechaPainel(); if (G.intro) return skip(); padId = e.pointerId; try { pad.setPointerCapture(padId); } catch { /* segue */ } hold(padDir(e)); });
  pad.addEventListener("pointermove", (e) => { if (e.pointerId === padId) hold(padDir(e)); });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(t, (e) => { if (e.pointerId === padId) { padId = null; hold(null); } });
  for (const [id, f] of [["#a", pressA], ["#b", pressB]]) { $(id).addEventListener("pointerdown", (e) => { e.preventDefault(); f(); }); $(id).addEventListener("click", (e) => { if (e.detail === 0) f(); }); }
  $(".tela").addEventListener("click", () => { if (G.intro && !advance) skip(); });
  box.addEventListener("click", (e) => { if (advance) { e.stopPropagation(); advance(); } });
  const KEYS = { ArrowUp: "cima", ArrowDown: "baixo", ArrowLeft: "esquerda", ArrowRight: "direita" };
  addEventListener("keydown", (e) => {
    if (G.luta) return; const alvo = e.composedPath()[0];
    if (KEYS[e.key]) { e.preventDefault(); if (!keys.includes(KEYS[e.key])) keys.unshift(KEYS[e.key]); hold(keys[0]); }
    else if (!e.repeat && !alvo.closest?.("button")) { if (["z", "Z", "Enter", " "].includes(e.key)) { e.preventDefault(); pressA(); } if (["x", "X"].includes(e.key)) pressB(); }
  }, { signal: off.signal });
  addEventListener("keyup", (e) => { const d = KEYS[e.key]; if (d) { if (keys.includes(d)) keys.splice(keys.indexOf(d), 1); hold(keys[0] || null); } }, { signal: off.signal });
  addEventListener("blur", () => { keys.length = 0; hold(null); }, { signal: off.signal });
  $("#jogo").addEventListener("contextmenu", (e) => e.preventDefault());
  $("#cor").onclick = (e) => { G.verde = !G.verde; e.target.textContent = G.verde ? "Cores" : "Verde"; abre.classList.toggle("verde", G.verde); e.target.blur(); };
  $("#som").onclick = (e) => { G.som = !G.som; setSoundOn(G.som); if (G.som) { sound(); bip([660, 0.08], [880, 0.12]); } music(G.som ? G.intro?.name : null); e.target.setAttribute("aria-pressed", G.som); e.target.textContent = G.som ? "Som" : "Mudo"; e.target.blur(); };
  $("#zero").onclick = (e) => { if (e.target.dataset.sure) return zerar(); e.target.dataset.sure = 1; e.target.textContent = "Certeza?"; setTimeout(() => { delete e.target.dataset.sure; e.target.textContent = "Zerar"; }, 3000); };

  $("#sair").onclick = () => sair();
  $("#som").textContent = G.som ? "Som" : "Mudo"; $("#som").setAttribute("aria-pressed", G.som);
  load(G.safe.room); phase("ligar"); $("#jogo").focus({ preventScroll: true });
  requestAnimationFrame(frame);
  return { G, solidTile };
}
