// Gamificação — fase 1 (meta coletiva, status do bônus e dica do dia).
// Camada só de engajamento: nada aqui calcula, altera ou decide valores de pagamento,
// bônus, elegibilidade, horas ou presença. Funções puras, testadas em gamification.test.mjs.

// Funções do colaborador (employees.roles). "todos" marca dicas gerais, para qualquer função.
export const GAMIFICATION_ROLES = [
  { id: "garcom", label: "Garçom / Salão", emoji: "🍽️" },
  { id: "bar", label: "Bar", emoji: "🍺" },
  { id: "cozinha", label: "Cozinha", emoji: "👨‍🍳" },
  { id: "fritadeira", label: "Fritadeira", emoji: "🍟" },
];
export const ALL_ROLES = "todos";
const ROLE_IDS = new Set(GAMIFICATION_ROLES.map((r) => r.id));

export const TIP_CATEGORIES = [
  { id: "atendimento", label: "Atendimento" },
  { id: "vendas", label: "Vendas" },
  { id: "agilidade", label: "Agilidade" },
  { id: "organizacao", label: "Organização" },
  { id: "qualidade", label: "Qualidade" },
  { id: "equipe", label: "Trabalho em equipe" },
  { id: "desperdicio", label: "Desperdício" },
];
const CATEGORY_IDS = new Set(TIP_CATEGORIES.map((c) => c.id));

export function roleLabel(id) {
  if (id === ALL_ROLES) return "Todas as funções";
  return GAMIFICATION_ROLES.find((r) => r.id === id)?.label || id;
}
export function categoryLabel(id) {
  return TIP_CATEGORIES.find((c) => c.id === id)?.label || "";
}

// Lista de funções válidas, sem repetição, na ordem de GAMIFICATION_ROLES.
export function normalizeRoles(roles) {
  const list = Array.isArray(roles) ? roles : [];
  return GAMIFICATION_ROLES.map((r) => r.id).filter((id) => list.includes(id));
}

// Converte as "Áreas de interesse" do formulário de cadastro em funções do colaborador.
export function rolesFromCandidate(candidateRoles) {
  const text = (Array.isArray(candidateRoles) ? candidateRoles : [candidateRoles])
    .map((r) => String(r || "").toLocaleLowerCase("pt-BR"));
  const out = new Set();
  for (const t of text) {
    if (/sal[aã]o|gar[cç]om/.test(t)) out.add("garcom");
    if (/\bbar\b|bartender/.test(t)) out.add("bar");
    if (/cozinha/.test(t)) out.add("cozinha");
    if (/frit/.test(t)) out.add("fritadeira");
  }
  return normalizeRoles([...out]);
}

// Valida e limpa uma dica antes de salvar (o mesmo limite vale nas regras do Firestore).
export function cleanTip(input = {}) {
  const title = String(input.title || "").trim().slice(0, 80);
  const description = String(input.description || "").trim().slice(0, 280);
  const emoji = String(input.emoji || "").trim().slice(0, 8);
  const category = CATEGORY_IDS.has(input.category) ? input.category : "atendimento";
  let targetRoles = Array.isArray(input.targetRoles) ? input.targetRoles : [];
  targetRoles = targetRoles.includes(ALL_ROLES) ? [ALL_ROLES] : normalizeRoles(targetRoles);
  const errors = [];
  if (title.length < 3) errors.push("Escreva um título com pelo menos 3 letras.");
  if (!targetRoles.length) errors.push("Escolha pelo menos uma função.");
  return { tip: { title, description, emoji, category, targetRoles, active: input.active !== false }, errors };
}

// Dicas ativas que servem para as funções da pessoa. Sem função cadastrada: só as gerais.
export function tipsForRoles(tips, roles) {
  const mine = new Set(normalizeRoles(roles));
  return (Array.isArray(tips) ? tips : [])
    .filter((t) => t && t.active === true)
    .filter((t) => {
      const target = Array.isArray(t.targetRoles) ? t.targetRoles : [];
      return target.includes(ALL_ROLES) || target.some((r) => mine.has(r));
    })
    .sort((a, b) => String(a.id || "").localeCompare(String(b.id || "")));
}

