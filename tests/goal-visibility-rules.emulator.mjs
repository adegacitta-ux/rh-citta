// Meta coletiva (goal_public, só %) só para RH e quem tem 6 meses de casa ou liberação manual
// (Ronan, 11/12, revendo a D3). Valores do bônus (goal_bonus_rules) só para RH e elegíveis naquele mês.
// Uso: node tests/goal-visibility-rules.emulator.mjs firestore.rules (emulador em 127.0.0.1:8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteField, collection, Timestamp } from "firebase/firestore";
import { readFileSync } from "node:fs";
const env = await initializeTestEnvironment({ projectId: "demo-rh-meta", firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 } });
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/admin"), { active: true });
  // novato: 6 meses em 20/06/2027 (03:00 UTC = meia-noite em SP)
  await setDoc(doc(db, "employees/novo"), { uid: "novo", status: "active", email: "n@x.com", admissionDate: "2026-12-20", goalsEligibleAt: Timestamp.fromDate(new Date("2027-06-20T03:00:00Z")), goalsManualOverride: false });
  await setDoc(doc(db, "employees/antigo"), { uid: "antigo", status: "active", email: "a@x.com", admissionDate: "2025-01-10", goalsEligibleAt: Timestamp.fromDate(new Date("2025-07-10T03:00:00Z")), goalsManualOverride: false });
  await setDoc(doc(db, "employees/liberado"), { uid: "liberado", status: "active", email: "l@x.com", admissionDate: "2026-11-01", goalsManualOverride: true });
  await setDoc(doc(db, "employees/semdata"), { uid: "semdata", status: "active", email: "s@x.com" });
  await setDoc(doc(db, "employees/saiu"), { uid: "saiu", status: "inactive", email: "i@x.com", goalsManualOverride: true });
  await setDoc(doc(db, "goals/2026-12"), { targetAmount: 100000, realizedAmount: 50000, bonusFixed: 100, bonusPerHour: 2 });
  await setDoc(doc(db, "goal_public/2026-12"), { month: "2026-12", percent: 50, bar: 50 });
  await setDoc(doc(db, "goal_public/2026-11"), { month: "2026-11", percent: 101, bar: 100 });
  await setDoc(doc(db, "goal_bonus_rules/2026-12"), { month: "2026-12", bonusFixed: 100, bonusPerHour: 2 });
  await setDoc(doc(db, "goal_bonus_rules/2027-05"), { month: "2027-05", bonusFixed: 100, bonusPerHour: 2 });
  await setDoc(doc(db, "goal_bonus_rules/2027-06"), { month: "2027-06", bonusFixed: 100, bonusPerHour: 2 });
});
const ctx = (uid, email) => env.authenticatedContext(uid, { email, email_verified: true }).firestore();
const admin = env.authenticatedContext("admin").firestore();
const novo = ctx("novo", "n@x.com"), antigo = ctx("antigo", "a@x.com"), liberado = ctx("liberado", "l@x.com"), semdata = ctx("semdata", "s@x.com"), saiu = ctx("saiu", "i@x.com");
const estranho = ctx("ninguem", "z@x.com"), anon = env.unauthenticatedContext().firestore();
const results = [];
async function check(name, p) { try { await p; results.push(["OK ", name]); } catch (e) { results.push(["FAIL", name + " → " + e.message]); } }

// goal_public: toda a equipe ativa
await check("novato (menos de 6 meses) NÃO lê o progresso do mês", assertFails(getDoc(doc(novo, "goal_public/2026-12"))));
await check("novato NÃO lista o histórico (álbum)", assertFails(getDocs(collection(novo, "goal_public"))));
await check("pessoa sem data de admissão NÃO lê o progresso", assertFails(getDoc(doc(semdata, "goal_public/2026-12"))));
await check("liberação manual lê o progresso", assertSucceeds(getDoc(doc(liberado, "goal_public/2026-12"))));
await check("veterano lista o histórico (álbum)", assertSucceeds(getDocs(collection(antigo, "goal_public"))));
await check("veterano lê o progresso", assertSucceeds(getDoc(doc(antigo, "goal_public/2026-12"))));
await check("desligado NÃO lê o progresso", assertFails(getDoc(doc(saiu, "goal_public/2026-12"))));
await check("conta sem cadastro NÃO lê o progresso", assertFails(getDoc(doc(estranho, "goal_public/2026-12"))));
await check("sem login NÃO lê o progresso", assertFails(getDoc(doc(anon, "goal_public/2026-12"))));
await check("colaborador NÃO altera o progresso", assertFails(updateDoc(doc(antigo, "goal_public/2026-12"), { percent: 100 })));
await check("colaborador NÃO lê goals (valores em R$)", assertFails(getDoc(doc(antigo, "goals/2026-12"))));
// goal_bonus_rules: só elegíveis naquele mês
await check("novato NÃO lê valores do bônus deste mês", assertFails(getDoc(doc(novo, "goal_bonus_rules/2026-12"))));
await check("novato NÃO lê valores do mês antes dos 6 meses (2027-05)", assertFails(getDoc(doc(novo, "goal_bonus_rules/2027-05"))));
await check("novato lê valores do mês em que completa 6 meses (2027-06)", assertSucceeds(getDoc(doc(novo, "goal_bonus_rules/2027-06"))));
await check("veterano lê valores do bônus", assertSucceeds(getDoc(doc(antigo, "goal_bonus_rules/2026-12"))));
await check("veterano lê mês sem valores cadastrados (não existe)", assertSucceeds(getDoc(doc(antigo, "goal_bonus_rules/2027-01"))));
await check("liberação manual lê valores do bônus", assertSucceeds(getDoc(doc(liberado, "goal_bonus_rules/2026-12"))));
await check("sem data de admissão NÃO lê valores", assertFails(getDoc(doc(semdata, "goal_bonus_rules/2026-12"))));
await check("desligado com liberação NÃO lê valores", assertFails(getDoc(doc(saiu, "goal_bonus_rules/2026-12"))));
await check("colaborador NÃO lista valores do bônus", assertFails(getDocs(collection(antigo, "goal_bonus_rules"))));
await check("colaborador NÃO grava valores do bônus", assertFails(setDoc(doc(antigo, "goal_bonus_rules/2026-12"), { bonusFixed: 999 })));
// admin
await check("admin grava valores do bônus", assertSucceeds(setDoc(doc(admin, "goal_bonus_rules/2026-12"), { month: "2026-12", bonusFixed: 120, bonusPerHour: 3 }, { merge: true })));
await check("admin lista valores do bônus", assertSucceeds(getDocs(collection(admin, "goal_bonus_rules"))));
await check("admin apaga valores antigos de goal_public (migração)", assertSucceeds(updateDoc(doc(admin, "goal_public/2026-12"), { bonusFixed: deleteField(), bonusPerHour: deleteField() })));
await check("admin continua lendo goals", assertSucceeds(getDoc(doc(admin, "goals/2026-12"))));

await env.cleanup();
for (const [s, n] of results) console.log(s, n);
const fails = results.filter(r => r[0] === "FAIL").length;
console.log(`${results.length - fails}/${results.length} ok`);
process.exit(fails ? 1 : 0);
