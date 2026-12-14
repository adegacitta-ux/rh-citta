// Testa a função da Academia contra o emulador do Firestore (porta 8080):
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node functions/academia-servidor.emulator.mjs
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { corrigirAvaliacao } from "./academia-servidor.mjs";

initializeApp({ projectId: "demo-rh-academia-fn" });
const db = getFirestore();
let ok = 0, fail = 0;
const check = (name, cond) => { if (cond) { ok++; console.log("OK ", name); } else { fail++; console.log("FALHOU", name); } };
const expectErr = async (name, p, code) => { try { await p; check(name + " (devia falhar)", false); } catch (e) { check(name, e.code === code); if (e.code !== code) console.log("   veio", e.code, e.message); } };

// limpa e semeia
for (const c of ["employees", "employee_auth_links", "academy_lessons", "academy_keys", "academy_courses", "academy_progress", "academy_results", "app_settings", "gamificationEvents", "gamificationProfiles", "pay_adjustments", "daily_payments"]) {
  const s = await db.collection(c).get(); await Promise.all(s.docs.map((d) => d.ref.delete()));
}
const Q = (i, correct) => ({ id: "q" + i, text: "P" + i, options: ["a", "b", "c", "d"], hint: "Reveja " + i });
const ids = [1, 2, 3, 4, 5, 6].map((i) => "q" + i);
await db.doc("employees/ana").set({ status: "active", fullName: "Ana" });
await db.doc("employees/cai").set({ status: "inactive", fullName: "Cai" });
await db.doc("employee_auth_links/uid-bia").set({ employeeId: "bia" });
await db.doc("employees/bia").set({ status: "active", fullName: "Bia" });
await db.doc("academy_courses/c1").set({ status: "published", title: "Vinhos" });
await db.doc("academy_lessons/l1").set({ courseId: "c1", order: 1, title: "Aula 1", xp: 50, active: true, video: { id: "Ac559iPwbEs" }, questions: [1, 2, 3, 4, 5, 6].map(Q) });
await db.doc("academy_lessons/l2").set({ courseId: "c1", order: 2, title: "Aula 2", xp: 40, active: true, video: null, questions: [1, 2, 3, 4, 5, 6].map(Q) });
await db.doc("academy_keys/l1").set({ answers: Object.fromEntries(ids.map((id) => [id, 1])) });
await db.doc("academy_keys/l2").set({ answers: Object.fromEntries(ids.map((id) => [id, 2])) });
await db.doc("app_settings/academia").set({ moneyOn: true, perLesson: 1 });
const send = (uid, lessonId, right, now = Date.now(), extra = {}) => {
  const qs = ids.slice(0, 5);
  const val = lessonId === "l1" ? 1 : 2;
  const answers = Object.fromEntries(qs.map((id, i) => [id, i < right ? val : (val + 1) % 4]));
  return corrigirAvaliacao(db, FieldValue, { uid, now, data: { lessonId, questionIds: qs, answers, startedAt: now - 60000, ...extra } });
};

