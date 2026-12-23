// Chefão da semana — batalha NO SERVIDOR (função chefaoBatalha). O celular só mostra.
// { action: "iniciar" }                       sorteia 5 perguntas das aulas que a pessoa JÁ passou e abre a batalha do dia;
// { action: "responder", index, answer }      confere a resposta, aplica o golpe e desce a vida do chefão da equipe.
// Com lessonId, "iniciar" abre a fase daquela aula no mapa: perguntas só dela, contra um capanga com vida
// própria, quantas vezes a pessoa quiser. "responder" com fase: true responde essa batalha.
// Com treino: true, "iniciar" abre um treino de 3 perguntas contra um monstrinho; vencer liga o XP turbinado por 48 h.
// Convite, prazo e golpe em dupla: chefao-dupla.mjs.
// Por que só aulas já aprovadas: aqui a pessoa fica sabendo na hora se acertou, e isso não pode virar
// um jeito de descobrir o gabarito da avaliação que ainda vale XP e R$.
// Grava só academy_boss/{semana} (a equipe lê), academy_phases/{pessoa} (fases conquistadas e períodos de XP turbinado; a pessoa lê) e
// academy_battles/{pessoa}, {pessoa}_fase e {pessoa}_treino (ninguém lê: têm as respostas).
// O XP total é lido como força (soma no golpe e abre as fases). Não grava XP nem encosta em dinheiro, ponto nem no progresso das aulas.
import { DUO_ACTIONS, duplaChefao, forcaDoColega, parteDaDupla } from "./chefao-dupla.mjs";
import { AcademyError } from "./academia-servidor.mjs";
import { joinAnswerKey } from "./academia-prova.mjs";
import { HARD_QUESTIONS, hardCount } from "./chefao-perguntas.mjs";
import { gearFor } from "./capivara-pecas.mjs";
import { BOSS_RULES, addBoost, applyAnswer, battleDay, bossWeek, duoHelps, forceNeeded, forceOf, newBoss, newPhaseFoe, newTrainingFoe, powerBonus, previousWeek } from "./chefao-regras.mjs";

const ID = /^[A-Za-z0-9_-]{1,80}$/;
function pickSome(list, n, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}
// Chefão da semana: perguntas das aulas. Fases: a dificuldade sobe pelo mapa, da mais fácil para a mais difícil.
function pickQuestions(bank, phase, number, rng) {
  const total = BOSS_RULES.questions, hard = phase === null ? [] : pickSome(HARD_QUESTIONS[phase] || [], hardCount(number), rng);
  return [...pickSome(bank, total - hard.length, rng), ...hard];
}
async function whoIs(db, uid) {
  if (!uid) throw new AcademyError("unauthenticated", "Entre na sua conta.");
  const link = await db.doc(`employee_auth_links/${uid}`).get();
  const emp = link.exists && link.data().employeeId ? String(link.data().employeeId) : uid;
  const employee = await db.doc(`employees/${emp}`).get();
  if (!employee.exists || employee.data().status !== "active") throw new AcademyError("permission-denied", "Cadastro inativo.");
  return emp;
}
const publicFoe = (b) => ({ ...(b.training ? { training: true } : { phase: b.phase }), name: b.name, tint: b.tint, level: b.level, hp: b.hp, maxHp: b.maxHp, defeated: !!b.defeatedAt });
const publicBoss = (b) => ({ week: b.week, bossId: b.bossId, level: b.level, hp: b.hp, maxHp: b.maxHp, fighters: b.fighters || 0, defeated: !!b.defeatedAt });
const publicBattle = (b) => ({
  index: b.index, total: b.total, energy: b.energy, shield: !!b.shield, damage: b.damage, over: !!b.over, gear: b.gear,
  questions: b.questions.map(({ id, text, options }) => ({ id, text, options })),
});

