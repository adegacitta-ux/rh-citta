// Aviso "Pagamento recebido" para o colaborador (13/12/2026).
// Quando o RH toca em "Marcar pago", os dias ganham paidAt. Na próxima vez que a pessoa
// abre o app, mostramos um aviso com o valor, uma vez por pagamento (lembrado no aparelho).
// Sem custo: usa os pagamentos que a aba Ganhos já lê. Não muda nenhum cálculo.
import { buildPayHistory, saoPauloParts } from "./pay-history.mjs?v=20261212-hist1";

export const PAY_NOTICE_WINDOW_DAYS = 10;
const DAY_MS = 86400000;

export function payNoticeStorageKey(employeeId) {
  return "rhCittaPaidSeen:" + String(employeeId || "");
}

export function parseSeen(raw) {
  try {
    const list = JSON.parse(raw || "[]");
    return Array.isArray(list) ? list.filter((k) => typeof k === "string") : [];
  } catch {
    return [];
  }
}

// Pagamentos ainda não avisados, dos últimos 10 dias (quem instala o app hoje não
// recebe avisos de pagamentos antigos). Um "Marcar pago" = um aviso.
export function newPaymentNotices({ payments = [], bonuses = [], employeeId = "", seen = [], nowMs = Date.now(), windowDays = PAY_NOTICE_WINDOW_DAYS } = {}) {
  const seenSet = new Set(seen);
  const since = nowMs - windowDays * DAY_MS;
  return buildPayHistory({ payments, bonuses, employeeId }).items
    .filter((it) => it.amount > 0 && it.paidAtMs >= since && it.paidAtMs <= nowMs + DAY_MS && !seenSet.has(it.key))
    .sort((a, b) => a.paidAtMs - b.paidAtMs);
}

export function rememberSeen(seen = [], keys = [], max = 100) {
  return [...new Set([...seen, ...keys])].slice(-max);
}

const ddmm = (dateKey) => {
  const [, m, d] = String(dateKey || "").split("-");
  return d && m ? d + "/" + m : "";
};
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const monthName = (key) => MONTHS[Number(String(key || "").split("-")[1]) - 1] || "";

// Texto curto de cada pagamento: "Pago em 13/12 · 2 dias (10/12 e 11/12)" ou "Bônus da meta de novembro".
export function paymentNoticeLine(item) {
  const paidOn = "Pago em " + ddmm(saoPauloParts(item.paidAtMs).date);
  if (item.kind === "bonus") return paidOn + " · Bônus da meta" + (item.months.length ? " de " + item.months.map(monthName).join(" e ") : "");
  const days = item.days.map((d) => ddmm(d.date)).filter(Boolean);
  const count = days.length === 1 ? "1 dia" : days.length + " dias";
  const list = days.length <= 4 ? " (" + (days.length > 1 ? days.slice(0, -1).join(", ") + " e " + days[days.length - 1] : days[0]) + ")" : "";
  return paidOn + " · " + count + list;
}
