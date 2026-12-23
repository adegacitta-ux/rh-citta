// Dupla do chefão da semana — convite, prazo e golpe em dupla, tudo no servidor.
// { action: "colegas" }              quem dá para chamar (só nome curto; quem já tem dupla aparece ocupado);
// { action: "convidar", colega }     vale 24 h, uma vez por dia por colega;
// { action: "aceitar" | "recusar" | "cancelar" }
// O estado fica em academy_phases/{pessoa}.duo dos DOIS, gravado na mesma transação. A pessoa só lê o dela.
// Recusar não tem consequência. Nada aqui mexe em XP, dinheiro ou ponto.
import { AcademyError } from "./academia-servidor.mjs";
import { DUO, battleDay, bossWeek, duoBusy, duoState, duoUntil, shortName } from "./chefao-regras.mjs";

const ID = /^[A-Za-z0-9_-]{1,80}$/;
const phasesOf = (db, emp) => db.doc(`academy_phases/${emp}`);
const deny = (message, reason) => new AcademyError("failed-precondition", message, { reason });
const nameOf = (snap) => shortName(snap.data()?.fullName);
const save = (tx, FieldValue, db, emp, duo, more = {}) => tx.set(phasesOf(db, emp), { employeeId: emp, duo, ...more, updatedAt: FieldValue.serverTimestamp() }, { merge: true });

export const DUO_ACTIONS = ["colegas", "convidar", "aceitar", "recusar", "cancelar"];

export async function duplaChefao(db, FieldValue, { emp, data, now, notify = async () => {} }) {
  if (data.action === "colegas") return colegas(db, emp, now);
  if (data.action === "convidar") return convidar(db, FieldValue, { emp, other: String(data.colega || ""), now, notify });
  return responderConvite(db, FieldValue, { emp, action: data.action, now, notify });
}

// Só quem já usa o app: os outros não veriam o convite.
async function colegas(db, emp, now) {
  const people = (await db.collection("employees").where("status", "==", "active").get()).docs.filter((d) => d.id !== emp);
  if (!people.length) return { colegas: [] };
  const read = (path) => db.getAll(...people.map((d) => db.doc(`${path}/${d.id}`)));
  const [phases, progress, profiles] = await Promise.all([read("academy_phases"), read("academy_progress"), read("gamificationProfiles")]);
  return { colegas: people.map((d, i) => ({ id: d.id, name: nameOf(d), busy: duoBusy(phases[i].data()?.duo, now), uses: progress[i].exists || profiles[i].exists }))
    .filter((c) => c.uses).map(({ uses, ...c }) => c).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) };
}

async function convidar(db, FieldValue, { emp, other, now, notify }) {
  if (!ID.test(other) || other === emp) throw new AcademyError("invalid-argument", "Escolha um colega.");
  const week = bossWeek(now), day = battleDay(now);
  const duo = await db.runTransaction(async (tx) => {
    const [me, you, mine, theirs, boss] = await Promise.all([tx.get(db.doc(`employees/${emp}`)), tx.get(db.doc(`employees/${other}`)),
      tx.get(phasesOf(db, emp)), tx.get(phasesOf(db, other)), tx.get(db.doc(`academy_boss/${week}`))]);
    if (you.data()?.status !== "active") throw new AcademyError("invalid-argument", "Escolha um colega.");
    if (boss.data()?.defeatedAt) throw deny("O chefão desta semana já foi derrotado.", "derrotado");
    if (duoBusy(mine.data()?.duo, now)) throw deny("Você já tem uma dupla ou um convite nesta semana.", "ocupado");
    if (duoBusy(theirs.data()?.duo, now)) throw deny(`${nameOf(you)} já tem uma dupla ou um convite. Chame outra pessoa.`, "ocupado");
    if (mine.data()?.duoAsked?.[other] === day) throw deny(`Você já chamou ${nameOf(you)} hoje. Tente amanhã.`, "repetido");
    const base = { id: `${week}_${emp}_${now}`, status: "convite", week, until: duoUntil(week, now, DUO.inviteHours), mine: null, theirs: null, total: null };
    const sent = { ...base, role: "de", with: other, withName: nameOf(you) };
    save(tx, FieldValue, db, emp, sent, { duoAsked: { [other]: day } });
    save(tx, FieldValue, db, other, { ...base, role: "para", with: emp, withName: nameOf(me) });
    return { sent, from: nameOf(me) };
  });
  await notify(other, { title: `⚔️ ${duo.from} chamou você!`, body: "Enfrentem juntos o chefão da semana. Toque para responder na Academia." });
  return { duo: duo.sent };
}

