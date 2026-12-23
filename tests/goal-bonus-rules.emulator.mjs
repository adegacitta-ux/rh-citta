// Regras do bônus mensal (decisão D1): o RH só marca "pago" em mês fechado.
// Roda no emulador (fora do `node --test`):
//   node tests/goal-bonus-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, collection, query, where } from "firebase/firestore";
import { readFileSync } from "node:fs";

const env = await initializeTestEnvironment({
  projectId: "demo-rh-bonus",
  firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 },
});
// Mês corrente pela virada das 6h em São Paulo (09h UTC), igual à regra.
const t = new Date(Date.now() - 9 * 3600 * 1000);
const ym = (y, m) => y + "-" + String(m).padStart(2, "0");
const current = ym(t.getUTCFullYear(), t.getUTCMonth() + 1);
const prevDate = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 15));
const previous = ym(prevDate.getUTCFullYear(), prevDate.getUTCMonth() + 1);
const nextDate = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 15));
const next = ym(nextDate.getUTCFullYear(), nextDate.getUTCMonth() + 1);

await env.clearFirestore(); // pode rodar de novo no mesmo emulador
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/admin"), { active: true });
  await setDoc(doc(db, "employees/emp1"), { uid: "emp1", status: "active", email: "a@x.com" });
  await setDoc(doc(db, "goal_bonus_payments/" + previous + "_emp1"), { month: previous, employeeId: "emp1", status: "paid", amount: 70 });
});
const admin = env.authenticatedContext("admin").firestore();
const emp = env.authenticatedContext("emp1", { email: "a@x.com", email_verified: true }).firestore();
let ok = 0, fail = 0;
async function check(name, p) { try { await p; ok++; console.log("OK ", name); } catch (e) { fail++; console.log("FALHOU", name, e?.message || e); } }
const paid = (month, extra = {}) => ({ month, employeeId: "emp1", status: "paid", amount: 70, ...extra });

await check("RH paga bônus de mês fechado", assertSucceeds(setDoc(doc(admin, "goal_bonus_payments/" + previous + "_emp2"), paid(previous, { employeeId: "emp2" }))));
await check("RH NÃO paga bônus do mês corrente", assertFails(setDoc(doc(admin, "goal_bonus_payments/" + current + "_emp1"), paid(current))));
await check("RH NÃO paga bônus de mês futuro", assertFails(setDoc(doc(admin, "goal_bonus_payments/" + next + "_emp1"), paid(next))));
await check("RH NÃO grava com id de outro mês", assertFails(setDoc(doc(admin, "goal_bonus_payments/" + previous + "_emp3"), paid(current))));
await check("RH NÃO grava sem mês", assertFails(setDoc(doc(admin, "goal_bonus_payments/" + previous + "_emp4"), { employeeId: "emp4", status: "paid", amount: 1 })));
await check("RH NÃO paga de novo bônus já pago", assertFails(setDoc(doc(admin, "goal_bonus_payments/" + previous + "_emp1"), paid(previous), { merge: true })));
await check("RH desfaz (pending) bônus pago", assertSucceeds(setDoc(doc(admin, "goal_bonus_payments/" + previous + "_emp1"), { month: previous, status: "pending", paidAt: null }, { merge: true })));
await check("RH paga de novo depois de desfazer", assertSucceeds(setDoc(doc(admin, "goal_bonus_payments/" + previous + "_emp1"), paid(previous), { merge: true })));
await check("RH lista bônus do mês", assertSucceeds(getDocs(query(collection(admin, "goal_bonus_payments"), where("month", "==", previous)))));
await check("colaborador lê o próprio bônus", assertSucceeds(getDoc(doc(emp, "goal_bonus_payments/" + previous + "_emp1"))));
await check("colaborador lê o próprio bônus ainda inexistente", assertSucceeds(getDoc(doc(emp, "goal_bonus_payments/" + current + "_emp1"))));
await check("colaborador NÃO lê bônus de outro", assertFails(getDoc(doc(emp, "goal_bonus_payments/" + previous + "_emp2"))));
await check("colaborador NÃO lista bônus", assertFails(getDocs(collection(emp, "goal_bonus_payments"))));
await check("colaborador NÃO grava bônus", assertFails(setDoc(doc(emp, "goal_bonus_payments/" + previous + "_emp1"), paid(previous))));
await check("RH continua gravando daily_payments (catch-all)", assertSucceeds(setDoc(doc(admin, "daily_payments/" + current + "-01_emp1"), { date: current + "-01", employeeId: "emp1", status: "paid" })));
await env.cleanup();
console.log(ok + "/" + (ok + fail));
process.exit(fail ? 1 : 0);
