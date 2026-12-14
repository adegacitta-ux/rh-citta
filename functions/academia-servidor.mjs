// Academia Città — correção da avaliação NO SERVIDOR (função academiaCorrigir).
// O celular manda só as perguntas sorteadas e as respostas. Aqui:
// 1) confere quem é a pessoa (ativa) e se já concluiu as Boas-vindas;
// 2) confere a aula (ativa, curso publicado), o vídeo, a ordem das aulas e as tentativas (3 e pausa de 24 h);
// 3) corrige com o gabarito de academy_keys (a equipe não lê);
// 4) grava a tentativa em academy_results/{pessoa} (o celular não grava ali);
// 5) se passou pela primeira vez: XP da aula (evento com id fixo) e, com a recompensa ligada,
//    R$ por aula em pay_adjustments (kind "academy", id fixo = uma vez por aula, aparece em Ganhos e no Pagar).
// Sem retroativo: quem já tinha passado antes (progresso antigo) não recebe dinheiro.
import { ACADEMY_RULES, attemptStatus, gradeAttempt, submittedRecord, joinAnswerKey, checkSubmission,
  previousPassed, rewardAmount, rewardDateKey, nextDateKey } from "./academia-prova.mjs";

export class AcademyError extends Error {
  constructor(code, message, details) { super(message); this.code = code; this.details = details; }
}