function hashString(s) {
  let h = 0;
  for (const ch of String(s || "")) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}
function dayNumber(dateKey) {
  const [y, m, d] = String(dateKey || "").split("-").map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

// Dica do dia: determinística (sem IA). Muda a cada dia, cada pessoa começa num ponto
// diferente da lista, e "Outra dica" (offset) anda para a próxima sem repetir até dar a volta.
export function pickTip(tips, { dateKey, seed = "", offset = 0 } = {}) {
  const list = Array.isArray(tips) ? tips : [];
  if (!list.length) return null;
  const n = list.length;
  const index = (((dayNumber(dateKey) + hashString(seed) + offset) % n) + n) % n;
  return list[index];
}

// Mensagem motivacional da meta coletiva (faixas do briefing).
export function goalMessage(percent) {
  const p = Number(percent) || 0;
  if (p >= 100) return { tone: "done", status: "Meta alcançada", text: "CONQUISTA DESBLOQUEADA! Parabéns, equipe Città!" };
  if (p >= 80) return { tone: "close", status: "Quase lá", text: "Estamos quase lá! Falta pouco para desbloquear nossa conquista." };
  if (p >= 50) return { tone: "mid", status: "Em andamento", text: "Estamos avançando! Continue fazendo a diferença." };
  return { tone: "start", status: "Em andamento", text: "Nossa jornada começou! Cada atitude conta." };
}

// Etapas do bônus mostradas ao colaborador. Refletem o processo real do sistema:
// - mês atual abaixo de 100%                   → "andamento"
// - mês atual com 100% (mês ainda aberto)       → "alcancada" (aguardando o fechamento do mês)
// - mês já fechado, meta batida, não pago ainda → "conferencia" (RH confere antes de pagar)
// - bônus marcado como pago na tela Pagar       → "aprovado"
export const BONUS_STEPS = [
  { id: "andamento", label: "Meta em andamento" },
  { id: "alcancada", label: "Meta alcançada" },
  { id: "conferencia", label: "Em conferência" },
  { id: "aprovado", label: "Aprovado" },
];

export function bonusStage({ monthClosed = false, percent = 0, paid = false } = {}) {
  const reached = (Number(percent) || 0) >= 100;
  if (paid) return { id: "aprovado", label: "Aprovado", note: "Bônus aprovado e pago pelo RH." };
  if (!reached) {
    return monthClosed
      ? { id: "nao-atingida", label: "Meta não atingida", note: "Neste mês a meta não foi alcançada." }
      : { id: "andamento", label: "Meta em andamento", note: "O resultado da equipe pode ajudar você a conquistar sua bonificação." };
  }
  if (!monthClosed) return { id: "alcancada", label: "Meta alcançada", note: "Aguardando fechamento do mês. Depois o RH confere os cálculos." };
  return { id: "conferencia", label: "Em conferência", note: "O RH está conferindo os cálculos antes de aprovar o pagamento." };
}

export function previousMonthKey(monthKey) {
  const [y, m] = String(monthKey).split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
}

// Dicas iniciais (criadas uma única vez quando o admin abre "Dicas da equipe" sem nenhuma dica).
export const STARTER_TIPS = [
  { emoji: "🙌", title: "Sorria e chame pelo nome", description: "Um cumprimento caloroso na chegada deixa o cliente à vontade desde o primeiro minuto.", category: "atendimento", targetRoles: [ALL_ROLES] },
  { emoji: "🤝", title: "Ajude quem está apertado", description: "Viu um colega com muita coisa? Uma mão rápida faz o serviço inteiro andar melhor.", category: "equipe", targetRoles: [ALL_ROLES] },

  { emoji: "🍰", title: "Ofereça uma sobremesa!", description: "Depois do prato principal, apresente uma opção de sobremesa. Uma sugestão no momento certo melhora a experiência e aumenta o consumo.", category: "vendas", targetRoles: ["garcom"] },
  { emoji: "👀", title: "Observe copos vazios", description: "Copo vazio é a hora de passar na mesa e perguntar se querem mais uma.", category: "vendas", targetRoles: ["garcom"] },
  { emoji: "🍷", title: "Ofereça uma segunda bebida", description: "Quando a primeira taça estiver no fim, sugira outra ou um vinho que combine com o prato.", category: "vendas", targetRoles: ["garcom"] },
  { emoji: "✅", title: "Pergunte se está tudo certo", description: "Passe na mesa poucos minutos depois de servir. Resolver na hora evita reclamação depois.", category: "atendimento", targetRoles: ["garcom"] },
  { emoji: "📖", title: "Sugira algo do cardápio", description: "Tenha um prato e um vinho preferidos para indicar. Cliente indeciso gosta de sugestão.", category: "vendas", targetRoles: ["garcom"] },
  { emoji: "🔮", title: "Antecipe o que o cliente precisa", description: "Guardanapo, talher extra, água: leve antes de pedirem.", category: "atendimento", targetRoles: ["garcom"] },

  { emoji: "🍺", title: "Antecipe a reposição de cerveja", description: "Reponha a geladeira antes do pico. Cerveja gelada na hora certa não deixa ninguém esperando.", category: "agilidade", targetRoles: ["bar"] },
  { emoji: "⏱️", title: "Não deixe pedidos acumularem", description: "Saia um pedido de cada vez, na ordem. Fila curta no bar deixa o salão mais rápido.", category: "agilidade", targetRoles: ["bar"] },
  { emoji: "🧽", title: "Estação organizada", description: "Cada coisa no seu lugar ajuda a preparar mais rápido e sem erro.", category: "organizacao", targetRoles: ["bar"] },
  { emoji: "📈", title: "Prepare-se para o pico", description: "Observe o movimento e deixe gelo, copos e insumos prontos antes de lotar.", category: "agilidade", targetRoles: ["bar"] },

  { emoji: "🔍", title: "Confira o pedido antes de liberar", description: "Uma olhada rápida evita prato trocado e volta para a cozinha.", category: "qualidade", targetRoles: ["cozinha"] },
  { emoji: "🍽️", title: "Mantenha o padrão de apresentação", description: "Prato bonito chega na mesa já vendendo o próximo pedido.", category: "qualidade", targetRoles: ["cozinha"] },
  { emoji: "🧹", title: "Bancada organizada", description: "Limpe e organize entre um pedido e outro. Fica mais rápido e mais seguro.", category: "organizacao", targetRoles: ["cozinha"] },
  { emoji: "♻️", title: "Evite desperdício", description: "Porcione certo e aproveite bem os insumos. Cada detalhe conta no resultado da equipe.", category: "desperdicio", targetRoles: ["cozinha"] },
  { emoji: "⚡", title: "Agilidade com qualidade", description: "Busque reduzir o tempo de preparo sem abrir mão do capricho.", category: "agilidade", targetRoles: ["cozinha"] },

  { emoji: "📦", title: "Antecipe a reposição", description: "Deixe as porções separadas antes do movimento apertar.", category: "agilidade", targetRoles: ["fritadeira"] },
  { emoji: "🌡️", title: "Controle o ponto da fritura", description: "Tempo e temperatura certos: crocante por fora, no ponto por dentro.", category: "qualidade", targetRoles: ["fritadeira"] },
  { emoji: "🧽", title: "Estação organizada", description: "Área limpa e em ordem é mais rápida e mais segura perto do óleo quente.", category: "organizacao", targetRoles: ["fritadeira"] },
  { emoji: "♻️", title: "Evite desperdício", description: "Frite na quantidade do pedido. Sobra fria não volta para a mesa.", category: "desperdicio", targetRoles: ["fritadeira"] },
  { emoji: "📣", title: "Avise quando algo estiver acabando", description: "Avisar cedo dá tempo de repor e ninguém precisa dizer \"acabou\" ao cliente.", category: "equipe", targetRoles: ["fritadeira"] },
];

// Comemoração da meta batida: uma vez por pessoa e por mês (guardado no próprio aparelho).
export function celebrationKey(employeeId, monthKey) {
  return "rhCittaGoalCelebrated:" + String(employeeId || "") + ":" + String(monthKey || "");
}
export function shouldCelebrate(percent, alreadyCelebrated) {
  return (Number(percent) || 0) >= 100 && !alreadyCelebrated;
}
// Contador animado do percentual: valor mostrado em cada instante (0 → real), com desaceleração.
export function counterValueAt(target, progress) {
  const t = Math.min(1, Math.max(0, Number(progress) || 0));
  const eased = 1 - Math.pow(1 - t, 3);
  const value = (Number(target) || 0) * eased;
  return t >= 1 ? Number(target) || 0 : Math.round(value * 10) / 10;
}

// --- Nossa Conquista, fase visual: marcos da jornada coletiva ---
export const MILESTONES = [
  { at: 25, label: "Primeiro passo", icon: "👣" },
  { at: 50, label: "Equipe forte", icon: "💪" },
  { at: 75, label: "Reta final", icon: "🔥" },
  { at: 100, label: "Presente", icon: "🎁" },
];
export function milestoneState(percent) {
  const p = Number(percent) || 0;
  const reached = MILESTONES.filter((m) => p >= m.at).map((m) => m.at);
  const next = MILESTONES.find((m) => p < m.at) || null;
  return { reached, next };
}
// Marcos alcançados que a pessoa ainda não viu acender neste mês (para a surpresa aparecer uma vez só).
export function newMilestones(percent, seen) {
  const seenSet = new Set((Array.isArray(seen) ? seen : []).map(Number));
  return milestoneState(percent).reached.filter((at) => !seenSet.has(at));
}
export function milestonesKey(employeeId, monthKey) {
  return "rhCittaMilestones:" + String(employeeId || "") + ":" + String(monthKey || "");
}
// Título da missão coletiva por faixa.
export function missionHeadline(percent) {
  const p = Number(percent) || 0;
  if (p >= 100) return "Conquista desbloqueada! 🏆";
  if (p >= 75) return "Estamos quase lá! 🔥";
  if (p >= 50) return "Equipe forte! 💪";
  if (p >= 25) return "Primeiro passo dado! 👣";
  return "A jornada começou! 🚀";
}
// Termômetro: moedas acumulando no baú (0 a 8) e o presente crescendo com o progresso.
export function coinsFor(percent) {
  return Math.max(0, Math.min(8, Math.floor((Number(percent) || 0) / 12.5)));
}
export function giftScale(percent) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  return Math.round((0.82 + 0.2 * (p / 100)) * 1000) / 1000;
}
// Frase abaixo dos marcos: quanto falta (em pontos percentuais reais) para o próximo marco.
export function nextMilestoneMessage(percent) {
  const p = Number(percent) || 0;
  const { next } = milestoneState(p);
  if (!next) return "CONQUISTA DESBLOQUEADA! Parabéns, equipe Città!";
  const left = (Math.round((next.at - p) * 10) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  if (next.at === 100) return `O presente está esperando! Falta ${left}% para desbloquear nossa conquista.`;
  return `Faltam ${left}% para o marco de ${next.at}%: ${next.label}.`;
}

// --- Nossa Conquista, fase 2: reconhecimento ---
// Recado dos chefes (team_message/current). Texto curto, sem dados pessoais nem valores.
export const TEAM_MESSAGE_SUGGESTIONS = [
  "Hoje é dia de fazer acontecer!",
  "Um bom atendimento pode transformar a noite.",
  "O cliente percebe quando trabalhamos juntos.",
  "Obrigado por fazer parte dessa equipe.",
];
/** Marca de cada recado salvo, para o ✕ do Ponto esconder só aquele. */
export function teamMessageId(m = {}) {
  return String(m.updatedAt?.toMillis?.() || m.text || "");
}
export function cleanTeamMessage(input = {}) {
  const text = String(input.text || "").replace(/\s+/g, " ").trim().slice(0, 160);
  const signature = String(input.signature || "").replace(/\s+/g, " ").trim().slice(0, 40);
  return { message: { text, signature }, errors: text.length < 3 ? ["Escreva um recado com pelo menos 3 letras."] : [] };
}

// Contribuição de cada noite para a meta, em pontos percentuais (nunca em R$).
// fees = [{date, fee}] (taxa cheia de cada noite), target = meta do mês em R$, rate = 0,10.
export function dailyGoalContributions(fees, target, rate = 0.1) {
  const t = Number(target) || 0;
  if (!(t > 0)) return {};
  const out = {};
  for (const { date, fee } of Array.isArray(fees) ? fees : []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) continue;
    out[date] = (out[date] || 0) + (Number(fee) || 0) / rate / t * 100;
  }
  for (const k of Object.keys(out)) out[k] = Math.round(out[k] * 10) / 10;
  return out;
}