// Aulas aprovadas: resultado do servidor ou aprovação antiga com o evento de XP da época (mesma regra de academia-servidor).
async function passedLessons(db, emp) {
  const [results, progress] = await Promise.all([db.doc(`academy_results/${emp}`).get(), db.doc(`academy_progress/${emp}`).get()]);
  const done = results.exists ? results.data().lessons || {} : {};
  const legacy = progress.exists ? progress.data().lessons || {} : {};
  const passed = Object.keys(done).filter((id) => done[id]?.passedAt);
  const old = Object.keys(legacy).filter((id) => ID.test(id) && legacy[id]?.passedAt && !done[id]?.passedAt).slice(0, 50);
  const events = await Promise.all(old.map((id) => db.doc(`gamificationEvents/${emp}_academy_lesson_training_${id}`).get()));
  return new Set([...passed, ...old.filter((id, i) => events[i].exists)]);
}
async function clockedIn(db, emp) {
  const lock = await db.doc(`time_entry_locks/${emp}`).get();
  const entryId = lock.exists ? String(lock.data().openEntryId || "") : "";
  if (!entryId) return false;
  const entry = await db.doc(`time_entries/${entryId}`).get();
  return entry.exists && entry.data().exitAt == null;
}

export async function batalhaChefao(db, FieldValue, { uid, data, now = Date.now(), rng = Math.random, notify }) {
  const emp = await whoIs(db, uid);
  if (data?.action === "iniciar") return iniciar(db, FieldValue, { emp, now, rng, lessonId: data.lessonId, training: data.treino === true });
  if (data?.action === "responder") return (data.fase === true || data.treino === true ? responderSolo : responder)(db, FieldValue, { emp, now, notify, training: data.treino === true, ...checkAnswer(data) });
  if (DUO_ACTIONS.includes(data?.action)) return duplaChefao(db, FieldValue, { emp, data, now, notify });
  throw new AcademyError("invalid-argument", "Ação inválida.");
}

function checkAnswer({ index, answer }) {
  if (!Number.isInteger(index) || index < 0 || !Number.isInteger(answer) || answer < 0 || answer > 3) throw new AcademyError("invalid-argument", "Resposta inválida.");
  return { index, answer };
}