await expectErr("sem login", corrigirAvaliacao(db, FieldValue, { uid: null, data: {} }), "unauthenticated");
await expectErr("inativo", send("cai", "l1", 5), "permission-denied");
await expectErr("sem boas-vindas", send("ana", "l1", 5), "failed-precondition");
await db.doc("academy_progress/ana").set({ employeeId: "ana", lessons: {}, welcomeDoneAt: 1 });
await expectErr("sem vídeo", send("ana", "l1", 5), "failed-precondition");
await db.doc("academy_progress/ana").set({ employeeId: "ana", lessons: { l1: { videoDoneAt: 1 } }, welcomeDoneAt: 1 });
await expectErr("aula 2 antes da 1", send("ana", "l2", 5), "failed-precondition");
await expectErr("pergunta inventada", corrigirAvaliacao(db, FieldValue, { uid: "ana", data: { lessonId: "l1", questionIds: ["q1", "q2", "q3", "q4", "x"], answers: { q1: 1, q2: 1, q3: 1, q4: 1, x: 1 } } }), "invalid-argument");
const t0 = Date.UTC(2026, 11, 14, 22, 0);
let r = await send("ana", "l1", 3, t0);
check("3 de 5 reprova (60%)", r.passed === false && r.scorePct === 60 && r.money === 0 && r.attemptsLeft === 2 && r.reviewHints.length === 2);
r = await send("ana", "l1", 2, t0 + 1000); r = await send("ana", "l1", 1, t0 + 2000);
check("3 erros = pausa", r.lockedUntil > t0);
await expectErr("durante a pausa", send("ana", "l1", 5, t0 + 3000), "resource-exhausted");
const t1 = t0 + 25 * 3600 * 1000;
r = await send("ana", "l1", 4, t1);
check("depois da pausa, 4 de 5 aprova", r.passed === true && r.scorePct === 80);
check("XP da aula", r.xpGiven === 50);
check("R$ 1 creditado", r.money === 1);
const pay = await db.doc("pay_adjustments/academia_ana_l1").get();
check("crédito em pay_adjustments (kind academy, R$1, dia da noite)", pay.exists && pay.data().kind === "academy" && pay.data().amount === 1 && pay.data().date === "2026-12-15");
const ev = await db.doc("gamificationEvents/ana_academy_lesson_training_l1").get();
const prof = await db.doc("gamificationProfiles/ana").get();
check("evento de XP + saldo", ev.exists && ev.data().points === 50 && prof.data().totalXp === 50 && prof.data().lastEventId === ev.id);
r = await send("ana", "l1", 5, t1 + 1000);
check("aprovada de novo não paga nem dá XP", r.alreadyPassed === true && !r.money && !r.xpGiven);
const res = (await db.doc("academy_results/ana").get()).data();
check("resultado guardado no servidor", res.lessons.l1.passedAt === t1 && res.lessons.l1.money === 1 && res.lessons.l1.attempts.length === 4);
// dia já pago -> crédito vai para o dia seguinte
await db.doc("daily_payments/2026-12-15_ana").set({ status: "paid" });
r = await send("ana", "l2", 5, t1 + 2000);
const pay2 = await db.doc("pay_adjustments/academia_ana_l2").get();
check("aula 2 depois da 1; dia pago -> crédito no dia seguinte", r.passed && pay2.data().date === "2026-12-16");
check("XP soma no saldo", (await db.doc("gamificationProfiles/ana").get()).data().totalXp === 90);
// sem retroativo: aprovação antiga (progresso do app) não paga
await db.doc("academy_progress/bia").set({ employeeId: "bia", welcomeDoneAt: 1, lessons: { l1: { videoDoneAt: 1, passedAt: 5 } } });
await db.doc("gamificationEvents/bia_academy_lesson_training_l1").set({ employeeId: "bia", eventType: "academy_lesson", points: 50 });
r = await send("uid-bia", "l1", 5, t1);
check("aprovação antiga: sem dinheiro (sem retroativo)", r.alreadyPassed === true && !(await db.doc("pay_adjustments/academia_bia_l1").get()).exists);
// recompensa desligada: XP sim, dinheiro não (login via employee_auth_links)
await db.doc("app_settings/academia").set({ moneyOn: false, perLesson: 1 });
r = await send("uid-bia", "l2", 5, t1);
check("desligada: aprova, XP, sem R$", r.passed && r.xpGiven === 40 && r.money === 0 && !(await db.doc("pay_adjustments/academia_bia_l2").get()).exists);
// aprovação "inventada" pelo celular (passedAt sem o evento de XP da época) não libera a próxima aula
await db.doc("employees/caio").set({ status: "active", fullName: "Caio" });
await db.doc("academy_progress/caio").set({ employeeId: "caio", welcomeDoneAt: 1, lessons: { l1: { videoDoneAt: 1, passedAt: 5 }, l2: { videoDoneAt: 1 } } });
try { await send("caio", "l2", 5, t1); check("passedAt inventado não libera a aula seguinte", false); } catch (e) { check("passedAt inventado não libera a aula seguinte", e.code === "failed-precondition"); }
// repetição devolve a nota gravada
r = await send("ana", "l1", 2, t1 + 5000);
check("repetição devolve a nota gravada (80%), sem XP/R$ novo", r.alreadyPassed && r.scorePct === 80 && r.correct === 4 && !r.xpGiven && !r.money && r.savedMoney === 1);
console.log(`\n${ok} ok, ${fail} falharam`);
process.exit(fail ? 1 : 0);
