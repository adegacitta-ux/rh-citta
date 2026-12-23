export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function calculateHourlyAmount(hours, hourlyRate) {
  const parsedHours = Number(hours);
  const parsedRate = Number(hourlyRate);
  if (!Number.isFinite(parsedHours) || parsedHours < 0) throw new RangeError("Horas inválidas.");
  if (!Number.isFinite(parsedRate) || parsedRate < 0) throw new RangeError("Valor-hora inválido.");
  return roundMoney(parsedHours * parsedRate);
}

// Valor das horas pelos minutos exatos do ponto: 5h20 x R$ 20,00 = R$ 106,67.
// (Até 22/12/2026 as horas eram arredondadas para 5,33 antes da conta e davam R$ 106,60.)
export function calculateMinutesAmount(minutes, hourlyRate) {
  const parsedMinutes = Number(minutes);
  const parsedRate = Number(hourlyRate);
  if (!Number.isFinite(parsedMinutes) || parsedMinutes < 0) throw new RangeError("Minutos inválidos.");
  if (!Number.isFinite(parsedRate) || parsedRate < 0) throw new RangeError("Valor-hora inválido.");
  // Conta em centavos inteiros para não perder o meio centavo na divisão.
  return Math.round((parsedMinutes * Math.round(parsedRate * 100)) / 60) / 100;
}

// ---- Trava contra pagamento em dobro ----
// Compara o que está gravado agora com o que se quer gravar. Devolve os itens que já
// estão no estado pedido (já pagos, ou já desfeitos): nesse caso nada deve ser gravado.
// items: [{ label, current }] onde current é o documento gravado, ou null se não existe.
export function paymentConflicts(items, wantPaid) {
  return (items || []).filter((item) => (item.current?.status === "paid") === !!wantPaid);
}

export function paymentConflictText(conflicts, wantPaid) {
  const what = conflicts.map((item) => item.label).join(", ");
  return wantPaid
    ? `⚠ Já estava pago: ${what}. Foi marcado antes, talvez em outro aparelho. Nada foi gravado agora: confira antes de fazer outro PIX.`
    : `Já estava desfeito: ${what}. Nada foi gravado agora.`;
}

function positiveRate(value) {
  const rate = Number(value);
  return Number.isFinite(rate) && rate > 0 ? roundMoney(rate) : null;
}

// Valor-hora da data. Com special = true (domingo ou feriado), usa o valor
// "domingo/feriado" (specialRate) vigente na mesma data; se a pessoa não tiver
// esse valor, cai no valor normal.
export function getHourlyRateForDate(employee, workDate, special = false) {
  return getPayRateForDate(employee, workDate, special).rate;
}

// {rate, special}: special diz se o valor de domingo/feriado foi de fato usado.
export function getPayRateForDate(employee, workDate, special = false) {
  const none = { rate: null, special: false };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate || "")) return none;
  const history = Array.isArray(employee?.hourlyRateHistory) ? employee.hourlyRateHistory : [];
  const applicable = history
    .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.effectiveFrom || "") && item.effectiveFrom <= workDate)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  const pick = (base, extra) => {
    const normal = positiveRate(base);
    const higher = special ? positiveRate(extra) : null;
    if (!normal && !higher) return none;
    return higher ? { rate: higher, special: true } : { rate: normal, special: false };
  };
  if (applicable.length) return pick(applicable[0].hourlyRate, applicable[0].specialRate);
  if (!history.length && /^\d{4}-\d{2}-\d{2}$/.test(employee?.hourlyRateEffectiveFrom || "") && employee.hourlyRateEffectiveFrom <= workDate) {
    return pick(employee.hourlyRate, employee.specialHourlyRate);
  }
  // Older employee records have no reliable effective date. Do not apply their
  // current rate retroactively to a shift whose date predates the first snapshot.
  return none;
}

