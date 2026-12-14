// Regras da Academia Città (academy_progress + XP de aula aprovada).
// Roda no emulador (fora do `node --test`):
//   node tests/academia-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, serverTimestamp, writeBatch, runTransaction } from "firebase/firestore";
import { readFileSync } from "node:fs";

const Q = (i) => ({ id: "q" + i, text: "Pergunta " + i, options: ["a", "b", "c", "d"], correct: 1, hint: "" });
const lessonDoc = (extra = {}) => ({ courseId: "curso-vinhos", order: 1, title: "Tipos de vinho", summary: "", minutes: 5, xp: 50, video: { id: "Ac559iPwbEs", url: "https://youtu.be/Ac559iPwbEs", minWatchPct: 80 }, content: "Texto", questions: [1, 2, 3, 4, 5].map(Q), active: true, ...extra });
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
  // Catálogo (como o RH grava): curso publicado + rascunho, aulas ativas e uma escondida.
  await setDoc(doc(db, "academy_courses/curso-vinhos"), { title: "Vinhos", subtitle: "", emoji: "🍷", status: "published", order: 1 });
  await setDoc(doc(db, "academy_courses/curso-rascunho"), { title: "Chopp", subtitle: "", emoji: "🍺", status: "draft", order: 2 });
  for (const [id, xp, active] of [["aula-tipos", 50, true], ["aula-uvas", 50, true], ["aula-servico", 60, true], ["aula-escondida", 40, false]]) {
    await setDoc(doc(db, "academy_lessons/" + id), { ...lessonDoc(), xp, active });
  }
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
await check("NÃO grava campo extra", assertFails(setDoc(doc(ana, "academy_progress/ana"), prog({}, { totalXp: 999 }))));
await check("NÃO grava data escolhida pelo celular", assertFails(setDoc(doc(ana, "academy_progress/ana"), prog({}, { updatedAt: new Date("2020-01-01") }))));
await check("inativo NÃO grava progresso", assertFails(setDoc(doc(cai, "academy_progress/cai"), { employeeId: "cai", lessons: {}, updatedAt: serverTimestamp() })));
await check("colaborador grava vídeo assistido", assertSucceeds(setDoc(doc(ana, "academy_progress/ana"), prog({ "aula-tipos": { videoDoneAt: 1, videoMode: "player" } }))));
await check("colaborador grava tentativa reprovada (sem XP)", assertSucceeds(setDoc(doc(ana, "academy_progress/ana"), prog({ "aula-tipos": { videoDoneAt: 1, attempts: [{ startedAt: 1, submittedAt: 2, questionIds: [], answers: {}, scorePct: 40, passed: false }] } }))));
await check("colaborador NÃO apaga progresso", assertFails(deleteDoc(doc(ana, "academy_progress/ana"))));
await check("RH lê e lista progresso", assertSucceeds(getDocs(collection(admin, "academy_progress"))));
await check("RH NÃO escreve progresso", assertFails(setDoc(doc(admin, "academy_progress/ana"), prog({}))));

