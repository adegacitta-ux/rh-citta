// Taxa de serviço (10% do faturamento): quanto dela vai para a equipe e quem recebe.
// A meta e o dashboard usam sempre a taxa CHEIA captada (collectedAmount);
// o rateio usa só a parte paga (payoutAmount = captado × percentual).
import { roundMoney } from "./payroll.mjs";

export const PAYOUT_PERCENT_OPTIONS = [20, 30, 40, 50, 100];

// Percentual válido entre 1 e 100 (aceita "30", "30%", "32,5"); null se inválido.
export function normalizePayoutPercent(value) {
  const n = Number(String(value ?? "").replace("%", "").replace(",", ".").trim());
  if (!Number.isFinite(n) || n <= 0 || n > 100) return null;
  return Math.round(n * 10) / 10;
}

export function servicePayoutAmount(collected, percent) {
  const c = Number(collected), p = normalizePayoutPercent(percent);
  if (!Number.isFinite(c) || c <= 0 || p === null) return 0;
  return roundMoney((c * p) / 100);
}

// Taxa cheia captada na noite. Noites antigas (antes do percentual) pagavam 100%,
// então o totalAmount delas já é a taxa cheia.
export function serviceNightCollected(night) {
  if (!night) return 0;
  const collected = Number(night.collectedAmount);
  if (Number.isFinite(collected) && collected > 0) return collected;
  const total = Number(night.totalAmount);
  if (Number.isFinite(total) && total > 0) return total;
  return roundMoney((night.participants || []).reduce((s, x) => s + (Number(x.amount) || 0), 0));
}

export function serviceNightPercent(night) {
  return normalizePayoutPercent(night?.payoutPercent) ?? 100;
}

// Monta a lista de quem pode receber numa noite.
// workers: quem bateu ponto; existing: participantes já salvos (correção);
// added: pessoas adicionadas à mão. Pré-marca quem já estava salvo, ou todos que trabalharam.
export function buildRecipientChoices({ workers = [], existing = null, added = [] } = {}) {
  const map = new Map();
  for (const w of workers) if (w?.uid) map.set(w.uid, { uid: w.uid, name: w.name || "Freelancer", worked: true, selected: !existing });
  if (existing) {
    const saved = new Set((existing.participants || []).map((p) => p.uid));
    for (const p of existing.participants || []) {
      if (!p?.uid) continue;
      if (!map.has(p.uid)) map.set(p.uid, { uid: p.uid, name: p.name || "Freelancer", worked: false, selected: true });
    }
    for (const c of map.values()) c.selected = saved.has(c.uid);
  }
  for (const a of added) if (a?.uid && !map.has(a.uid)) map.set(a.uid, { uid: a.uid, name: a.name || "Freelancer", worked: false, selected: true });
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

// Forma de dividir a parte da equipe: "equal" (igual para todos) ou "hours"
// (proporcional às horas trabalhadas na noite). Noites antigas = "equal".
export const DISTRIBUTION_METHODS = ["equal", "hours"];
export function serviceNightMethod(night) {
  return night?.distributionMethod === "hours" ? "hours" : "equal";
}

// Divisão por horas: cada um recebe total × (seus minutos / minutos de todos).
// Em centavos, sem perder nem sobrar: arredonda para baixo e entrega os centavos
// restantes a quem teve a maior fração (empate: ordem do uid, como na divisão igual).
// Quem não tem horas (0 ou sem ponto) fica fora e volta em `skipped`.
export function buildHourlyServiceShares(totalAmount, workers) {
  const total = Number(totalAmount);
  if (!Number.isFinite(total) || total <= 0) throw new RangeError("O valor captado deve ser maior que zero.");
  const byUid = new Map();
  for (const w of workers || []) {
    if (!w?.uid) continue;
    const minutes = Math.max(0, Math.round(Number(w.minutes) || 0));
    const prev = byUid.get(w.uid);
    byUid.set(w.uid, { uid: w.uid, name: w.name || prev?.name || "Freelancer", minutes: (prev?.minutes || 0) + minutes });
  }
  const all = [...byUid.values()].sort((a, b) => a.uid.localeCompare(b.uid));
  const withHours = all.filter((w) => w.minutes > 0);
  const skipped = all.filter((w) => w.minutes <= 0);
  if (!withHours.length) throw new RangeError("Ninguém marcado tem horas registradas nesta data.");
  const cents = Math.round((total + Number.EPSILON) * 100);
  const totalMinutes = withHours.reduce((s, w) => s + w.minutes, 0);
  const rows = withHours.map((w, index) => {
    const exact = (cents * w.minutes) / totalMinutes;
    const base = Math.floor(exact);
    return { ...w, index, base, frac: exact - base };
  });
  let left = cents - rows.reduce((s, r) => s + r.base, 0);
  const order = [...rows].sort((a, b) => b.frac - a.frac || a.index - b.index);
  for (const r of order) { if (left <= 0) break; r.base += 1; left -= 1; }
  return {
    shares: rows.map((r) => ({ uid: r.uid, name: r.name, minutes: r.minutes, amount: r.base / 100 })),
    skipped: skipped.map((w) => ({ uid: w.uid, name: w.name })),
    totalMinutes,
  };
}

// "8h", "4h30" a partir de minutos.
export function formatShareHours(minutes) {
  const m = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h}h${String(r).padStart(2, "0")}` : `${h}h`;
}