// Calendário da conquista: semanas (domingo a sábado) do mês, com as noites que somaram,
// as 3 de maior evolução (⭐), hoje e os dias que ainda vêm.
export function buildConquestCalendar(monthKey, days = {}, todayKey = "") {
  const [y, m] = String(monthKey).split("-").map(Number);
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const ranked = Object.entries(days || {}).filter(([k, v]) => k.startsWith(monthKey) && Number(v) > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = new Set(ranked.slice(0, 3).map(([k]) => k));
  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= total; d++) {
    const key = monthKey + "-" + String(d).padStart(2, "0");
    const value = Number(days?.[key]) || 0;
    cells.push({ day: d, key, value, open: value > 0, top: top.has(key), today: key === todayKey, future: !!todayKey && key > todayKey });
  }
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const lastKey = monthKey + "-" + String(total).padStart(2, "0");
  return { weeks, openDays: ranked.length, lastDay: todayKey === lastKey, closed: !!todayKey && todayKey > lastKey };
}

// Álbum de conquistas da equipe, a partir do histórico de goal_public ({month, percent}).
// Critérios fixos e conferíveis:
//  - Meta alcançada: mês com 100% ou mais.
//  - Equipe superou o desafio: mês com 110% ou mais.
//  - Mês de destaque: o mês de maior % entre os que bateram a meta.
//  - Evolução consistente: 3 meses seguidos com 80% ou mais.
export const ALBUM_MEDALS = [
  { id: "meta", icon: "🏆", label: "Meta alcançada", hint: "Bater 100% da meta no mês" },
  { id: "superou", icon: "🚀", label: "Equipe superou o desafio", hint: "Chegar a 110% da meta" },
  { id: "destaque", icon: "🌟", label: "Mês de destaque", hint: "O melhor mês da equipe" },
  { id: "consistente", icon: "📈", label: "Evolução consistente", hint: "3 meses seguidos com 80% ou mais" },
];
function nextMonthKey(k) {
  const [y, m] = k.split("-").map(Number);
  return m === 12 ? (y + 1) + "-01" : y + "-" + String(m + 1).padStart(2, "0");
}
export function buildAlbum(history, { currentMonth = "" } = {}) {
  const rows = (Array.isArray(history) ? history : [])
    .filter((h) => /^\d{4}-\d{2}$/.test(String(h?.month || "")))
    .map((h) => ({ month: h.month, percent: Number(h.percent) || 0 }))
    .sort((a, b) => a.month.localeCompare(b.month));
  const reached = rows.filter((r) => r.percent >= 100);
  const over = rows.filter((r) => r.percent >= 110);
  const best = reached.slice().sort((a, b) => b.percent - a.percent || a.month.localeCompare(b.month))[0];
  const streaks = [];
  for (let i = 0; i + 2 < rows.length; i++) {
    const [a, b, c] = rows.slice(i, i + 3);
    if (nextMonthKey(a.month) === b.month && nextMonthKey(b.month) === c.month && [a, b, c].every((r) => r.percent >= 80)) streaks.push(c.month);
  }
  // O mês em andamento só entra quando já bateu (100%/110%); destaque e sequência só com meses fechados.
  const closed = (list) => list.filter((r) => r.month !== currentMonth || r.percent >= 100);
  const monthsOf = {
    meta: closed(reached).map((r) => r.month),
    superou: closed(over).map((r) => r.month),
    destaque: best && (best.month !== currentMonth) ? [best.month] : [],
    consistente: streaks.filter((m) => m !== currentMonth),
  };
  return ALBUM_MEDALS.map((m) => ({ ...m, months: monthsOf[m.id], unlocked: monthsOf[m.id].length > 0 }));
}
export function albumKey(employeeId) { return "rhCittaAlbum:" + String(employeeId || ""); }
export function newMedals(album, seen) {
  const s = new Set(Array.isArray(seen) ? seen : []);
  return album.flatMap((m) => m.months.map((mo) => m.id + ":" + mo)).filter((k) => !s.has(k));
}

