// Regras da Academia Città (academy_progress + XP de aula aprovada).
// Roda no emulador (fora do `node --test`):
//   node tests/academia-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, deleteDoc, collection, serverTimestamp, writeBatch, runTransaction } from "firebase/firestore";
import { readFileSync } from "node:fs";

const env = await initializeTestEnvironment({
  projectId: "demo-rh-academia",
  firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 },
});
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/admin"), { active: true });
  await setDoc(doc(db, "employees/ana"), { uid: "ana", status: "active", email: "a@x.com" });
  await setDoc(doc(db, "employees/bia"), { uid: "bia", status: "active", email: "b@x.com" });
  await setDoc(doc(db, "employees/cai"), { uid: "cai", status: "inactive", email: "c@x.com" });
  await setDoc(doc(db, "academy_progress/bia"), { employeeId: "bia", lessons: {}, updatedAt: new Date() });
});
const admin = env.authenticatedContext("admin").firestore();
const ana = env.authenticatedContext("ana", { email: "a@x.com", email_verified: true }).firestore();
const cai = env.authenticatedContext("cai", { email: "c@x.com", email_verified: true }).firestore();
let ok = 0, fail = 0;
async function check(name, p) { try { await p; ok++; console.log("OK ", name); } catch (e) { fail++; console.log("FALHOU", name, e?.message || e); } }

const prog = (lessons, extra = {}) => ({ employeeId: "ana", lessons, updatedAt: serverTimestamp(), ...extra });
const passed = (xp = 50) => ({ passedAt: 1765720000000, xp, attempts: [{ startedAt: 1, submittedAt: 2, questionIds: ["q-t1"], answers: { "q-t1": "b" }, scorePct: 100, passed: true }] });
const ev = (lessonId, points, extra = {}) => ({ employeeId: "ana", eventType: "academy_lesson", sourceType: "training", sourceId: lessonId, points, reason: "Academia: aula", createdAt: serverTimestamp(), createdBy: "ana", validatedBy: null, idempotencyKey: "ana_academy_lesson_training_" + lessonId, status: "active", ...extra });
async function award(db, lessonId, points, { prev = 0, lessons, id, evExtra = {}, who = "ana" } = {}) {
  const evId = id || who + "_academy_lesson_training_" + lessonId;
  const b = writeBatch(db);
  b.set(doc(db, "academy_progress/" + who), { employeeId: who, lessons: lessons || { [lessonId]: passed(points) }, updatedAt: serverTimestamp() });
  b.set(doc(db, "gamificationEvents/" + evId), { ...ev(lessonId, points, { employeeId: who, createdBy: who, idempotencyKey: evId }), ...evExtra });
  b.set(doc(db, "gamificationProfiles/" + who), { employeeId: who, totalXp: prev + points, lastEventId: evId, updatedAt: serverTimestamp() });
  await b.commit();
}

// Progresso
await check("colaborador lê o próprio progresso (ainda inexistente)", assertSucceeds(getDoc(doc(ana, "academy_progress/ana"))));
await check("colaborador NÃO lê progresso de outra pessoa", assertFails(getDoc(doc(ana, "academy_progress/bia"))));
await check("colaborador NÃO lista progresso", assertFails(getDocs(collection(ana, "academy_progress"))));
await check("NÃO grava progresso de outra pessoa", assertFails(setDoc(doc(ana, "academy_progress/bia"), prog({}, { employeeId: "bia" }))));
await check("NÃO grava aula que não existe", assertFails(setDoc(doc(ana, "academy_progress/ana"), prog({ "aula-falsa": {} }))));
await check("NÃO grava campo extra", assertFails(setDoc(doc(ana, "academy_progress/ana"), prog({}, { totalXp: 999 }))));
await check("NÃO grava data escolhida pelo celular", assertFails(setDoc(doc(ana, "academy_progress/ana"), prog({}, { updatedAt: new Date("2020-01-01") }))));
await check("inativo NÃO grava progresso", assertFails(setDoc(doc(cai, "academy_progress/cai"), { employeeId: "cai", lessons: {}, updatedAt: serverTimestamp() })));
await check("colaborador grava vídeo assistido", assertSucceeds(setDoc(doc(ana, "academy_progress/ana"), prog({ "aula-tipos": { videoDoneAt: 1, videoMode: "player" } }))));
await check("colaborador grava tentativa reprovada (sem XP)", assertSucceeds(setDoc(doc(ana, "academy_progress/ana"), prog({ "aula-tipos": { videoDoneAt: 1, attempts: [{ startedAt: 1, submittedAt: 2, questionIds: [], answers: {}, scorePct: 40, passed: false }] } }))));
await check("colaborador NÃO apaga progresso", assertFails(deleteDoc(doc(ana, "academy_progress/ana"))));
await check("RH lê e lista progresso", assertSucceeds(getDocs(collection(admin, "academy_progress"))));
await check("RH NÃO escreve progresso", assertFails(setDoc(doc(admin, "academy_progress/ana"), prog({}))));

