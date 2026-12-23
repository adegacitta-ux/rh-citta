// Chefão da semana (jogo da Academia) — regras puras. O MESMO arquivo roda no app (chefao-regras.mjs) e na
// função do servidor (functions/chefao-regras.mjs); o teste confere que as duas cópias são iguais.
// Quem decide acerto, golpe e vida do chefão é o servidor (functions/chefao-servidor.mjs).
// O XP acumulado é a força da capivara: só é lido, jogar nunca gasta XP.
// Batalha não dá nem tira XP, dinheiro ou presença. Só o treino vencido liga o XP turbinado (functions/xp-turbinado.mjs).
export const BOSS_RULES = Object.freeze({
  questions: 5,       // perguntas por batalha
  energy: 3,          // golpes que a capivara aguenta
  hit: 10,            // dano de um acerto
  critEvery: 3,       // a cada 3 acertos seguidos, golpe crítico
  crit: 20,
  hpPerPerson: 60,    // vida do chefão por pessoa que pode lutar (dano de uma batalha perfeita)
  minHp: 120,
  stronger: 0.25,     // fugiu? volta com +25% de vida por semana seguida
  maxLevel: 5,
  forceStep: 100,     // força pedida: fase 1 livre, fase 2 = 100, fase 3 = 200…
  maxForce: 500,
  trainQuestions: 3,  // treino: 2 acertos em 3 vencem
  trainHits: 2,
  phaseHp: 40,        // capanga da fase: 4 acertos em 5, ou 3 seguidos
});
const HOUR = 3600 * 1000, DAY = 24 * HOUR;

// Ordem de aparição. Chefão novo entra aqui e no desenho (chefao-arte.mjs; o teste confere os dois).
export const BOSSES = [
  { id: "barata", name: "Barata Gigante", article: "A", intro: "invadiu a cozinha do Città!", attacks: ["Patada Suja", "Garfada Roubada", "Chuva de Migalhas"] },
  { id: "rato", name: "Rato do Estoque", article: "O", intro: "roeu as caixas do estoque!", attacks: ["Dentada na Caixa", "Rabada", "Molho de Chaves"] },
  { id: "rolha", name: "Rolha Maldita", article: "A", intro: "estragou o vinho da noite!", attacks: ["Sopro de Mofo", "Respingo Tinto", "Giro do Saca-Rolhas"] },
];
export const bossById = (id) => BOSSES.find((b) => b.id === id) || BOSSES[0];

/** Força da capivara = XP total. */
export function forceOf(xp = 0) { return Math.max(0, Number(xp) || 0); }
// Cada nível da capivara (mesmos degraus de xp.mjs; o teste confere) soma 2 em cada golpe.
export const FORCE_LEVELS = [0, 200, 750, 2500, 8000];
export function powerBonus(force = 0) { return 2 * Math.max(0, FORCE_LEVELS.filter((min) => (Number(force) || 0) >= min).length - 1); }
/** Força pedida na fase. A primeira de cada curso é livre, para quem acabou de chegar. */
export function forceNeeded(number) { return Math.min(BOSS_RULES.maxForce, BOSS_RULES.forceStep * Math.max(0, number - 1)); }

// Mapa de fases: cada aula aprovada abre uma fase, guardada por um capanga (a cor muda de fase em fase).
const HENCHMEN = ["Capanga Verde", "Capanga Roxo", "Capanga Azul", "Capanga Vermelho", "Capanga Cinza"];
export function newPhaseFoe(lessonId, number) {
  const n = (Math.max(1, number) - 1) % HENCHMEN.length;
  return { phase: String(lessonId), tint: n + 1, name: HENCHMEN[n], level: 1, hp: BOSS_RULES.phaseHp, maxHp: BOSS_RULES.phaseHp, defeatedAt: null };
}
/** Monstrinho do treino: a vida acompanha a força, então são sempre 2 acertos. */
export function newTrainingFoe(power = 0, rng = Math.random) {
  const hp = BOSS_RULES.trainHits * (BOSS_RULES.hit + power);
  return { training: true, tint: 1 + Math.floor(rng() * HENCHMEN.length), name: "Baratinha", level: 1, hp, maxHp: hp, defeatedAt: null };
}