async function iniciar(db, FieldValue, { emp, now, rng, lessonId, training }) {
  const phase = training || lessonId == null ? null : String(lessonId);
  if (phase !== null && !ID.test(phase)) throw new AcademyError("invalid-argument", "Fase inválida.");
  const week = bossWeek(now), day = battleDay(now);
  const bossRef = db.doc(`academy_boss/${week}`), battleRef = db.doc(`academy_battles/${emp}`);
  if (await clockedIn(db, emp)) throw new AcademyError("failed-precondition", "Seu ponto está aberto. A batalha fica para depois do serviço.", { reason: "ponto" });

  const [profile, passed, courseSnap, lessonSnap] = await Promise.all([
    db.doc(`gamificationProfiles/${emp}`).get(),
    passedLessons(db, emp),
    db.collection("academy_courses").where("status", "==", "published").get(),
    db.collection("academy_lessons").where("active", "==", true).get(),
  ]);
  const force = forceOf(profile.exists ? profile.data().totalXp : 0);
  const lessons = lessonSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const courses = courseSnap.docs.map((d) => ({ id: d.id, lessons: lessons.filter((l) => l.courseId === d.id) }));
  const mine = courses.flatMap((c) => c.lessons).filter((l) => passed.has(l.id) && (phase === null || l.id === phase));
  const keys = await Promise.all(mine.map((l) => db.doc(`academy_keys/${l.id}`).get()));
  const bank = mine.flatMap((l, i) => joinAnswerKey(l, keys[i].exists ? keys[i].data() : null).questions)
    .filter((q) => Array.isArray(q.options) && q.options.length === 4 && q.correct >= 0 && q.correct <= 3);
  if (bank.length < BOSS_RULES.questions) throw new AcademyError("failed-precondition", phase === null ? "Passe na primeira aula da Academia para entrar na batalha." : "Conclua a aula para abrir esta fase.", { reason: "aula" });
  const gear = gearFor({ lessons: Object.fromEntries([...passed].map((id) => [id, { passedAt: 1 }])) }, courses);
  // Força da fase. Quem já entrou nela uma vez continua entrando, mesmo que perca XP depois.
  let number = 0;
  const phasesRef = db.doc(`academy_phases/${emp}`);
  if (phase !== null) {
    number = 1 + courses.find((c) => c.id === mine[0].courseId).lessons.slice().sort((a, b) => (a.order || 0) - (b.order || 0)).findIndex((l) => l.id === phase);
    const need = forceNeeded(number), phases = await phasesRef.get(), mineNow = phases.exists ? phases.data() : {};
    if (!mineNow.opened?.[phase] && !mineNow.cleared?.[phase]) {
      const together = duoHelps(mineNow.duo, need, force, now) ? force + await forcaDoColega(db, mineNow.duo) : force;
      if (together < need && together > force) throw new AcademyError("failed-precondition", "Mesmo juntando as forças, ainda não dá para este capanga. Junte mais XP e volte.", { reason: "forca", force, need });
      if (together < need) throw new AcademyError("failed-precondition", `Sua capivara ainda não tem força para este capanga. Faltam ${need - force} XP.`, { reason: "forca", force, need });
      await phasesRef.set({ employeeId: emp, opened: { [phase]: now }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    }
  }
  const questions = (training ? pickSome(bank, BOSS_RULES.trainQuestions, rng) : pickQuestions(bank, phase, number, rng)).map((q) => ({ id: String(q.id), text: q.text, options: q.options, correct: q.correct, hint: q.hint || "" }));
  const fresh = { employeeId: emp, week, day, questions, index: 0, total: questions.length, energy: BOSS_RULES.energy, streak: 0, damage: 0, over: false, power: powerBonus(force),
    shield: !!gear.escudo, gear, turns: [] };
  if (phase !== null || training) {
    const ref = db.doc(`academy_battles/${emp}_${training ? "treino" : "fase"}`);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref), old = snap.exists ? snap.data() : null;
      if (old && !old.over && old.day === day && (training || old.foe.phase === phase)) return { boss: publicFoe(old.foe), battle: publicBattle(old), resumed: true };
      const battle = { ...fresh, foe: training ? newTrainingFoe(fresh.power, rng) : newPhaseFoe(phase, number) };
      tx.set(ref, { ...battle, updatedAt: FieldValue.serverTimestamp() });
      return { boss: publicFoe(battle.foe), battle: publicBattle(battle), resumed: false };
    });
  }
  // Vida do chefão conforme quantas pessoas já passaram em alguma aula (só conta quando ele nasce).
  const needBoss = !(await bossRef.get()).exists;
  const fighters = needBoss ? (await db.collection("academy_results").get()).docs.filter((d) => Object.values(d.data().lessons || {}).some((l) => l?.passedAt)).length : 0;

  return db.runTransaction(async (tx) => {
    const [bossSnap, battleSnap, prevSnap] = await Promise.all([tx.get(bossRef), tx.get(battleRef), tx.get(db.doc(`academy_boss/${previousWeek(week)}`))]);
    const boss = bossSnap.exists ? bossSnap.data() : newBoss({ week, previous: prevSnap.exists ? prevSnap.data() : null, fighters: Math.max(1, fighters) });
    if (boss.defeatedAt) throw new AcademyError("failed-precondition", "O chefão desta semana já foi derrotado.", { reason: "derrotado" });
    const old = battleSnap.exists ? battleSnap.data() : null;
    if (old && old.day === day) {
      // Fechou o app no meio: continua de onde parou, com as mesmas perguntas.
      if (!old.over) return { boss: publicBoss(boss), battle: publicBattle(old), resumed: true };
      throw new AcademyError("resource-exhausted", "Você já lutou hoje. Amanhã tem mais!", { reason: "hoje" });
    }
    const battle = { ...fresh, counted: false };
    if (!bossSnap.exists) tx.set(bossRef, { ...boss, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    tx.set(battleRef, { ...battle, updatedAt: FieldValue.serverTimestamp() });
    return { boss: publicBoss(boss), battle: publicBattle(battle), resumed: false };
  });
}

const isOver = () => new AcademyError("failed-precondition", "Essa batalha já acabou.", { reason: "acabou" });
// Uma resposta contra um inimigo (chefão ou capanga): o último golpe tira só a vida que resta.
function strike(cur, foe, index, answer, now) {
  const q = cur.questions[index];
  const { battle, turn } = applyAnswer(cur, answer === q.correct);
  const dealt = Math.min(turn.damage, foe.hp);
  battle.damage += dealt - turn.damage;
  turn.damage = dealt;
  foe.hp -= dealt;
  if (foe.hp <= 0) { foe.defeatedAt = now; battle.over = true; turn.final = true; }
  if (!turn.right) turn.hint = q.hint; // só a dica; a certa não é revelada
  battle.turns = [...cur.turns, turn];
  return { battle, turn };
}

// Fase do mapa ou treino: inimigo só da pessoa.
async function responderSolo(db, FieldValue, { emp, now, index, answer, training }) {
  const ref = db.doc(`academy_battles/${emp}_${training ? "treino" : "fase"}`), phasesRef = db.doc(`academy_phases/${emp}`);
  return db.runTransaction(async (tx) => {
    const [snap, phasesSnap] = await Promise.all([tx.get(ref), tx.get(phasesRef)]);
    const cur = snap.exists ? snap.data() : null;
    if (!cur) throw isOver();
    if (index < cur.index) return { turn: cur.turns[index], boss: publicFoe(cur.foe), battle: publicBattle(cur) };
    if (cur.over || index !== cur.index) throw isOver();
    const foe = { ...cur.foe };
    const { battle, turn } = strike(cur, foe, index, answer, now);
    battle.foe = foe;
    if (turn.final) {
      // trained: semanas com treino vencido, para a ofensiva (ofensiva.mjs); boosts só guarda os últimos períodos.
      if (training) tx.set(phasesRef, { employeeId: emp, trained: { [bossWeek(now)]: now }, boosts: addBoost(phasesSnap.exists ? phasesSnap.data().boosts : [], now), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      const cleared = phasesSnap.exists ? phasesSnap.data().cleared || {} : {};
      if (!training && !cleared[foe.phase]) tx.set(phasesRef, { employeeId: emp, cleared: { [foe.phase]: now }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    }
    tx.set(ref, { ...battle, updatedAt: FieldValue.serverTimestamp() });
    return { turn, boss: publicFoe(foe), battle: publicBattle(battle) };
  });
}

async function responder(db, FieldValue, { emp, now, index, answer, notify = async () => {} }) {
  const week = bossWeek(now);
  let tell = null;
  const out = await db.runTransaction(async (tx) => {
    tell = null;
    const battleRef = db.doc(`academy_battles/${emp}`), bossRef = db.doc(`academy_boss/${week}`);
    const [battleSnap, bossSnap] = await Promise.all([tx.get(battleRef), tx.get(bossRef)]);
    const cur = battleSnap.exists ? battleSnap.data() : null;
    if (!cur || cur.week !== week || !bossSnap.exists) throw isOver();
    const boss = bossSnap.data();
    // Internet caiu e o celular mandou de novo: devolve o golpe já dado, sem bater duas vezes.
    if (index < cur.index) return { turn: cur.turns[index], boss: publicBoss(boss), battle: publicBattle(cur) };
    if (cur.over || index !== cur.index) throw isOver();
    if (boss.defeatedAt) {
      tx.update(battleRef, { over: true, updatedAt: FieldValue.serverTimestamp() });
      return { turn: null, boss: publicBoss(boss), battle: publicBattle({ ...cur, over: true }) };
    }
    const { battle, turn } = strike(cur, boss, index, answer, now);
    const duo = battle.over ? await parteDaDupla(db, tx, { emp, damage: battle.damage, now }) : null;
    if (duo) {
      const extra = duo.complete ? Math.min(duo.total, boss.hp) : 0;
      boss.hp -= extra;
      if (boss.hp <= 0 && !boss.defeatedAt) boss.defeatedAt = now;
      turn.duo = { name: duo.name, complete: duo.complete, damage: extra, gear: duo.gear };
      duo.write(FieldValue, extra);
      tell = duo;
    }
    if (turn.damage || turn.duo) {
      if (!battle.counted) {
        battle.counted = true; boss.fighters = (boss.fighters || 0) + 1;
        // Pragário: quem acertou o chefão nesta semana ajudou a equipe.
        tx.set(db.doc(`academy_phases/${emp}`), { employeeId: emp, helped: { [week]: boss.bossId }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      }
      tx.update(bossRef, { hp: boss.hp, fighters: boss.fighters, defeatedAt: boss.defeatedAt || null, updatedAt: FieldValue.serverTimestamp() });
    }
    tx.set(battleRef, { ...battle, updatedAt: FieldValue.serverTimestamp() });
    return { turn, boss: publicBoss(boss), battle: publicBattle(battle) };
  });
  if (tell) await notify(tell.tell, tell.complete ? { title: "💥 Golpe em dupla!", body: `${tell.me} fechou a dupla com você. Veja a vida do chefão na Academia.` }
    : { title: `⚔️ ${tell.me} já lutou. Agora é você!`, body: "Faça a sua batalha antes do prazo acabar para soltar o golpe em dupla." });
  return out;
}
