// Lembrete da véspera: escalado(a) para amanhã que ainda não tocou em Vou nem Não vou
// (testado em escala-lembrete.test.mjs). Não muda a escala nem a resposta: só avisa.
import { shiftDayLabel } from "./escala-aviso.mjs";
import { DEAD_TOKEN_CODES } from "./xp-aviso.mjs";
import { CLOSED_DOC, closedDatesOf } from "./escala-agenda.mjs";

// Escalas sem resposta agrupadas por colaborador (dois turnos no mesmo dia = um aviso só).
export function pendingShiftsByEmployee(shifts, date) {
  const byEmployee = new Map();
  for (const s of Array.isArray(shifts) ? shifts : []) {
    if (!s || !s.uid || s.date !== date || s.status !== "scheduled") continue;
    if ((s.responseStatus || "pending") !== "pending") continue;
    byEmployee.set(s.uid, [...(byEmployee.get(s.uid) || []), s]);
  }
  byEmployee.forEach((list) => list.sort((a, b) => (a.start || "").localeCompare(b.start || "")));
  return byEmployee;
}

export function lembreteNotice(shifts) {
  if (!Array.isArray(shifts) || !shifts.length) return null;
  const times = shifts.filter((s) => s.start && s.end).map((s) => s.start + " às " + s.end);
  const role = shifts.length === 1 && shifts[0].role ? String(shifts[0].role).slice(0, 40) : "";
  const detail = [times.join(" e "), role].filter(Boolean).join(" · ");
  return {
    title: "⏰ Você vem amanhã, " + shiftDayLabel(shifts[0].date) + "?",
    body: (detail ? detail + ". " : "") + "Toque para responder Vou ou Não vou.",
    tag: "rh-citta-escala-vespera",
    url: "./",
  };
}

// Procura as escalas do dia e envia. Falha com uma pessoa não impede o aviso das outras.
// Dia marcado como sem expediente em Reservas: ninguém é lembrado. Se essa leitura falhar, envia como antes.
export async function enviarLembretes({ db, messaging, date, arrayRemove, onError = () => {} }) {
  const config = await db.doc(CLOSED_DOC).get().catch((error) => { onError("", error); return null; });
  if (Object.hasOwn(closedDatesOf(config?.data()), date)) return { closed: true, pending: 0, withoutPush: 0, sent: 0, failed: 0, removed: 0 };
  const snap = await db.collection("shifts").where("date", "==", date).get();
  const pending = pendingShiftsByEmployee(snap.docs.map((d) => d.data()), date);
  const total = { pending: pending.size, withoutPush: 0, sent: 0, failed: 0, removed: 0 };
  for (const [uid, shifts] of pending) {
    try {
      const tokSnap = await db.doc("push_tokens/" + uid).get();
      const tokens = tokSnap.exists ? (tokSnap.data().tokens || []).filter((t) => typeof t === "string" && t) : [];
      if (!tokens.length) { total.withoutPush++; continue; }
      // TTL de 12 h: celular que só ligar depois disso não recebe um "amanhã" que já virou hoje.
      const res = await messaging.sendEachForMulticast({ tokens, data: lembreteNotice(shifts), webpush: { headers: { Urgency: "high", TTL: "43200" } } });
      total.sent += res.successCount;
      total.failed += res.failureCount;
      const dead = tokens.filter((t, i) => !res.responses[i].success && DEAD_TOKEN_CODES.includes(res.responses[i].error?.code));
      if (dead.length) {
        await tokSnap.ref.update({ tokens: arrayRemove(...dead) }).catch(() => {});
        total.removed += dead.length;
      }
    } catch (error) { total.failed++; onError(uid, error); }
  }
  return total;
}
