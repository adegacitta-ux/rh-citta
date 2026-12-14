// Histórico de pagamentos (12/12/2026): quanto foi pago a cada pessoa e quando.
// Lê o que já existe: daily_payments (dias pagos na tela Pagar) e goal_bonus_payments
// (bônus da meta). Um "Marcar pago" grava todos os dias com o mesmo paidAt, então
// os dias da mesma pessoa com o mesmo paidAt (exato) viram um único pagamento.

const round = (v) => Math.round((Number(v) || 0) * 100) / 100;

export function paidAtMillis(value) {
  if (!value) return null;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (typeof value.seconds === "number") return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  const n = typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(n) ? n : null;
}

// Data (AAAA-MM-DD) e hora (HH:MM) no fuso de São Paulo.
export function saoPauloParts(ms) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms));
  const v = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return { date: `${v.year}-${v.month}-${v.day}`, time: `${v.hour}:${v.minute}` };
}

export function buildPayHistory({ payments = [], bonuses = [], employeeId = "", names = {} } = {}) {
  const groups = new Map();
  const add = (kind, item, ms) => {
    const key = `${kind}|${item.employeeId}|${ms}`;
    let g = groups.get(key);
    if (!g) {
      const { date, time } = saoPauloParts(ms);
      g = { key, kind, employeeId: item.employeeId, name: names[item.employeeId] || item.employeeName || "Freelancer", paidAtMs: ms, paidDate: date, paidTime: time, amount: 0, minutes: 0, hourAmount: 0, serviceAmount: 0, tipAmount: 0, deductionAmount: 0, days: [], months: [] };
      groups.set(key, g);
    }
    g.paidAtMs = Math.min(g.paidAtMs, ms);
    return g;
  };
  for (const p of payments) {
    if (!p || p.status !== "paid" || !p.employeeId) continue;
    if (employeeId && p.employeeId !== employeeId) continue;
    const ms = paidAtMillis(p.paidAt);
    if (ms === null) continue;
    const g = add("days", p, ms);
    g.amount += Number(p.totalAmount) || 0;
    g.minutes += Number(p.minutes) || 0;
    g.hourAmount += Number(p.hourAmount) || 0;
    g.serviceAmount += Number(p.serviceAmount) || 0;
    g.tipAmount += Number(p.tipAmount) || 0;
    g.deductionAmount += Number(p.deductionAmount) || 0;
    g.days.push({ date: p.date, amount: round(p.totalAmount), minutes: Number(p.minutes) || 0, tipAmount: round(p.tipAmount), deductionAmount: round(p.deductionAmount) });
  }
  for (const b of bonuses) {
    if (!b || b.status !== "paid" || !b.employeeId) continue;
    if (employeeId && b.employeeId !== employeeId) continue;
    const ms = paidAtMillis(b.paidAt);
    if (ms === null) continue;
    const g = add("bonus", b, ms);
    g.amount += Number(b.amount) || 0;
    g.months.push(b.month);
  }
  const items = [...groups.values()].map((g) => ({
    ...g,
    amount: round(g.amount), hourAmount: round(g.hourAmount), serviceAmount: round(g.serviceAmount), tipAmount: round(g.tipAmount), deductionAmount: round(g.deductionAmount),
    days: g.days.sort((a, b) => String(a.date).localeCompare(String(b.date))),
    months: g.months.sort(),
  })).sort((a, b) => b.paidAtMs - a.paidAtMs || a.name.localeCompare(b.name));
  // Agrupa por data do pagamento (mais recente primeiro) para a lista do celular.
  const byDate = [];
  for (const it of items) {
    let d = byDate[byDate.length - 1];
    if (!d || d.date !== it.paidDate) { d = { date: it.paidDate, total: 0, items: [] }; byDate.push(d); }
    d.items.push(it); d.total = round(d.total + it.amount);
  }
  // Extrato consolidado (por pessoa e do período): horas, taxa, gorjeta, desconto e bônus.
  const sums = () => ({ hourAmount: 0, serviceAmount: 0, tipAmount: 0, deductionAmount: 0, bonusAmount: 0 });
  const addTo = (acc, it) => {
    acc.hourAmount = round(acc.hourAmount + it.hourAmount);
    acc.serviceAmount = round(acc.serviceAmount + it.serviceAmount);
    acc.tipAmount = round(acc.tipAmount + it.tipAmount);
    acc.deductionAmount = round(acc.deductionAmount + it.deductionAmount);
    if (it.kind === "bonus") acc.bonusAmount = round(acc.bonusAmount + it.amount);
  };
  const perPerson = new Map();
  const totals = sums();
  for (const it of items) {
    const p = perPerson.get(it.employeeId) || { employeeId: it.employeeId, name: it.name, total: 0, count: 0, ...sums() };
    p.total = round(p.total + it.amount); p.count++;
    addTo(p, it); addTo(totals, it);
    perPerson.set(it.employeeId, p);
  }
  return {
    items, byDate,
    people: [...perPerson.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
    total: round(items.reduce((s, it) => s + it.amount, 0)),
    totals,
    count: items.length,
  };
}

// Filtro "Só gorjetas" / "Só descontos": total do período, total por pessoa e os
// pagamentos que tiveram esse valor (com os dias trabalhados em que ele foi lançado).
export function adjustmentView(history, kind) {
  const field = kind === "deduction" ? "deductionAmount" : "tipAmount";
  const items = (history?.items || []).filter((it) => it.kind === "days" && it[field] > 0).map((it) => ({
    key: it.key, employeeId: it.employeeId, name: it.name, paidDate: it.paidDate, paidTime: it.paidTime,
    amount: it[field], days: it.days.filter((d) => d[field] > 0).map((d) => ({ date: d.date, amount: d[field] })),
  }));
  const people = new Map();
  for (const it of items) {
    const p = people.get(it.employeeId) || { employeeId: it.employeeId, name: it.name, amount: 0, days: 0 };
    p.amount = round(p.amount + it.amount); p.days += it.days.length;
    people.set(it.employeeId, p);
  }
  const byDate = [];
  for (const it of items) {
    let d = byDate[byDate.length - 1];
    if (!d || d.date !== it.paidDate) { d = { date: it.paidDate, total: 0, items: [] }; byDate.push(d); }
    d.items.push(it); d.total = round(d.total + it.amount);
  }
  return {
    kind: field === "tipAmount" ? "tip" : "deduction",
    total: round(items.reduce((s, it) => s + it.amount, 0)),
    days: items.reduce((s, it) => s + it.days.length, 0),
    people: [...people.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)),
    items, byDate,
  };
}

// Período padrão por data do pagamento: "month" = este mês, "last" = mês passado.
export function historyRange(kind, today) {
  const first = today.slice(0, 8) + "01";
  if (kind === "last") {
    const [y, m] = today.split("-").map(Number);
    const prev = new Date(Date.UTC(y, m - 2, 1));
    const end = new Date(Date.UTC(y, m - 1, 0));
    return { from: prev.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
  }
  return { from: first, to: today };
}
