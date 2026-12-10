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

export function getHourlyRateForDate(employee, workDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate || "")) return null;
  const history = Array.isArray(employee?.hourlyRateHistory) ? employee.hourlyRateHistory : [];
  const applicable = history
    .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.effectiveFrom || "") && item.effectiveFrom <= workDate)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  if (applicable.length) {
    const rate = Number(applicable[0].hourlyRate);
    return Number.isFinite(rate) && rate > 0 ? roundMoney(rate) : null;
  }
  if (!history.length && /^\d{4}-\d{2}-\d{2}$/.test(employee?.hourlyRateEffectiveFrom || "") && employee.hourlyRateEffectiveFrom <= workDate) {
    const legacyRate = Number(employee.hourlyRate);
    return Number.isFinite(legacyRate) && legacyRate > 0 ? roundMoney(legacyRate) : null;
  }
  // Older employee records have no reliable effective date. Do not apply their
  // current rate retroactively to a shift whose date predates the first snapshot.
  return null;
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