export function buildDailyServiceShares(totalAmount, workers) {
  const total = Number(totalAmount);
  if (!Number.isFinite(total) || total <= 0) throw new RangeError("O valor captado deve ser maior que zero.");
  const uniqueWorkers = [...new Map((workers || []).filter((worker) => worker?.uid).map((worker) => [worker.uid, worker])).values()]
    .sort((a, b) => a.uid.localeCompare(b.uid));
  if (!uniqueWorkers.length) throw new RangeError("Não há freelancers com trabalho registrado nesta data.");
  const cents = Math.round((total + Number.EPSILON) * 100);
  const base = Math.floor(cents / uniqueWorkers.length);
  const remainder = cents % uniqueWorkers.length;
  return uniqueWorkers.map((worker, index) => ({
    uid: worker.uid,
    name: worker.name || "Freelancer",
    amount: (base + (index < remainder ? 1 : 0)) / 100,
  }));
}

export function aggregatePayroll(month, entries, serviceNights) {
  const totals = new Map();
  const getRow = (uid, name) => {
    if (!totals.has(uid)) totals.set(uid, { uid, name: name || "Freelancer", hours: 0, hourAmount: 0, serviceAmount: 0, entries: 0, nights: 0 });
    return totals.get(uid);
  };
  for (const entry of entries || []) {
    if (!entry || !["approved", "paid"].includes(entry.status) || !(entry.date || "").startsWith(month)) continue;
    const row = getRow(entry.uid, entry.employeeName);
    row.hours += Number(entry.hours) || 0;
    row.hourAmount += Number(entry.totalAmount) || 0; // persisted per-entry snapshot
    row.entries += 1;
  }
  for (const night of serviceNights || []) {
    if (!(night.date || "").startsWith(month)) continue;
    for (const participant of night.participants || []) {
      const row = getRow(participant.uid, participant.name);
      row.serviceAmount += Number(participant.amount) || 0;
      row.nights += 1;
    }
  }
  return [...totals.values()].map((row) => ({
    ...row,
    hours: Number(row.hours.toFixed(2)),
    hourAmount: roundMoney(row.hourAmount),
    serviceAmount: roundMoney(row.serviceAmount),
  })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.uid.localeCompare(b.uid));
}

export function buildPayrollClosure(month, rows, sourceEntryIds, sourceNightIds) {
  if (!/^\d{4}-\d{2}$/.test(month || "")) throw new RangeError("Competência inválida.");
  return {
    month,
    status: "closed",
    rows: rows.map((row) => ({ ...row, totalAmount: roundMoney(row.hourAmount + row.serviceAmount) })),
    totals: {
      hours: Number(rows.reduce((sum, row) => sum + row.hours, 0).toFixed(2)),
      hourlyAmount: roundMoney(rows.reduce((sum, row) => sum + row.hourAmount, 0)),
      serviceAmount: roundMoney(rows.reduce((sum, row) => sum + row.serviceAmount, 0)),
      totalAmount: roundMoney(rows.reduce((sum, row) => sum + row.hourAmount + row.serviceAmount, 0)),
    },
    sourceEntryIds: [...sourceEntryIds],
    sourceNightIds: [...sourceNightIds],
  };
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const TIME_KEY = /^([01]\d|2[0-3]):[0-5]\d$/;

// Soma dias a uma data AAAA-MM-DD sem depender do fuso do navegador.
export function addDaysToDateKey(dateKey, days) {
  if (!DATE_KEY.test(dateKey || "")) return "";
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + Number(days))).toISOString().slice(0, 10);
}

// Duração de um turno lançado manualmente, com data de saída explícita.
// A saída precisa ser no mesmo dia do turno ou no dia seguinte e depois da entrada.
// Retorna as horas (sem arredondar) ou 0 quando os dados não formam um turno válido.
export function calculateShiftHours(startDate, startTime, endDate, endTime) {
  if (!DATE_KEY.test(startDate || "") || !DATE_KEY.test(endDate || "")) return 0;
  if (!TIME_KEY.test(startTime || "") || !TIME_KEY.test(endTime || "")) return 0;
  if (endDate !== startDate && endDate !== addDaysToDateKey(startDate, 1)) return 0;
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const minutes = (endDate === startDate ? 0 : 1440) + (eh * 60 + em) - (sh * 60 + sm);
  return minutes > 0 ? minutes / 60 : 0;
}