export async function corrigirAvaliacao(db, FieldValue, { uid, data, now = Date.now() }) {
  if (!uid) throw new AcademyError("unauthenticated", "Entre na sua conta.");
  const link = await db.doc(`employee_auth_links/${uid}`).get();
  const emp = link.exists && link.data().employeeId ? String(link.data().employeeId) : uid;
  const lessonId = String(data?.lessonId || "");
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(lessonId)) throw new AcademyError("invalid-argument", "Aula inválida.");

  return db.runTransaction(async (tx) => {
    const refs = {
      employee: db.doc(`employees/${emp}`), lesson: db.doc(`academy_lessons/${lessonId}`), key: db.doc(`academy_keys/${lessonId}`),
      progress: db.doc(`academy_progress/${emp}`), results: db.doc(`academy_results/${emp}`), settings: db.doc("app_settings/academia"),
    };
    const [employee, lessonSnap, keySnap, progressSnap, resultsSnap, settingsSnap] = await Promise.all(Object.values(refs).map((r) => tx.get(r)));
    if (!employee.exists || employee.data().status !== "active") throw new AcademyError("permission-denied", "Cadastro inativo.");
    if (!lessonSnap.exists || lessonSnap.data().active !== true) throw new AcademyError("not-found", "Aula indisponível.");
    const lessonData = { id: lessonId, ...lessonSnap.data() };
    const courseSnap = await tx.get(db.doc(`academy_courses/${lessonData.courseId}`));
    if (!courseSnap.exists || courseSnap.data().status !== "published") throw new AcademyError("not-found", "Curso indisponível.");
    if (!keySnap.exists) throw new AcademyError("failed-precondition", "Gabarito ainda não preparado pelo RH.");
    const lesson = joinAnswerKey(lessonData, keySnap.data());

    const progress = progressSnap.exists ? progressSnap.data() : {};
    const results = resultsSnap.exists ? resultsSnap.data() : {};
    if (!(Number(progress.welcomeDoneAt) > 0)) throw new AcademyError("failed-precondition", "Conclua as Boas-vindas primeiro.");
    const legacy = progress.lessons || {};
    const done = results.lessons || {};
    // Aprovação antiga (do tempo em que o app corrigia) só vale se tem o evento de XP daquela época:
    // a pessoa ainda grava o próprio academy_progress, então passedAt sozinho não é confiável.
    // Esses eventos só a função cria hoje (regras).
    const legacyIds = Object.keys(legacy).filter((id) => legacy[id]?.passedAt && !done[id]?.passedAt && /^[A-Za-z0-9_-]{1,80}$/.test(id)).slice(0, 50);
    const legacyEvents = await Promise.all(legacyIds.map((id) => tx.get(db.doc(`gamificationEvents/${emp}_academy_lesson_training_${id}`))));
    const legacyOk = new Set(legacyIds.filter((id, i) => legacyEvents[i].exists));
    const isPassed = (id) => !!done[id]?.passedAt || legacyOk.has(id);
    if (lesson.video?.id && !legacy[lessonId]?.videoDoneAt) throw new AcademyError("failed-precondition", "Assista ao vídeo primeiro.");

    const courseLessons = (await tx.get(db.collection("academy_lessons").where("courseId", "==", lessonData.courseId))).docs
      .map((d) => ({ id: d.id, ...d.data() })).filter((l) => l.active === true);
    if (!previousPassed(courseLessons, lessonId, isPassed)) throw new AcademyError("failed-precondition", "Faça as aulas anteriores primeiro.");

    const cur = done[lessonId] || {};
    const attempts = cur.attempts || [];
    if (isPassed(lessonId)) {
      // Repetição (resposta perdida, outro aparelho): devolve o que já foi gravado, sem dar nada de novo.
      const last = [...attempts].reverse().find((x) => x.passed) || null;
      return { alreadyPassed: true, passed: true, total: last?.questionIds?.length ?? null,
        correct: last ? Math.round((last.scorePct * (last.questionIds?.length || 0)) / 100) : null, scorePct: last?.scorePct ?? null,
        reviewHints: [], xpGiven: 0, money: 0, moneyDate: null, savedXp: cur.xp || 0, savedMoney: cur.money || 0, attemptsLeft: 0, lockedUntil: null, record: last };
    }
    const status = attemptStatus(attempts, now);
    if (status.lockedUntil) throw new AcademyError("resource-exhausted", "Tentativas esgotadas.", { lockedUntil: status.lockedUntil });

    const sub = checkSubmission(lesson, data, now);
    if (sub.error) throw new AcademyError("invalid-argument", "Avaliação incompleta.");
    const grade = gradeAttempt(lesson, sub.attempt);
    const record = submittedRecord(sub.attempt, grade, now);
    const entry = { ...cur, attempts: [...attempts, record].slice(-ACADEMY_RULES.keepAttempts) };
    let xpGiven = 0, money = 0, moneyDate = null;

    if (grade.passed) {
      entry.passedAt = now;
      entry.xp = lesson.xp || 0;
      // XP: evento com id fixo (no máximo uma vez por aula) + saldo da capivara.
      const evId = `${emp}_academy_lesson_training_${lessonId}`;
      const evRef = db.doc(`gamificationEvents/${evId}`), profRef = db.doc(`gamificationProfiles/${emp}`);
      const [ev, prof] = await Promise.all([tx.get(evRef), tx.get(profRef)]);
      // Dinheiro: só com a recompensa ligada, uma vez por aula.
      const amount = rewardAmount(settingsSnap.exists ? settingsSnap.data() : null);
      const payRef = db.doc(`pay_adjustments/academia_${emp}_${lessonId}`);
      let pay = null, dateKey = rewardDateKey(now), paidDay = null;
      if (amount > 0) {
        pay = await tx.get(payRef);
        paidDay = await tx.get(db.doc(`daily_payments/${dateKey}_${emp}`));
      }
      if (!ev.exists && entry.xp >= 1 && entry.xp <= 100) {
        const prev = prof.exists ? Number(prof.data().totalXp) || 0 : 0;
        tx.set(evRef, { employeeId: emp, eventType: "academy_lesson", sourceType: "training", sourceId: lessonId, points: entry.xp,
          reason: ("Academia: " + (lesson.title || "")).slice(0, 100), createdAt: FieldValue.serverTimestamp(), createdBy: uid,
          validatedBy: "academiaCorrigir", idempotencyKey: evId, status: "active" });
        tx.set(profRef, { employeeId: emp, totalXp: prev + entry.xp, lastEventId: evId, updatedAt: FieldValue.serverTimestamp() });
        xpGiven = entry.xp;
      }
      if (amount > 0 && !pay.exists) {
        // Dia já pago? O crédito vai para o dia seguinte (não mexe em pagamento fechado).
        if (paidDay.exists && paidDay.data().status === "paid") dateKey = nextDateKey(dateKey);
        tx.set(payRef, { date: dateKey, employeeId: emp, employeeName: String(employee.data().fullName || "").slice(0, 120), kind: "academy", amount,
          note: ("Academia: " + (lesson.title || "")).slice(0, 80), createdAt: FieldValue.serverTimestamp(), createdBy: "academiaCorrigir" });
        entry.money = amount; entry.moneyDate = dateKey;
        money = amount; moneyDate = dateKey;
      }
    }
    tx.set(refs.results, { employeeId: emp, lessons: { ...done, [lessonId]: entry }, updatedAt: FieldValue.serverTimestamp() });
    const after = attemptStatus(entry.attempts, now);
    return { passed: grade.passed, correct: grade.correct, total: grade.total, scorePct: grade.scorePct, reviewHints: grade.reviewHints,
      xpGiven, money, moneyDate, attemptsLeft: after.attemptsLeft, lockedUntil: after.lockedUntil, record };
  });
}