async function responderConvite(db, FieldValue, { emp, action, now, notify }) {
  const out = await db.runTransaction(async (tx) => {
    const mine = (await tx.get(phasesOf(db, emp))).data()?.duo, state = duoState(mine, now);
    if (state !== (action === "cancelar" ? "enviado" : "recebido")) throw deny("Esse convite não vale mais.", "convite");
    const week = mine.week;
    const [pair, boss] = await Promise.all([tx.get(phasesOf(db, mine.with)), tx.get(db.doc(`academy_boss/${week}`))]);
    const theirs = pair.data()?.duo?.id === mine.id ? pair.data().duo : null;
    if (action === "aceitar") {
      if (!theirs) throw deny("Esse convite não vale mais.", "convite");
      if (boss.data()?.defeatedAt) throw deny("O chefão desta semana já foi derrotado.", "derrotado");
      const go = { status: "ativa", until: duoUntil(week, now) };
      save(tx, FieldValue, db, emp, { ...mine, ...go });
      save(tx, FieldValue, db, mine.with, { ...theirs, ...go });
      return { duo: { ...mine, ...go }, tell: mine.with, name: theirs.withName };
    }
    save(tx, FieldValue, db, emp, FieldValue.delete());
    if (theirs) save(tx, FieldValue, db, mine.with, action === "recusar" ? { ...theirs, status: "recusado" } : FieldValue.delete());
    return { duo: null };
  });
  if (out.tell) await notify(out.tell, { title: `🤝 ${out.name} aceitou!`, body: "A dupla está formada. Cada um faz a sua batalha antes do prazo acabar." });
  return { duo: out.duo };
}

/** Parte de quem acabou de lutar. Lê dentro da transação da batalha e devolve o que gravar (ou null). */
export async function parteDaDupla(db, tx, { emp, damage, now }) {
  if (!(damage > 0)) return null; // sem nenhum acerto não conta
  const mine = (await tx.get(phasesOf(db, emp))).data()?.duo;
  if (duoState(mine, now) !== "ativa" || mine.mine != null) return null;
  const [pair, fight] = await Promise.all([tx.get(phasesOf(db, mine.with)), tx.get(db.doc(`academy_battles/${mine.with}`))]);
  const theirs = pair.data()?.duo?.id === mine.id ? pair.data().duo : null;
  if (!theirs) return null;
  const complete = theirs.mine != null, total = complete ? damage + theirs.mine : null, status = complete ? "feita" : "ativa";
  return {
    name: mine.withName, complete, total, gear: fight.data()?.gear || {}, tell: mine.with, me: theirs.withName,
    write(FieldValue, extra) { // extra: o que o golpe em dupla tirou de verdade
      const total = complete ? extra : null;
      save(tx, FieldValue, db, emp, { ...mine, status, total, mine: damage });
      save(tx, FieldValue, db, mine.with, { ...theirs, status, total, theirs: damage });
    },
  };
}
/** A força do colega entra na conta? (só para fase em que falta pouco) */
export async function forcaDoColega(db, duo) {
  const p = await db.doc(`gamificationProfiles/${duo.with}`).get();
  return Number(p.data()?.totalXp) || 0;
}