// Conferir antes de gravar (o app faz tx.get do evento de id fixo): precisa poder ler o próprio evento
// ainda inexistente. Isso também destrava o XP de pontualidade e de horas (mesmo padrão).
await check("colaborador lê o PRÓPRIO evento ainda inexistente", assertSucceeds(getDoc(doc(ana, "gamificationEvents/ana_punctuality_punctuality_2026-12-14"))));
await check("colaborador NÃO lê evento inexistente de outra pessoa", assertFails(getDoc(doc(ana, "gamificationEvents/bia_punctuality_punctuality_2026-12-14"))));
await check("colaborador NÃO lista eventos de todo mundo", assertFails(getDocs(collection(ana, "gamificationEvents"))));

// XP da aula
await check("XP: NÃO dá sem a aula aprovada no progresso", assertFails(award(ana, "aula-tipos", 50, { lessons: { "aula-tipos": { videoDoneAt: 1 } } })));
await check("XP: NÃO aceita pontos diferentes da aula", assertFails(award(ana, "aula-tipos", 500)));
await check("XP: NÃO aceita aula fora da lista", assertFails(award(ana, "aula-falsa", 50, { lessons: {} })));
await check("XP: NÃO aceita id fora do padrão", assertFails(award(ana, "aula-tipos", 50, { id: "ana_academy_lesson_training_x" })));
await check("XP: NÃO aceita validatedBy preenchido", assertFails(award(ana, "aula-tipos", 50, { evExtra: { validatedBy: "ana" } })));
await check("XP: NÃO cria sem somar o saldo", assertFails(setDoc(doc(ana, "gamificationEvents/ana_academy_lesson_training_aula-tipos"), ev("aula-tipos", 50))));
await check("XP: NÃO dá XP para outra pessoa", assertFails(award(ana, "aula-tipos", 50, { who: "bia" })));
await check("XP: inativo NÃO ganha", assertFails(award(cai, "aula-tipos", 50, { who: "cai" })));
await check("XP: aula aprovada dá 50 XP (transação igual à do app: lê progresso, evento e saldo)", assertSucceeds(runTransaction(ana, async (tx) => {
  const evId = "ana_academy_lesson_training_aula-tipos";
  await tx.get(doc(ana, "academy_progress/ana"));
  const e = await tx.get(doc(ana, "gamificationEvents/" + evId));
  await tx.get(doc(ana, "gamificationProfiles/ana"));
  if (e.exists()) throw new Error("já existe");
  tx.set(doc(ana, "academy_progress/ana"), prog({ "aula-tipos": passed(50) }));
  tx.set(doc(ana, "gamificationEvents/" + evId), ev("aula-tipos", 50));
  tx.set(doc(ana, "gamificationProfiles/ana"), { employeeId: "ana", totalXp: 50, lastEventId: evId, updatedAt: serverTimestamp() });
})));
await check("XP: mesma aula NÃO dá XP de novo", assertFails(award(ana, "aula-tipos", 50, { prev: 50 })));
await check("XP: aula 3 dá 60 XP somando ao saldo", assertSucceeds(award(ana, "aula-servico", 60, { prev: 50, lessons: { "aula-tipos": passed(50), "aula-servico": passed(60) } })));
await check("XP: saldo NÃO pode pular para outro número", assertFails((async () => {
  const b = writeBatch(ana);
  b.set(doc(ana, "academy_progress/ana"), prog({ "aula-tipos": passed(), "aula-servico": passed(60), "aula-uvas": passed() }));
  b.set(doc(ana, "gamificationEvents/ana_academy_lesson_training_aula-uvas"), ev("aula-uvas", 50));
  b.set(doc(ana, "gamificationProfiles/ana"), { employeeId: "ana", totalXp: 9999, lastEventId: "ana_academy_lesson_training_aula-uvas", updatedAt: serverTimestamp() });
  await b.commit();
})()));
await check("colaborador lê o próprio evento da Academia", assertSucceeds(getDoc(doc(ana, "gamificationEvents/ana_academy_lesson_training_aula-tipos"))));

await env.cleanup();
console.log(`\n${ok} ok, ${fail} falharam`);
process.exit(fail ? 1 : 0);