// Catálogo (cursos e aulas): só o RH grava; equipe lê só publicado/ativo; ninguém apaga.
const L = (extra = {}) => ({ ...lessonDoc(extra), updatedAt: serverTimestamp(), updatedBy: "admin" });
const C = (extra = {}) => ({ title: "Chopp perfeito", subtitle: "", emoji: "🍺", status: "draft", order: 3, updatedAt: serverTimestamp(), updatedBy: "admin", ...extra });
await check("equipe lista cursos publicados", assertSucceeds(getDocs(query(collection(ana, "academy_courses"), where("status", "==", "published")))));
await check("equipe NÃO lista cursos sem filtro (rascunhos)", assertFails(getDocs(collection(ana, "academy_courses"))));
await check("equipe NÃO lê curso em rascunho", assertFails(getDoc(doc(ana, "academy_courses/curso-rascunho"))));
await check("equipe lista aulas ativas", assertSucceeds(getDocs(query(collection(ana, "academy_lessons"), where("active", "==", true)))));
await check("equipe NÃO lê aula escondida", assertFails(getDoc(doc(ana, "academy_lessons/aula-escondida"))));
await check("inativo NÃO lê aulas", assertFails(getDocs(query(collection(cai, "academy_lessons"), where("active", "==", true)))));
await check("equipe NÃO cria curso", assertFails(setDoc(doc(ana, "academy_courses/x"), C({ updatedBy: "ana" }))));
await check("equipe NÃO muda XP da aula", assertFails(updateDoc(doc(ana, "academy_lessons/aula-tipos"), { xp: 100, updatedAt: serverTimestamp(), updatedBy: "ana" })));
await check("RH cria curso", assertSucceeds(setDoc(doc(admin, "academy_courses/curso-chopp"), C())));
await check("RH NÃO cria curso sem nome", assertFails(setDoc(doc(admin, "academy_courses/curso-y"), C({ title: "" }))));
await check("RH NÃO cria curso com situação inventada", assertFails(setDoc(doc(admin, "academy_courses/curso-y"), C({ status: "x" }))));
await check("RH NÃO grava curso com campo extra", assertFails(setDoc(doc(admin, "academy_courses/curso-y"), C({ dinheiro: 10 }))));
await check("RH cria aula", assertSucceeds(setDoc(doc(admin, "academy_lessons/aula-chopp"), L({ courseId: "curso-chopp", xp: 30 }))));
await check("RH NÃO cria aula com XP acima de 100", assertFails(setDoc(doc(admin, "academy_lessons/aula-z"), L({ xp: 101 }))));
await check("RH NÃO cria aula com XP 0", assertFails(setDoc(doc(admin, "academy_lessons/aula-z"), L({ xp: 0 }))));
await check("RH NÃO cria aula com menos de 5 perguntas", assertFails(setDoc(doc(admin, "academy_lessons/aula-z"), L({ questions: [Q(1)] }))));
await check("RH NÃO cria aula de curso inexistente", assertFails(setDoc(doc(admin, "academy_lessons/aula-z"), L({ courseId: "nao-existe" }))));
await check("RH NÃO cria aula com vídeo inválido", assertFails(setDoc(doc(admin, "academy_lessons/aula-z"), L({ video: { id: "<script>" } }))));
await check("RH cria aula sem vídeo", assertSucceeds(setDoc(doc(admin, "academy_lessons/aula-sem-video"), L({ courseId: "curso-chopp", video: null }))));
await check("RH muda a ordem (update parcial)", assertSucceeds(updateDoc(doc(admin, "academy_lessons/aula-chopp"), { order: 2, updatedAt: serverTimestamp(), updatedBy: "admin" })));
await check("RH NÃO apaga aula", assertFails(deleteDoc(doc(admin, "academy_lessons/aula-chopp"))));
await check("RH NÃO apaga curso", assertFails(deleteDoc(doc(admin, "academy_courses/curso-chopp"))));

// Conferir antes de gravar (o app faz tx.get do evento de id fixo): precisa poder ler o próprio evento
// ainda inexistente. Isso também destrava o XP de pontualidade e de horas (mesmo padrão).
await check("colaborador lê o PRÓPRIO evento ainda inexistente", assertSucceeds(getDoc(doc(ana, "gamificationEvents/ana_punctuality_punctuality_2026-12-14"))));
await check("colaborador NÃO lê evento inexistente de outra pessoa", assertFails(getDoc(doc(ana, "gamificationEvents/bia_punctuality_punctuality_2026-12-14"))));
await check("colaborador NÃO lista eventos de todo mundo", assertFails(getDocs(collection(ana, "gamificationEvents"))));