// Tela única de pagamento: monta, por pessoa, os dias do período com horas do ponto,
// valor-hora vigente, parte da taxa de serviço e o status pago/a pagar.
// shifts: [{employeeId, name, day, minutes}] onde minutes === null indica turno em aberto.
// payments: [{date, employeeId, status, totalAmount?, hourAmount?, serviceAmount?, ...}]
// specialDay: (date) -> "sunday" | "holiday" | null. Nesses dias vale o valor-hora
// de domingo/feriado de cada pessoa (quando cadastrado). Dia pago não muda (snapshot).
// adjustments: [{id, date, employeeId, kind: "tip" | "deduction" | "academy", amount, note}] — gorjeta e Academia somam
// e desconto (mercadoria, porção) subtrai do valor do dia. Também ficam no snapshot ao pagar.
export function buildPayDays({ shifts = [], nights = [], payments = [], employees = [], specialDay = () => null, adjustments = [] } = {}) {
  const people = new Map(employees.map((e) => [e.id, e]));
  const paymentByKey = new Map(payments.map((p) => [p.date + "_" + p.employeeId, p]));
  const serviceByKey = new Map();
  const nightDates = new Set();
  for (const night of nights) {
    if (!night?.date) continue;
    nightDates.add(night.date);
    for (const part of night.participants || []) {
      const key = night.date + "_" + part.uid;
      serviceByKey.set(key, { amount: roundMoney((serviceByKey.get(key)?.amount || 0) + (Number(part.amount) || 0)), name: part.name });
    }
  }
  const adjByKey = new Map();
  for (const adj of adjustments) {
    const item = normalizeAdjustment(adj);
    if (!item) continue;
    const key = item.date + "_" + item.employeeId;
    if (!adjByKey.has(key)) adjByKey.set(key, []);
    adjByKey.get(key).push(item);
  }
  const days = new Map();
  const dayFor = (date, employeeId, name) => {
    const key = date + "_" + employeeId;
    if (!days.has(key)) days.set(key, { key, date, employeeId, name: name || "Freelancer", minutes: 0, shifts: 0, openShifts: 0 });
    return days.get(key);
  };
  for (const shift of shifts) {
    if (!shift?.day || !shift.employeeId) continue;
    const day = dayFor(shift.day, shift.employeeId, shift.name);
    if (shift.minutes === null || shift.minutes === undefined) day.openShifts += 1;
    else { day.minutes += Math.max(0, Number(shift.minutes) || 0); day.shifts += 1; }
  }
  for (const [key, service] of serviceByKey) {
    const [date, employeeId] = [key.slice(0, 10), key.slice(11)];
    dayFor(date, employeeId, service.name);
  }
  for (const [key, list] of adjByKey) dayFor(key.slice(0, 10), key.slice(11), list[0].employeeName);
  for (const payment of payments) {
    if (payment?.status === "paid" && payment.date && payment.employeeId) dayFor(payment.date, payment.employeeId, payment.employeeName);
  }
  const byPerson = new Map();
  for (const day of days.values()) {
    const person = people.get(day.employeeId);
    const hours = Number((day.minutes / 60).toFixed(2));
    const dayType = specialDay(day.date) || null;
    const { rate: hourlyRate, special: specialRate } = getPayRateForDate(person, day.date, !!dayType);
    const serviceAmount = serviceByKey.get(day.key)?.amount || 0;
    const hourAmount = hourlyRate ? calculateMinutesAmount(day.minutes, hourlyRate) : 0;
    const payment = paymentByKey.get(day.key);
    const paid = payment?.status === "paid";
    const dayAdjustments = (adjByKey.get(day.key) || []).sort((a, b) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
    const tipAmount = sumAdjustments(dayAdjustments, "tip");
    const deductionAmount = sumAdjustments(dayAdjustments, "deduction");
    const academyAmount = sumAdjustments(dayAdjustments, "academy");
    const live = {
      minutes: day.minutes, hours, hourlyRate: hourlyRate || null, hourAmount, serviceAmount,
      tipAmount, deductionAmount, academyAmount, adjustments: dayAdjustments,
      totalAmount: roundMoney(hourAmount + serviceAmount + tipAmount + academyAmount - deductionAmount),
      dayType, specialRate,
    };
    // Dia pago pela conta antiga (horas arredondadas): os centavos de diferença não são mudança no dia.
    const oldRoundingTotal = roundMoney(live.totalAmount - hourAmount + (hourlyRate ? calculateHourlyAmount(hours, hourlyRate) : 0));
    const paidAdjustments = paid && Array.isArray(payment.adjustments) ? payment.adjustments.map((a) => normalizeAdjustment({ date: day.date, employeeId: day.employeeId, ...a })).filter(Boolean) : [];
    const snapshot = paid && Number.isFinite(Number(payment.totalAmount)) ? {
      minutes: Number(payment.minutes) || 0, hours: Number(payment.hours) || 0, hourlyRate: Number(payment.hourlyRate) || null,
      hourAmount: Number(payment.hourAmount) || 0, serviceAmount: Number(payment.serviceAmount) || 0, totalAmount: Number(payment.totalAmount) || 0,
      tipAmount: Number(payment.tipAmount) || 0, deductionAmount: Number(payment.deductionAmount) || 0, academyAmount: Number(payment.academyAmount) || 0, adjustments: paidAdjustments,
      dayType: payment.dayType || null, specialRate: payment.specialRate === true,
      paidAt: payment.paidAt || null,
    } : null;
    const problems = [];
    if (day.openShifts) problems.push("open-shift");
    if (day.minutes > 0 && !hourlyRate) problems.push("missing-rate");
    const row = {
      key: day.key, date: day.date, employeeId: day.employeeId, name: person?.fullName || day.name,
      shifts: day.shifts, openShifts: day.openShifts, paid, ...live,
      paidSnapshot: snapshot,
      changedAfterPayment: !!snapshot && [live.totalAmount, oldRoundingTotal].every((total) => Math.abs(snapshot.totalAmount - total) >= 0.01),
      // Dia só com gorjeta/desconto (sem turno) não precisa de taxa lançada.
      serviceMissing: !nightDates.has(day.date) && (day.shifts > 0 || day.openShifts > 0),
      // Dia com desconto pode ficar negativo: entra no "Marcar pago" da pessoa e abate dos outros dias.
      problems, payable: !paid && !problems.length && (live.totalAmount > 0 || (dayAdjustments.length > 0 && live.totalAmount !== 0)),
    };
    if (!byPerson.has(day.employeeId)) byPerson.set(day.employeeId, { employeeId: day.employeeId, name: row.name, pixKey: person?.pixKey || "", days: [] });
    byPerson.get(day.employeeId).days.push(row);
  }
  return [...byPerson.values()].map((p) => {
    p.days.sort((a, b) => a.date.localeCompare(b.date));
    const due = p.days.filter((d) => !d.paid);
    return {
      ...p,
      name: p.days[0]?.name || p.name,
      dueTotal: roundMoney(due.reduce((s, d) => s + d.totalAmount, 0)),
      dueDays: due.length,
      payableTotal: roundMoney(due.filter((d) => d.payable).reduce((s, d) => s + d.totalAmount, 0)),
      payableDays: due.filter((d) => d.payable).length,
      paidTotal: roundMoney(p.days.filter((d) => d.paid).reduce((s, d) => s + (d.paidSnapshot?.totalAmount ?? d.totalAmount), 0)),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

// ---- Gorjeta e desconto (pay_adjustments) ----
// "academy" = R$ por aula aprovada na Academia (só a função do servidor lança; o RH pode apagar).
export const ADJUSTMENT_KINDS = ["tip", "deduction", "academy"];
export const ADJUSTMENT_MAX = 10000;

// Valida um lançamento de gorjeta/desconto. Retorna null quando não é válido.
export function normalizeAdjustment(adj) {
  if (!adj || !DATE_KEY.test(adj.date || "") || !adj.employeeId || !ADJUSTMENT_KINDS.includes(adj.kind)) return null;
  const amount = roundMoney(Number(adj.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > ADJUSTMENT_MAX) return null;
  return { id: String(adj.id || ""), date: adj.date, employeeId: adj.employeeId, employeeName: adj.employeeName || "", kind: adj.kind, amount, note: String(adj.note || "").slice(0, 80) };
}

function sumAdjustments(list, kind) {
  return roundMoney(list.filter((a) => a.kind === kind).reduce((s, a) => s + a.amount, 0));
}

// Lê o valor digitado ("12,50", "R$ 12.50", "1.234,56") em número. NaN quando inválido.
export function parseMoneyInput(text) {
  let t = String(text ?? "").replace(/[R$\s]/g, "");
  if (!t) return NaN;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return NaN;
  return roundMoney(Number(t));
}

// ---- Bônus da meta coletiva (pago uma vez por mês, separado da diária) ----
// Regra (Ronan, 10/12 e 11/12/2026): quando o realizado do mês alcança a meta, cada
// pessoa elegível recebe um valor fixo + um valor por hora trabalhada no mês.
// Contam todas as horas do ponto do mês. O turno conta no mês da noite em que
// começou (virada às 6h, igual ao pagamento do dia). Só se paga depois que o mês fecha.

const MONTH_RE = /^\d{4}-\d{2}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// Último dia do mês "AAAA-MM" → "AAAA-MM-DD".
export function lastDayOfMonth(month) {
  if (!MONTH_RE.test(month || "")) return "";
  const [y, m] = month.split("-").map(Number);
  const day = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return month + "-" + String(day).padStart(2, "0");
}

// O mês está fechado quando a noite de hoje (virada às 6h) já é de um mês posterior.
export function isBonusMonthClosed(month, todayWorkDay) {
  return MONTH_RE.test(month || "") && DAY_RE.test(todayWorkDay || "") && month < todayWorkDay.slice(0, 7);
}

// Meses fechados para escolher na tela "Bônus do mês", do mais recente para trás.
export function closedBonusMonths(todayWorkDay, count = 6) {
  if (!DAY_RE.test(todayWorkDay || "")) return [];
  let [y, m] = todayWorkDay.slice(0, 7).split("-").map(Number);
  const out = [];
  for (let i = 0; i < count; i++) {
    m -= 1; if (m === 0) { m = 12; y -= 1; }
    out.push(y + "-" + String(m).padStart(2, "0"));
  }
  return out;
}

// Data em que a pessoa completa 6 meses de casa ("AAAA-MM-DD"), com o mesmo ajuste
// de fim de mês usado no cadastro (31/08 + 6 meses = 28 ou 29/02).
export function goalsEligibleDateKey(admissionDate) {
  if (!DAY_RE.test(admissionDate || "")) return "";
  const [y, m, d] = admissionDate.split("-").map(Number);
  const idx = m - 1 + 6, ty = y + Math.floor(idx / 12), tm = idx % 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return ty + "-" + String(tm + 1).padStart(2, "0") + "-" + String(Math.min(d, last)).padStart(2, "0");
}

// Elegível ao bônus DAQUELE mês: liberação manual no cadastro, ou 6 meses de casa
// completos até o último dia do mês. Não depende do dia em que a tela é aberta.
export function eligibleForBonusMonth(person, month) {
  if (person?.goalsManualOverride === true) return true;
  const when = goalsEligibleDateKey(person?.admissionDate);
  const last = lastDayOfMonth(month);
  return !!when && !!last && when <= last;
}

// shifts: [{employeeId, name, minutes}] já filtrados para o mês (turnos em aberto têm minutes null e não contam).
// monthClosed: só com o mês fechado alguém fica "payable".
export function buildGoalBonus({ goal, shifts = [], employees = [], payments = [], isEligible = () => true, monthClosed = false } = {}) {
  const target = Number(goal?.targetAmount) || 0;
  const realized = Number(goal?.realizedAmount) || 0;
  const fixed = roundMoney(Math.max(0, Number(goal?.bonusFixed) || 0));
  const perHour = roundMoney(Math.max(0, Number(goal?.bonusPerHour) || 0));
  const percent = target > 0 ? (realized / target) * 100 : 0;
  const configured = fixed > 0 || perHour > 0;
  const reached = target > 0 && realized >= target;
  const people = new Map(employees.map((e) => [e.id, e]));
  const paidBy = new Map(payments.filter((p) => p?.status === "paid").map((p) => [p.employeeId, p]));
  const minutesBy = new Map();
  for (const s of shifts) {
    if (!s?.employeeId || s.minutes === null || s.minutes === undefined) continue;
    const cur = minutesBy.get(s.employeeId) || { minutes: 0, name: s.name };
    cur.minutes += Math.max(0, Number(s.minutes) || 0);
    minutesBy.set(s.employeeId, cur);
  }
  // Quem já recebeu continua na lista mesmo sem horas agora (ex.: marcação excluída depois).
  for (const [employeeId, p] of paidBy) if (!minutesBy.has(employeeId)) minutesBy.set(employeeId, { minutes: 0, name: p.employeeName });
  const rows = [];
  for (const [employeeId, info] of minutesBy) {
    const payment = paidBy.get(employeeId);
    if (!info.minutes && !payment) continue;
    const person = people.get(employeeId);
    const eligible = !!isEligible(person);
    const hours = Number((info.minutes / 60).toFixed(2));
    const amount = eligible && reached && info.minutes > 0 ? roundMoney(fixed + perHour * hours) : 0;
    const paidAmount = payment ? Number(payment.amount) || 0 : 0;
    rows.push({
      employeeId, name: person?.fullName || info.name || "Freelancer", pixKey: person?.pixKey || "",
      minutes: info.minutes, hours, eligible, fixed: eligible ? fixed : 0, perHour, amount,
      paid: !!payment, paidAmount, paidHours: payment ? Number(payment.hours) || 0 : 0,
      payable: monthClosed && reached && configured && !payment && amount > 0,
      changedAfterPayment: !!payment && Math.abs(amount - paidAmount) >= 0.01,
    });
  }
  rows.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return {
    target, realized, percent, fixed, perHour, configured, reached, monthClosed, rows,
    eligibleCount: rows.filter((r) => r.eligible && r.minutes > 0).length,
    total: roundMoney(rows.reduce((s, r) => s + (r.paid ? r.paidAmount : r.amount), 0)),
    dueTotal: roundMoney(rows.filter((r) => r.payable).reduce((s, r) => s + r.amount, 0)),
    paidTotal: roundMoney(rows.reduce((s, r) => s + r.paidAmount, 0)),
    // Já pagaram alguém, mas hoje a meta aparece como não batida (ex.: taxa corrigida depois).
    paidWhileNotReached: !reached && paidBy.size > 0,
  };
}

// Resumo por pessoa da tela Pagar: dias em aberto (horas + taxa) num total único "a pagar".
// O bônus da meta NÃO entra aqui: é pago uma vez por mês, em "Bônus do mês" (decisão D1, 11/12/2026).
// people: saída de buildPayDays.
export function buildPayPeople(people = []) {
  return people.map((p) => {
    const due = p.days.filter((d) => !d.paid);
    const shown = (d) => (d.paid && d.paidSnapshot ? d.paidSnapshot : d);
    const payableTotal = roundMoney(p.payableTotal);
    return {
      employeeId: p.employeeId, name: p.name, pixKey: p.pixKey || "", days: p.days,
      workedMinutes: p.days.reduce((s, d) => s + (shown(d).minutes || 0), 0),
      workedHourAmount: roundMoney(p.days.reduce((s, d) => s + (shown(d).hourAmount || 0), 0)),
      dueMinutes: due.reduce((s, d) => s + (d.minutes || 0), 0),
      dueHourAmount: roundMoney(due.reduce((s, d) => s + (d.hourAmount || 0), 0)),
      dueServiceAmount: roundMoney(due.reduce((s, d) => s + (d.serviceAmount || 0), 0)),
      dueTipAmount: roundMoney(due.reduce((s, d) => s + (d.tipAmount || 0), 0)),
      dueDeductionAmount: roundMoney(due.reduce((s, d) => s + (d.deductionAmount || 0), 0)),
      dueDays: p.dueDays, dueTotal: roundMoney(p.dueTotal),
      payableDays: p.payableDays, payableTotal, payable: payableTotal > 0,
      problemDays: due.filter((d) => d.problems.length).length,
      paidTotal: p.paidTotal,
    };
  }).sort((a, b) => (b.dueTotal !== 0) - (a.dueTotal !== 0) || a.name.localeCompare(b.name, "pt-BR"));
}
