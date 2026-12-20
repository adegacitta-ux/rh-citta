// Troca de escala entre colegas (20/12/2026, pedido do Ronan).
// Fluxo: quem está escalado pede a troca -> um colega ativo aceita cobrir -> o RH aprova.
// Só na aprovação a escala muda de dono (o RH grava, no mesmo lote, a escala e a troca).
// Documento shift_swaps/{id da escala}: um pedido por escala; depois de cancelado ou
// recusado, quem pediu pode reabrir o mesmo documento.
// Nada aqui mexe em ponto, pagamento, taxa ou XP: quem trabalha é quem bate o ponto.

export const SWAP_STATUS = Object.freeze({
  open: "open",           // pedido aberto, esperando um colega
  accepted: "accepted",   // um colega aceitou, esperando o RH
  approved: "approved",   // RH aprovou: a escala passou para o colega
  rejected: "rejected",   // RH recusou: a escala continua com quem pediu
  cancelled: "cancelled", // quem pediu desistiu
});

export const SWAP_NOTE_MAX = 120;

// A escala pode ser oferecida para troca? Só a própria, futura (a partir de hoje),
// não cancelada e não recusada (quem recusou já avisou que não vai).
export function canRequestSwap(shift, employeeId, today) {
  if (!shift || !employeeId || !today) return false;
  if (shift.uid !== employeeId) return false;
  if (shift.status === "cancelled") return false;
  if ((shift.responseStatus || "pending") === "declined") return false;
  return typeof shift.date === "string" && shift.date >= today;
}

// Pedido novo (ou reaberto) a partir da escala. O horário de criação é do servidor.
export function buildSwapRequest(shift, employee, note, serverTime) {
  const text = String(note || "").trim().slice(0, SWAP_NOTE_MAX);
  return {
    shiftId: shift.id,
    date: shift.date,
    start: shift.start || "",
    end: shift.end || "",
    role: shift.role || "",
    fromId: shift.uid,
    fromName: String(employee?.fullName || "Colaborador").slice(0, 100),
    toId: null,
    toName: null,
    note: text,
    status: SWAP_STATUS.open,
    createdAt: serverTime,
    updatedAt: serverTime,
  };
}

// Pedidos abertos de colegas que esta pessoa pode cobrir: não os próprios, não os passados
// e não em dia em que ela já está escalada.
export function swapsICanCover(swaps, employeeId, myShiftDates, today) {
  const busy = new Set(myShiftDates || []);
  return (swaps || [])
    .filter((s) => s && s.status === SWAP_STATUS.open && s.fromId !== employeeId && s.date >= today && !busy.has(s.date))
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.start).localeCompare(String(b.start)));
}

// Como a troca aparece para cada pessoa.
export function swapView(swap, employeeId) {
  if (!swap) return null;
  const mine = swap.fromId === employeeId;
  const covering = swap.toId === employeeId;
  switch (swap.status) {
    case SWAP_STATUS.open:
      return mine ? { label: "Troca pedida • esperando um colega", cls: "is-pending", canCancel: true } : null;
    case SWAP_STATUS.accepted:
      if (mine) return { label: `${swap.toName || "Um colega"} vai cobrir • esperando o RH`, cls: "is-pending", canCancel: true };
      if (covering) return { label: `Você vai cobrir ${swap.fromName || "um colega"} • esperando o RH`, cls: "is-pending", canWithdraw: true };
      return null;
    case SWAP_STATUS.approved:
      if (mine) return { label: `Troca aprovada • ${swap.toName || "colega"} vai no seu lugar`, cls: "is-confirmed" };
      if (covering) return { label: `Troca aprovada • você cobre ${swap.fromName || "um colega"}`, cls: "is-confirmed" };
      return null;
    case SWAP_STATUS.rejected:
      return mine ? { label: "Troca não aprovada pelo RH • a escala continua sua", cls: "is-declined", canReopen: true } : null;
    case SWAP_STATUS.cancelled:
      return mine ? { label: "Pedido de troca cancelado", cls: "is-declined", canReopen: true } : null;
    default:
      return null;
  }
}

// O que o RH grava ao aprovar: a escala passa para quem cobre, já confirmada.
export function approvedShiftPatch(swap, serverTime) {
  return {
    uid: swap.toId,
    responseStatus: "confirmed",
    responseAt: serverTime,
    swappedFromUid: swap.fromId,
    swapId: swap.shiftId,
    updatedAt: serverTime,
  };
}