// XP da aula
await check("XP: NÃO dá sem a aula aprovada no progresso", assertFails(award(ana, "aula-tipos", 50, { lessons: { "aula-tipos": { videoDoneAt: 1 } } })));
await check("XP: NÃO aceita pontos diferentes da aula", assertFails(award(ana, "aula-tipos", 500)));
await check("XP: NÃO aceita aula que não existe", assertFails(award(ana, "aula-falsa", 50)));
await check("XP: NÃO aceita aula escondida", assertFails(award(ana, "aula-escondida", 40)));
await check("XP: NÃO aceita id fora do padrão", assertFails(award(ana, "aula-tipos", 50, { id: "ana_academy_lesson_training_x" })));
await check("XP: NÃO aceita validatedBy preenchido", assertFails(award(ana, "aula-tipos", 50, { evExtra: { validatedBy: "ana" } })));
await check("XP: NÃO cria sem somar o saldo", assertFails(setDoc(doc(ana, "gamificationEvents/ana_academy_lesson_training_aula-tipos"), ev("aula-tipos", 50))));
await check("XP: NÃO dá XP para outra pessoa", assertFails(award(ana, "aula-tipos", 50, { who: "bia" })));
await check("XP: inativo NÃO ganha", assertFails(award(cai, "aula-tipos", 50, { who: "cai" })));
await check("XP: o app NÃO cria mais XP de aula (só a função do servidor, depois de corrigir)", assertFails(runTransaction(ana, async (tx) => {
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
await check("XP: NÃO dá 60 XP pelo app nem com o progresso dizendo aprovado", assertFails(award(ana, "aula-servico", 60, { prev: 50, lessons: { "aula-tipos": passed(50), "aula-servico": passed(60) } })));
await check("XP: saldo NÃO pode pular para outro número", assertFails((async () => {
  const b = writeBatch(ana);
  b.set(doc(ana, "academy_progress/ana"), prog({ "aula-tipos": passed(), "aula-servico": passed(60), "aula-uvas": passed() }));
  b.set(doc(ana, "gamificationEvents/ana_academy_lesson_training_aula-uvas"), ev("aula-uvas", 50));
  b.set(doc(ana, "gamificationProfiles/ana"), { employeeId: "ana", totalXp: 9999, lastEventId: "ana_academy_lesson_training_aula-uvas", updatedAt: serverTimestamp() });
  await b.commit();
})()));
await check("RH muda o XP da aula", assertSucceeds(updateDoc(doc(admin, "academy_lessons/aula-uvas"), { xp: 70, updatedAt: serverTimestamp(), updatedBy: "admin" })));

// Correção no servidor: resultado, gabarito e recompensa
await env.withSecurityRulesDisabled(async (ctx) => {
  await setDoc(doc(ctx.firestore(), "academy_results/ana"), { employeeId: "ana", lessons: { "aula-tipos": { passedAt: 5, money: 1 } } });
  await setDoc(doc(ctx.firestore(), "academy_keys/aula-tipos"), { answers: { q1: 1 } });
  await setDoc(doc(ctx.firestore(), "pay_adjustments/academia_ana_aula-tipos"), { date: "2026-12-14", employeeId: "ana", kind: "academy", amount: 1, note: "Academia: aula", createdAt: new Date(), createdBy: "academiaCorrigir" });
});
await check("resultado: a pessoa lê o próprio", assertSucceeds(getDoc(doc(ana, "academy_results/ana"))));
await check("resultado: NÃO lê o de outra pessoa", assertFails(getDoc(doc(ana, "academy_results/bia"))));
await check("resultado: o app NÃO grava (nem o próprio)", assertFails(setDoc(doc(ana, "academy_results/ana"), { employeeId: "ana", lessons: { "aula-uvas": { passedAt: 9, money: 1 } } })));
await check("resultado: nem o RH grava pelo app", assertFails(setDoc(doc(admin, "academy_results/ana"), { employeeId: "ana", lessons: {} })));
await check("resultado: RH lista", assertSucceeds(getDocs(collection(admin, "academy_results"))));
await check("gabarito: a equipe NÃO lê", assertFails(getDoc(doc(ana, "academy_keys/aula-tipos"))));
await check("gabarito: RH lê", assertSucceeds(getDoc(doc(admin, "academy_keys/aula-tipos"))));
await check("gabarito: RH grava", assertSucceeds(setDoc(doc(admin, "academy_keys/aula-uvas"), { answers: { q1: 2 }, updatedAt: serverTimestamp(), updatedBy: "admin" })));
await check("gabarito: equipe NÃO grava", assertFails(setDoc(doc(ana, "academy_keys/aula-uvas"), { answers: { q1: 2 }, updatedAt: serverTimestamp(), updatedBy: "ana" })));
await check("recompensa: equipe lê a configuração", assertSucceeds(getDoc(doc(ana, "app_settings/academia"))));
await check("recompensa: RH liga R$1", assertSucceeds(setDoc(doc(admin, "app_settings/academia"), { moneyOn: true, perLesson: 1, updatedAt: serverTimestamp(), updatedBy: "admin" })));
await check("recompensa: equipe NÃO liga", assertFails(setDoc(doc(ana, "app_settings/academia"), { moneyOn: true, perLesson: 10, updatedAt: serverTimestamp(), updatedBy: "ana" })));
await check("crédito: a pessoa vê o próprio R$ da Academia (Ganhos)", assertSucceeds(getDocs(query(collection(ana, "pay_adjustments"), where("employeeId", "==", "ana")))));
await check("crédito: a equipe NÃO lança R$ da Academia", assertFails(setDoc(doc(ana, "pay_adjustments/academia_ana_aula-uvas"), { date: "2026-12-14", employeeId: "ana", kind: "academy", amount: 1, createdAt: serverTimestamp(), createdBy: "ana" })));
await check("crédito: RH também não lança 'academy' pela tela (só a função)", assertFails(setDoc(doc(admin, "pay_adjustments/x"), { date: "2026-12-14", employeeId: "ana", kind: "academy", amount: 1, createdAt: serverTimestamp(), createdBy: "admin" })));
const bv = (extra = {}) => ({ title: "Oi", opening: "", sections: [{ title: "A", text: "b" }], steps: ["Ponto"], action: "Marcar ponto", updatedAt: serverTimestamp(), ...extra });
await check("boas-vindas (texto): RH grava", assertSucceeds(setDoc(doc(admin, "app_settings/boasvindas"), bv({ updatedBy: "admin" }))));
await check("boas-vindas (texto): equipe lê", assertSucceeds(getDoc(doc(ana, "app_settings/boasvindas"))));
await check("boas-vindas (texto): equipe NÃO grava", assertFails(setDoc(doc(ana, "app_settings/boasvindas"), bv({ updatedBy: "ana" }))));
await check("colaborador lê o próprio evento da Academia", assertSucceeds(getDoc(doc(ana, "gamificationEvents/ana_academy_lesson_training_aula-tipos"))));

// Boas-vindas antes da Academia (welcomeDoneAt em ms, no próprio progresso)
const bia = env.authenticatedContext("bia", { email: "b@x.com", email_verified: true }).firestore();
const bprog = (extra = {}) => ({ employeeId: "bia", lessons: {}, updatedAt: serverTimestamp(), ...extra });
await check("boas-vindas: NÃO grava data em texto", assertFails(setDoc(doc(bia, "academy_progress/bia"), bprog({ welcomeDoneAt: "ontem" }))));
await check("boas-vindas: grava a conclusão (ms)", assertSucceeds(setDoc(doc(bia, "academy_progress/bia"), bprog({ welcomeDoneAt: 1765720000000 }))));
await check("boas-vindas: NÃO troca a data depois", assertFails(setDoc(doc(bia, "academy_progress/bia"), bprog({ welcomeDoneAt: 1765729999999 }))));
await check("boas-vindas: NÃO apaga a conclusão", assertFails(setDoc(doc(bia, "academy_progress/bia"), bprog())));
await check("boas-vindas: salvar aula mantendo a data passa", assertSucceeds(setDoc(doc(bia, "academy_progress/bia"), bprog({ welcomeDoneAt: 1765720000000, lessons: { "aula-tipos": { videoDoneAt: 1, videoMode: "player" } } }))));
await check("boas-vindas: NÃO grava a de outra pessoa", assertFails(setDoc(doc(ana, "academy_progress/bia"), bprog({ welcomeDoneAt: 1765720000000 }))));

await env.cleanup();
console.log(`\n${ok} ok, ${fail} falharam`);
process.exit(fail ? 1 : 0);
