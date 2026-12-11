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
export function buildPayDays({ shifts = [], nights = [], payments = [], employees = [], specialDay = () => null } = {}) {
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
    const hourAmount = hourlyRate ? calculateHourlyAmount(hours, hourlyRate) : 0;
    const payment = paymentByKey.get(day.key);
    const paid = payment?.status === "paid";
    const live = {
      minutes: day.minutes, hours, hourlyRate: hourlyRate || null, hourAmount, serviceAmount,
      totalAmount: roundMoney(hourAmount + serviceAmount),
      dayType, specialRate,
    };
    const snapshot = paid && Number.isFinite(Number(payment.totalAmount)) ? {
      minutes: Number(payment.minutes) || 0, hours: Number(payment.hours) || 0, hourlyRate: Number(payment.hourlyRate) || null,
      hourAmount: Number(payment.hourAmount) || 0, serviceAmount: Number(payment.serviceAmount) || 0, totalAmount: Number(payment.totalAmount) || 0,
      dayType: payment.dayType || null, specialRate: payment.specialRate === true,
    } : null;
    const problems = [];
    if (day.openShifts) problems.push("open-shift");
    if (day.minutes > 0 && !hourlyRate) problems.push("missing-rate");
    const row = {
      key: day.key, date: day.date, employeeId: day.employeeId, name: person?.fullName || day.name,
      shifts: day.shifts, openShifts: day.openShifts, paid, ...live,
      paidSnapshot: snapshot,
      changedAfterPayment: !!snapshot && Math.abs(snapshot.totalAmount - live.totalAmount) >= 0.01,
      serviceMissing: !nightDates.has(day.date),
      problems, payable: !paid && !problems.length && live.totalAmount > 0,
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

// Bônus da meta coletiva: quando o realizado do mês alcança a meta, cada pessoa
// elegível recebe um valor fixo + um adicional por hora trabalhada no mês.
// shifts: [{employeeId, name, minutes}] só do mês (turnos em aberto têm minutes null e não contam).
export function buildGoalBonus({ goal, shifts = [], employees = [], payments = [], isEligible = () => true } = {}) {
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
  const rows = [];
  for (const [employeeId, info] of minutesBy) {
    if (!info.minutes) continue;
    const person = people.get(employeeId);
    const eligible = !!isEligible(person);
    const hours = Number((info.minutes / 60).toFixed(2));
    const amount = eligible ? roundMoney(fixed + perHour * hours) : 0;
    const payment = paidBy.get(employeeId);
    rows.push({
      employeeId, name: person?.fullName || info.name || "Freelancer", pixKey: person?.pixKey || "",
      minutes: info.minutes, hours, eligible, fixed: eligible ? fixed : 0, perHour, amount,
      paid: !!payment, paidAmount: payment ? Number(payment.amount) || 0 : 0,
    });
  }
  rows.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return {
    target, realized, percent, fixed, perHour, configured, reached, rows,
    total: roundMoney(rows.reduce((s, r) => s + r.amount, 0)),
    dueTotal: roundMoney(rows.filter((r) => !r.paid).reduce((s, r) => s + r.amount, 0)),
  };
}

// Resumo por pessoa da tela Pagar: junta os dias em aberto (horas + taxa) com o
// bônus da meta do mês (quando batida) num total único "a pagar".
// people: saída de buildPayDays; bonus: saída de buildGoalBonus (ou null).
export function buildPayPeople(people = [], bonus = null) {
  const byId = new Map();
  for (const p of people) {
    const due = p.days.filter((d) => !d.paid);
    const shown = (d) => (d.paid && d.paidSnapshot ? d.paidSnapshot : d);
    byId.set(p.employeeId, {
      employeeId: p.employeeId, name: p.name, pixKey: p.pixKey || "", days: p.days,
      workedMinutes: p.days.reduce((s, d) => s + (shown(d).minutes || 0), 0),
      workedHourAmount: roundMoney(p.days.reduce((s, d) => s + (shown(d).hourAmount || 0), 0)),
      dueMinutes: due.reduce((s, d) => s + (d.minutes || 0), 0),
      dueHourAmount: roundMoney(due.reduce((s, d) => s + (d.hourAmount || 0), 0)),
      dueServiceAmount: roundMoney(due.reduce((s, d) => s + (d.serviceAmount || 0), 0)),
      dueDays: p.dueDays, dayDueTotal: p.dueTotal,
      payableDays: p.payableDays, payableDayTotal: p.payableTotal,
      problemDays: due.filter((d) => d.problems.length).length,
      paidTotal: p.paidTotal, bonus: null,
    });
  }
  if (bonus?.reached) {
    for (const r of bonus.rows || []) {
      if (!(r.amount > 0) && !r.paid) continue;
      if (!byId.has(r.employeeId)) byId.set(r.employeeId, {
        employeeId: r.employeeId, name: r.name, pixKey: r.pixKey || "", days: [], workedMinutes: 0, workedHourAmount: 0,
        dueMinutes: 0, dueHourAmount: 0, dueServiceAmount: 0, dueDays: 0, dayDueTotal: 0,
        payableDays: 0, payableDayTotal: 0, problemDays: 0, paidTotal: 0, bonus: null,
      });
      byId.get(r.employeeId).bonus = r;
    }
  }
  return [...byId.values()].map((p) => {
    const bonusDue = p.bonus && !p.bonus.paid ? p.bonus.amount : 0;
    const bonusPaid = p.bonus?.paid ? p.bonus.paidAmount : 0;
    const payableTotal = roundMoney(p.payableDayTotal + bonusDue);
    return {
      ...p, bonusDue, bonusPaid,
      dueTotal: roundMoney(p.dayDueTotal + bonusDue),
      payableTotal, payable: payableTotal > 0,
      paidTotal: roundMoney(p.paidTotal + bonusPaid),
    };
  }).sort((a, b) => (b.dueTotal > 0) - (a.dueTotal > 0) || a.name.localeCompare(b.name, "pt-BR"));
}