// XP turbinado: treino vencido faz tarefas e aulas valerem 20% a mais por 48 horas (Ronan, 23/12/2026).
// Treinar de novo reinicia o prazo e nunca soma outro bônus. Descontos, ajustes, reconhecimento, horas e pontualidade ficam de fora.
export const BOOST = Object.freeze({ percent: 20, hours: 48, types: ["task_completed", "academy_lesson"], keep: 10 });
/** boosts = períodos { from, until } da pessoa. O período aberto é esticado; senão, começa outro. */
export function addBoost(boosts = [], now = Date.now()) {
  const list = Array.isArray(boosts) ? boosts : [], last = list[list.length - 1], until = now + BOOST.hours * HOUR;
  return (last && now < last.until ? [...list.slice(0, -1), { from: last.from, until }] : [...list, { from: now, until }]).slice(-BOOST.keep);
}
export const boostedAt = (boosts, at) => (Array.isArray(boosts) ? boosts : []).some((b) => at >= b.from && at < b.until);
/** Horas que faltam do período aberto (0 = sem bônus). */
export function boostHoursLeft(boosts, now = Date.now()) {
  const last = Array.isArray(boosts) ? boosts[boosts.length - 1] : null;
  return last && boostedAt([last], now) ? Math.ceil((last.until - now) / HOUR) : 0;
}
export function boostPoints(event) {
  const p = Number(event?.points) || 0;
  return event?.status === "active" && BOOST.types.includes(event.eventType) && p > 0 ? Math.max(1, Math.round((p * BOOST.percent) / 100)) : 0;
}
// Dupla: um chama o outro, cada um faz a sua batalha no prazo e os dois golpes batem de novo, juntos.
// Passou do prazo, só se perde o golpe em dupla. Uma dupla completa por semana.
export const DUO = Object.freeze({ inviteHours: 24, hours: 48, help: 100 }); // help: XP que pode faltar para somar forças numa fase
/** Hora em que o chefão da semana vai embora (segunda, 6h em Brasília). */
export const weekEnd = (week) => Date.parse(week + "T09:00:00Z") + 7 * DAY;
/** Prazo da dupla: 48 h, mas nunca depois que o chefão for embora. */
export const duoUntil = (week, now, hours = DUO.hours) => Math.min(now + hours * HOUR, weekEnd(week));
/** Situação de quem lê: livre, enviado, recebido, recusado, ativa, feita ou vencida (acabou o prazo sem os dois). */
export function duoState(duo, now = Date.now()) {
  if (!duo?.id || duo.week !== bossWeek(now)) return "livre";
  if (duo.status === "feita" || duo.status === "recusado") return duo.status;
  if (duo.status === "ativa") return now < duo.until ? "ativa" : "vencida";
  return now < duo.until ? (duo.role === "de" ? "enviado" : "recebido") : "livre";
}
export const duoBusy = (duo, now) => ["enviado", "recebido", "ativa", "feita"].includes(duoState(duo, now));
export const hoursLeft = (until, now = Date.now()) => Math.max(0, Math.ceil((until - now) / HOUR));
/** A dupla soma forças numa fase quando falta pouco e o prazo ainda vale. */
export function duoHelps(duo, need, force, now = Date.now()) {
  return ["ativa", "feita"].includes(duoState(duo, now)) && now < duo.until && need > force && need - force <= DUO.help;
}
/** Nome curto para os colegas: "Ana S." */
export function shortName(name) {
  const p = String(name || "").trim().split(/\s+/).filter(Boolean);
  return p.length ? p[0].slice(0, 20) + (p.length > 1 ? " " + p[p.length - 1][0].toUpperCase() + "." : "") : "Colega";
}
/** Nome e golpes de quem está na tela: o chefão da semana ou o capanga da fase. */
export function foeInfo(foe) {
  return foe?.phase || foe?.training ? { id: "capanga", name: foe.name, article: foe.training ? "A" : "O", attacks: ["Rasteira", "Antenada", "Chuva de Migalhas"] } : bossById(foe?.bossId);
}

/** Dia da noite de trabalho em Brasília: antes das 6h ainda é a noite anterior (igual à Academia). */
export function battleDay(now = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now - 6 * HOUR));
}
const addDays = (key, n) => new Date(Date.parse(key + "T12:00:00Z") + n * DAY).toISOString().slice(0, 10);
/** Semana do chefão = a segunda-feira em que ele chegou. Vai embora na noite de domingo (segunda, 6h). */
export function bossWeek(now = Date.now()) {
  const day = battleDay(now), dow = new Date(day + "T12:00:00Z").getUTCDay();
  return addDays(day, -((dow + 6) % 7));
}
export const previousWeek = (week) => addDays(week, -7);
/** Dias que faltam, contando hoje: 7 na segunda, 1 no domingo. */
export function daysLeft(now = Date.now()) {
  return Math.round((Date.parse(bossWeek(now) + "T12:00:00Z") + 7 * DAY - Date.parse(battleDay(now) + "T12:00:00Z")) / DAY);
}

/** Chefão novo da semana. Se o da semana passada fugiu, é ele de novo, mais forte; senão, o próximo da lista. */
export function newBoss({ week, previous = null, fighters = 0 }) {
  const R = BOSS_RULES;
  const escaped = !!previous && !previous.defeatedAt;
  const i = previous ? Math.max(0, BOSSES.findIndex((b) => b.id === previous.bossId)) : -1;
  const boss = escaped ? BOSSES[i] : BOSSES[(i + 1) % BOSSES.length];
  const level = escaped ? Math.min(R.maxLevel, (Number(previous.level) || 1) + 1) : 1;
  const base = Math.max(R.minHp, R.hpPerPerson * Math.max(0, Math.floor(fighters)));
  const maxHp = Math.round((base * (1 + R.stronger * (level - 1))) / 10) * 10;
  return { week, bossId: boss.id, level, maxHp, hp: maxHp, fighters: 0, defeatedAt: null };
}

/** Uma resposta: devolve a batalha depois do golpe. power = o que a força soma em cada golpe. shield = o Escudo de Tampa ainda segura um golpe. */
export function applyAnswer(battle, right) {
  const R = BOSS_RULES;
  const b = { ...battle, index: battle.index + 1 };
  const out = { right: !!right, damage: 0, crit: false, blocked: false };
  if (right) {
    b.streak = battle.streak + 1;
    out.crit = b.streak % R.critEvery === 0;
    out.damage = (out.crit ? R.crit : R.hit) + (battle.power || 0);
    b.damage = battle.damage + out.damage;
  } else {
    b.streak = 0;
    if (battle.shield) { b.shield = false; out.blocked = true; } else b.energy = battle.energy - 1;
  }
  b.over = b.energy <= 0 || b.index >= battle.total;
  return { battle: b, turn: out };
}
