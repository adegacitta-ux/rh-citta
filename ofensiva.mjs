// Ofensiva da Academia (Ronan, 23/12/2026): semanas seguidas com uma aula aprovada ou um treino vencido.
// Regras puras, testadas em ofensiva.test.mjs. Não vale XP nem dinheiro; a contagem sai do que o servidor já gravou.
// A semana é a do chefão (segunda, 6h, até a noite de domingo). Semana com a casa fechada não conta nem quebra.
import { BOOST, bossWeek, previousWeek } from "./chefao-regras.mjs?v=20261223-ofensiva1";

export const STREAK = Object.freeze({ helmet: 4, closedDays: 3 }); // semanas para o elmo; dias sem expediente que pausam a semana
const HOUR = 3600 * 1000, DAY = 24 * HOUR;
const START = Date.parse("2026-12-01T00:00:00-03:00"); // a Academia abriu em dezembro de 2026
const nextWeek = (week) => new Date(Date.parse(week + "T12:00:00Z") + 7 * DAY).toISOString().slice(0, 10);

/** Semanas (segunda-feira) em que a pessoa passou em aula ou venceu treino. phases = academy_phases da pessoa. */
export function activeWeeks(progress, phases, now = Date.now()) {
  const weeks = new Set(), valid = (at) => Number.isFinite(at) && at >= START && at <= now + DAY;
  for (const l of Object.values(progress?.lessons || {})) if (valid(l?.passedAt)) weeks.add(bossWeek(l.passedAt));
  for (const at of Object.values(phases?.trained || {})) if (valid(at)) weeks.add(bossWeek(at));
  // Treinos de antes do campo "trained": cada período vai do primeiro ao último treino vencido, com menos de 48 h entre eles.
  for (const { from, until } of Array.isArray(phases?.boosts) ? phases.boosts : []) {
    const last = until - BOOST.hours * HOUR;
    if (valid(from) && valid(last)) for (let w = bossWeek(from); w <= bossWeek(last); w = nextWeek(w)) weeks.add(w);
  }
  return weeks;
}
/** closedDates = { "AAAA-MM-DD": motivo }, os dias marcados como sem expediente em Reservas. */
export function pausedWeek(week, closedDates) {
  const end = nextWeek(week);
  return Object.keys(closedDates || {}).filter((d) => d >= week && d < end).length >= STREAK.closedDays;
}
/** count: semanas seguidas até agora. best: maior sequência. done: a semana atual já está garantida. paused: casa fechada nesta semana. */
export function streakOf({ progress, phases, closedDates, now = Date.now() } = {}) {
  const weeks = activeWeeks(progress, phases, now), current = bossWeek(now);
  let count = 0, best = 0;
  for (let w = [...weeks].sort()[0] || current; w <= current; w = nextWeek(w)) {
    if (weeks.has(w)) best = Math.max(best, ++count);
    else if (w !== current && !pausedWeek(w, closedDates)) count = 0;
  }
  return { count, best, done: weeks.has(current), paused: pausedWeek(current, closedDates), helmet: best >= STREAK.helmet };
}
export const weeksLabel = (n) => (n === 1 ? "1 semana" : `${n} semanas seguidas`);
/** Texto do cartão. canTrain: já passou em alguma aula (o treino só abre depois disso). */
export function streakText(s, { canTrain = true } = {}) {
  const how = canTrain ? "Passe em uma aula ou vença um treino" : "Passe em uma aula";
  if (s.done) return "Esta semana já está garantida. Segunda-feira começa a próxima.";
  if (s.paused) return s.count ? "A casa fecha boa parte desta semana, então a sua ofensiva fica guardada." : `A casa fecha boa parte desta semana. ${how} se quiser já começar.`;
  if (s.count) return `${how} até domingo para manter o fogo aceso.`;
  return `${s.best ? "Semana nova, fogo novo. " : ""}${how} nesta semana para acender o fogo.`;
}

// --- Falas da capivara ---
const pick = (list, rng) => list[Math.floor(rng() * list.length)];
/** foe: chefão da semana ainda de pé ({ article, name }), se houver. */
export function halfwayLine(foe = null, rng = Math.random) {
  return pick([foe ? `Metade já foi! ${foe.article} ${foe.name} está tremendo.` : "Metade já foi! Você está indo bem.", "Metade já foi! Eu estou anotando tudo.", "Já passou da metade. Bora até o fim?"], rng);
}
export function quizLine(left, rng = Math.random) {
  const n = left === 1 ? "Só falta 1 pergunta" : `Só faltam ${left} perguntas`;
  return pick([`${n}. Leia com calma.`, `${n}. Estou na torcida!`], rng);
}
export function passLine(allRight, rng = Math.random) {
  return pick(allRight ? ["Acertou todas! Fiquei de queixo caído.", "Tudo certo! Essa aula é sua."] : ["Mandou bem! Mais uma aula na conta.", "Passou! Eu sabia que ia dar."], rng);
}
export function failLine(rng = Math.random) {
  return pick(["Calma, faltou pouco. A gente revisa junto.", "Errar também ensina. Dê uma olhada nas dicas e volte."], rng);
}
