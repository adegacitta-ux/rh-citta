// XP turbinado: a pessoa venceu um treino, então tarefas e aulas feitas nas 48 horas seguintes valem 20% a mais.
// Roda quando nasce um evento de XP. O bônus é um evento próprio (id fixo: no máximo um por evento), somado ao saldo.
// Vale a hora em que a TAREFA FOI FEITA, não a hora em que o RH aprovou.
// O bônus entra em xpAwarded da tarefa: se o RH corrigir depois, o desconto normal já devolve tudo.
import { BOOST, boostPoints, boostedAt } from "./chefao-regras.mjs";

const toMs = (v) => (v?.toMillis ? v.toMillis() : Number(v) || 0);

export async function aplicarXpTurbinado(db, FieldValue, { eventId, event }) {
  const points = boostPoints(event), emp = event?.employeeId;
  if (!points || !emp) return { status: "ignorado" };
  const phasesRef = db.doc(`academy_phases/${emp}`);
  if (!(await phasesRef.get()).data()?.boosts?.length) return { status: "sem-treino" };
  const isTask = event.eventType === "task_completed";
  const id = `${emp}_training_bonus_${eventId}`;
  const bonusRef = db.doc(`gamificationEvents/${id}`), profileRef = db.doc(`gamificationProfiles/${emp}`);
  const itemRef = isTask ? db.doc(`checklist_items/${event.sourceId}`) : null;
  return db.runTransaction(async (tx) => {
    const [bonus, profile, phases, item] = await Promise.all([tx.get(bonusRef), tx.get(profileRef), tx.get(phasesRef), itemRef ? tx.get(itemRef) : null]);
    if (bonus.exists) return { status: "ja-somado" };
    const task = item?.exists ? item.data() : null;
    if (isTask && task?.status !== "confirmed") return { status: "tarefa-mudou" };
    if (!boostedAt(phases.data()?.boosts, toMs(isTask ? task.doneAt : event.createdAt))) return { status: "fora-do-prazo" };
    tx.set(bonusRef, { employeeId: emp, eventType: "training_bonus", sourceType: "training", sourceId: eventId, points,
      reason: `XP turbinado (+${BOOST.percent}%): ${event.reason || "Tarefa"}`.slice(0, 100), createdAt: FieldValue.serverTimestamp(),
      createdBy: "sistema", validatedBy: null, idempotencyKey: id, status: "active" });
    tx.set(profileRef, { employeeId: emp, totalXp: (Number(profile.data()?.totalXp) || 0) + points, lastEventId: id, updatedAt: FieldValue.serverTimestamp() });
    if (isTask) tx.update(itemRef, { xpAwarded: (Number(task.xpAwarded) || 0) + points });
    return { status: "somado", points };
  });
}