// --- Nossa Conquista, fase 3: Minha participação (só a própria pessoa vê; sem ranking, sem R$) ---
// entries: [{date (noite de trabalho AAAA-MM-DD), entryMinutes (hora local da entrada, em minutos), minutes (duração se fechada, senão null)}]
// shifts:  [{date, start "HH:MM", status, responseStatus}]
export const PERSONAL_BADGES = [
  { id: "presenca", icon: "🗓️", label: "Presença consistente", hint: "Ir a todas as escalas do mês (mín. 4)" },
  { id: "pontual", icon: "⏰", label: "Pontualidade", hint: "Chegar até 10 min do horário em todas as escalas (mín. 3)" },
  { id: "disponivel", icon: "🤝", label: "Disponível para ajudar", hint: "Confirmar 4 escalas ou mais no mês" },
];
const hhmm = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || "")); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export function buildParticipation({ entries = [], shifts = [], month = "", today = "" } = {}) {
  const mine = entries.filter((e) => String(e?.date || "").startsWith(month));
  const workedDays = new Set(mine.map((e) => e.date));
  const minutes = mine.reduce((sum, e) => sum + (Number(e.minutes) > 0 ? Number(e.minutes) : 0), 0);
  const monthShifts = shifts.filter((s) => String(s?.date || "").startsWith(month) && s.status !== "cancelled");
  const pastShifts = monthShifts.filter((s) => !today || s.date <= today);
  const attended = pastShifts.filter((s) => workedDays.has(s.date));
  const firstEntry = new Map();
  for (const e of mine) { if (e.entryMinutes == null) continue; const cur = firstEntry.get(e.date); if (cur == null || e.entryMinutes < cur) firstEntry.set(e.date, e.entryMinutes); }
  const timed = attended.filter((s) => hhmm(s.start) != null && firstEntry.has(s.date));
  const onTime = timed.filter((s) => {
    let diff = firstEntry.get(s.date) - hhmm(s.start);
    if (diff < -720) diff += 1440; // entrada depois da meia-noite numa escala da noite anterior
    return diff <= 10;
  });
  const confirmed = monthShifts.filter((s) => s.responseStatus === "confirmed").length;
  const earned = {
    presenca: pastShifts.length >= 4 && attended.length === pastShifts.length,
    pontual: timed.length >= 3 && onTime.length === timed.length,
    disponivel: confirmed >= 4,
  };
  return {
    shiftsWorked: workedDays.size,
    minutes,
    scheduled: pastShifts.length,
    attended: attended.length,
    confirmed,
    badges: PERSONAL_BADGES.map((b) => ({ ...b, earned: earned[b.id] })),
  };
}
