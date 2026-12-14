// Sons de comemoração (14/12/2026, pedido do Ronan, "tipo Duolingo"): som curto gerado pelo navegador (Web Audio, sem arquivo e sem custo)
// ao marcar o ponto, subir de nível / ganhar conquista e passar numa aula. Pode desligar em Mais › Som.
// iPhone: o som só sai depois de um toque na tela (destravamos no primeiro toque) e não toca no modo silencioso.
// Por isso ele é só um extra: a confirmação continua sendo o check na tela.
export const SOUND_OFF_KEY = "rhCittaSomDesligado";

// Sons próprios, alegres e curtos, no espírito de app de jogo (pedido "tipo Duolingo"; nada copiado).
// Cada nota: f = Hz, t = quando começa (s), d = duração (s), v = volume, w = forma da onda.
// Notas iguais em t tocam juntas (acorde).
const C5 = 523.25, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5, E6 = 1318.51, G6 = 1567.98, C7 = 2093;
export function plimNotes(kind = "ponto") {
  // Subiu de nível: fanfarra (três toques rápidos + acorde maior longo + brilho no agudo).
  if (kind === "nivel") return [
    { f: G5, t: 0, d: 0.09, w: "square", v: 0.07 }, { f: G5, t: 0.1, d: 0.09, w: "square", v: 0.07 }, { f: G5, t: 0.2, d: 0.09, w: "square", v: 0.07 },
    { f: C6, t: 0.32, d: 0.7, w: "triangle" }, { f: E6, t: 0.32, d: 0.7, w: "triangle" }, { f: G6, t: 0.32, d: 0.7, w: "triangle" },
    { f: C5, t: 0.32, d: 0.7, w: "sine", v: 0.12 },
    { f: C7, t: 0.5, d: 0.35, w: "sine", v: 0.06 }, { f: C7 * 1.26, t: 0.6, d: 0.35, w: "sine", v: 0.05 },
  ];
  // Aula aprovada / conquista: arpejo subindo que termina num acorde feliz.
  if (kind === "conquista") return [
    { f: C6, t: 0, d: 0.1, w: "triangle" }, { f: E6, t: 0.08, d: 0.1, w: "triangle" }, { f: G6, t: 0.16, d: 0.1, w: "triangle" },
    { f: C6, t: 0.26, d: 0.5, w: "triangle" }, { f: E6, t: 0.26, d: 0.5, w: "triangle" }, { f: G6, t: 0.26, d: 0.5, w: "triangle" }, { f: C7, t: 0.26, d: 0.45, w: "sine", v: 0.07 },
  ];
  // Ponto certo: "di-ding!" curto e animado (quinta para cima).
  return [{ f: A5, t: 0, d: 0.12, w: "triangle" }, { f: E6, t: 0.09, d: 0.32, w: "triangle" }, { f: E6 * 2, t: 0.09, d: 0.22, w: "sine", v: 0.04 }];
}

// Ler localStorage pode lançar erro (navegador bloqueando): por isso a leitura fica dentro do try.
export function soundOn(storage) {
  try { return (storage || globalThis.localStorage)?.getItem(SOUND_OFF_KEY) !== "1"; } catch (e) { return true; }
}
export function setSoundOn(on, storage) {
  try { const s = storage || globalThis.localStorage; if (on) s.removeItem(SOUND_OFF_KEY); else s.setItem(SOUND_OFF_KEY, "1"); } catch (e) {}
}

let ctx = null;
function audioCtx() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); } catch (e) { ctx = null; }
  return ctx;
}
// Chamar dentro de um toque: o iPhone só libera áudio assim.
export function unlockSound() {
  const c = audioCtx();
  if (c && c.state === "suspended") c.resume().catch(() => {});
}
if (typeof document !== "undefined") {
  const once = () => { unlockSound(); document.removeEventListener("pointerdown", once, true); document.removeEventListener("touchend", once, true); };
  document.addEventListener("pointerdown", once, true);
  document.addEventListener("touchend", once, true);
}

export function playPlim(kind = "ponto") {
  if (!soundOn()) return false;
  const c = audioCtx();
  if (!c) return false;
  try {
    if (c.state === "suspended") c.resume().catch(() => {});
    const start = c.currentTime + 0.02;
    for (const n of plimNotes(kind)) {
      const osc = c.createOscillator(), gain = c.createGain(), at = start + n.t, dur = n.d || 0.22;
      osc.type = n.w || "triangle"; osc.frequency.value = n.f;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(n.v || 0.16, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(gain).connect(c.destination);
      osc.start(at); osc.stop(at + dur + 0.02);
    }
    return true;
  } catch (e) { return false; }
}
