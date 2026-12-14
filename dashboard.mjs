// Dashboard do período: junta horas, pagamentos e taxa de serviço num resumo.
// Usa a saída de buildPayDays (os mesmos números da tela Pagar), sem leituras extras.
import { roundMoney } from "./payroll.mjs";
import { serviceNightCollected } from "./taxa.mjs";

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

function weekdayOf(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

// people: saída de buildPayDays. nights: docs de service_nights do período.
// feeRate: a taxa de serviço é 10% do faturamento, então faturamento ≈ taxa × 10.
export function buildDashboard({ people = [], nights = [], feeRate = 0.1 } = {}) {
  const byNight = new Map();
  const nightFor = (date) => {
    if (!byNight.has(date)) byNight.set(date, { date, people: new Set(), minutes: 0, hourAmount: 0, serviceAmount: 0, teamCost: 0, fee: 0, revenue: 0 });
    return byNight.get(date);
  };
  const byPerson = [];
  const totals = { minutes: 0, hourAmount: 0, serviceAmount: 0, teamCost: 0, paid: 0, open: 0, problemDays: 0, fee: 0, revenue: 0, tipAmount: 0, deductionAmount: 0 };

  for (const p of people) {
    const row = { employeeId: p.employeeId, name: p.name, minutes: 0, nights: 0, hourAmount: 0, serviceAmount: 0, total: 0, open: 0 };
    for (const d of p.days || []) {
      const shown = d.paid && d.paidSnapshot ? d.paidSnapshot : d;
      const minutes = Number(shown.minutes) || 0;
      const hourAmount = Number(shown.hourAmount) || 0;
      const serviceAmount = Number(shown.serviceAmount) || 0;
      // Custo da equipe = horas + taxa. Gorjeta (dinheiro do cliente) e desconto (mercadoria)
      // ficam fora, para o dashboard não mudar quando eles são lançados.
      const total = roundMoney(hourAmount + serviceAmount);
      // Só os totais do período (pagos ou não), à parte do custo da equipe.
      totals.tipAmount += Number(shown.tipAmount) || 0;
      totals.deductionAmount += Number(shown.deductionAmount) || 0;
      row.minutes += minutes; row.hourAmount += hourAmount; row.serviceAmount += serviceAmount; row.total += total;
      if (minutes > 0 || serviceAmount > 0) row.nights += 1;
      if (d.paid) totals.paid += total; else totals.open += total;
      if (!d.paid && d.problems?.length) totals.problemDays += 1;
      if (!d.paid) row.open += total;
      const n = nightFor(d.date);
      if (minutes > 0 || serviceAmount > 0) n.people.add(p.employeeId);
      n.minutes += minutes; n.hourAmount += hourAmount; n.serviceAmount += serviceAmount; n.teamCost += total;
    }
    totals.minutes += row.minutes; totals.hourAmount += row.hourAmount; totals.serviceAmount += row.serviceAmount; totals.teamCost += row.total;
    if (row.minutes > 0 || row.total > 0) byPerson.push({ ...row, hourAmount: roundMoney(row.hourAmount), serviceAmount: roundMoney(row.serviceAmount), total: roundMoney(row.total), open: roundMoney(row.open) });
  }

  for (const night of nights) {
    if (!night?.date) continue;
    const fee = serviceNightCollected(night); // taxa cheia (10%), não só a parte paga à equipe
    const n = nightFor(night.date);
    n.fee = roundMoney(n.fee + fee);
    totals.fee += fee;
  }

  const nightRows = [...byNight.values()]
    .map((n) => ({ ...n, people: n.people.size, hourAmount: roundMoney(n.hourAmount), serviceAmount: roundMoney(n.serviceAmount), teamCost: roundMoney(n.teamCost), revenue: feeRate > 0 ? roundMoney(n.fee / feeRate) : 0 }))
    .filter((n) => n.people > 0 || n.fee > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const worked = nightRows.filter((n) => n.people > 0);
  const weekdays = WEEKDAYS.map((label, index) => {
    const list = nightRows.filter((n) => weekdayOf(n.date) === index);
    const count = list.length;
    const withFee = list.filter((n) => n.fee > 0);
    return {
      index, label, nights: count,
      // Faturamento médio só das noites com taxa lançada (noite sem taxa não puxa a média para baixo).
      avgRevenue: withFee.length ? roundMoney(withFee.reduce((s, n) => s + n.revenue, 0) / withFee.length) : 0,
      avgTeamCost: count ? roundMoney(list.reduce((s, n) => s + n.teamCost, 0) / count) : 0,
      avgPeople: count ? Number((list.reduce((s, n) => s + n.people, 0) / count).toFixed(1)) : 0,
    };
  }).filter((w) => w.nights > 0);

  const revenue = feeRate > 0 ? roundMoney(totals.fee / feeRate) : 0;
  const hourAmount = roundMoney(totals.hourAmount);
  return {
    totals: {
      minutes: totals.minutes,
      hourAmount,
      serviceAmount: roundMoney(totals.serviceAmount),
      teamCost: roundMoney(totals.teamCost),
      paid: roundMoney(totals.paid),
      tipAmount: roundMoney(totals.tipAmount),
      deductionAmount: roundMoney(totals.deductionAmount),
      open: roundMoney(totals.open),
      problemDays: totals.problemDays,
      fee: roundMoney(totals.fee),
      revenue,
      nightsWorked: worked.length,
      people: byPerson.filter((p) => p.minutes > 0).length,
      avgPeoplePerNight: worked.length ? Number((worked.reduce((s, n) => s + n.people, 0) / worked.length).toFixed(1)) : 0,
      avgCostPerNight: worked.length ? roundMoney(worked.reduce((s, n) => s + n.teamCost, 0) / worked.length) : 0,
      // Quanto as horas pagas pesam no faturamento (a taxa sai do cliente, não do caixa).
      hourCostPercent: revenue > 0 ? Number(((hourAmount / revenue) * 100).toFixed(1)) : null,
    },
    nights: nightRows,
    people: byPerson.sort((a, b) => b.minutes - a.minutes || b.total - a.total || a.name.localeCompare(b.name, "pt-BR")),
    weekdays,
  };
}
