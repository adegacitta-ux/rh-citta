// Regras de gorjeta e desconto (pay_adjustments).
// Roda no emulador (fora do `node --test`):
//   node tests/pay-adjustments-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection, query, where, serverTimestamp } from "firebase/firestore";
import { readFileSync } from "node:fs";

const env = await initializeTestEnvironment({
  projectId: "demo-rh-ajustes",
  firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 },
});
await env.clearFirestore(); // pode rodar de novo no mesmo emulador
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/admin"), { active: true });
  await setDoc(doc(db, "employees/emp1"), { uid: "emp1", status: "active", email: "a@x.com" });
  await setDoc(doc(db, "employees/emp2"), { uid: "emp2", status: "active", email: "b@x.com" });
  await setDoc(doc(db, "daily_payments/2026-12-01_emp1"), { date: "2026-12-01", employeeId: "emp1", status: "paid" });
  await setDoc(doc(db, "daily_payments/2026-12-02_emp1"), { date: "2026-12-02", employeeId: "emp1", status: "pending" });
  await setDoc(doc(db, "pay_adjustments/old"), { date: "2026-12-01", employeeId: "emp1", kind: "tip", amount: 10 });
  await setDoc(doc(db, "pay_adjustments/open"), { date: "2026-12-03", employeeId: "emp1", kind: "deduction", amount: 25, note: "porção" });
  await setDoc(doc(db, "pay_adjustments/other"), { date: "2026-12-03", employeeId: "emp2", kind: "tip", amount: 5 });
});
const admin = env.authenticatedContext("admin").firestore();
const emp = env.authenticatedContext("emp1", { email: "a@x.com", email_verified: true }).firestore();
let ok = 0, fail = 0;
async function check(name, p) { try { await p; ok++; console.log("OK ", name); } catch (e) { fail++; console.log("FALHOU", name, e?.message || e); } }
const adj = (extra = {}) => ({ date: "2026-12-03", employeeId: "emp1", employeeName: "Ana", kind: "tip", amount: 20, note: "mesa 4", createdAt: serverTimestamp(), createdBy: "admin", ...extra });
const col = (db) => collection(db, "pay_adjustments");

await check("RH lança gorjeta", assertSucceeds(addDoc(col(admin), adj())));
await check("RH lança desconto sem nota", assertSucceeds(addDoc(col(admin), (({ note, ...rest }) => rest)(adj({ kind: "deduction" })))));
await check("RH lança em dia ainda não pago (pending)", assertSucceeds(addDoc(col(admin), adj({ date: "2026-12-02" }))));
await check("RH NÃO lança em dia já pago", assertFails(addDoc(col(admin), adj({ date: "2026-12-01" }))));
await check("RH NÃO lança tipo inválido", assertFails(addDoc(col(admin), adj({ kind: "bonus" }))));
await check("RH NÃO lança valor zero", assertFails(addDoc(col(admin), adj({ amount: 0 }))));
await check("RH NÃO lança valor negativo", assertFails(addDoc(col(admin), adj({ amount: -5 }))));
await check("RH NÃO lança acima de 10 mil", assertFails(addDoc(col(admin), adj({ amount: 10001 }))));
await check("RH NÃO lança valor em texto", assertFails(addDoc(col(admin), adj({ amount: "20" }))));
await check("RH NÃO lança data inválida", assertFails(addDoc(col(admin), adj({ date: "03/12/2026" }))));
await check("RH NÃO lança nota longa", assertFails(addDoc(col(admin), adj({ note: "x".repeat(81) }))));
await check("RH NÃO lança campo extra", assertFails(addDoc(col(admin), adj({ status: "paid" }))));
await check("RH NÃO lança com createdBy de outro", assertFails(addDoc(col(admin), adj({ createdBy: "emp1" }))));
await check("RH NÃO edita lançamento (apaga e lança de novo)", assertFails(updateDoc(doc(admin, "pay_adjustments/open"), { amount: 1 })));
await check("RH NÃO apaga lançamento de dia pago", assertFails(deleteDoc(doc(admin, "pay_adjustments/old"))));
await check("RH apaga lançamento de dia em aberto", assertSucceeds(deleteDoc(doc(admin, "pay_adjustments/open"))));
await check("RH lista por período", assertSucceeds(getDocs(query(col(admin), where("date", ">=", "2026-12-01"), where("date", "<=", "2026-12-31")))));
await check("colaborador lista os próprios", assertSucceeds(getDocs(query(col(emp), where("employeeId", "==", "emp1")))));
await check("colaborador lê o próprio", assertSucceeds(getDoc(doc(emp, "pay_adjustments/old"))));
await check("colaborador NÃO lê de outro", assertFails(getDoc(doc(emp, "pay_adjustments/other"))));
await check("colaborador NÃO lista todos", assertFails(getDocs(col(emp))));
await check("colaborador NÃO lança gorjeta", assertFails(addDoc(col(emp), adj({ createdBy: "emp1" }))));
await check("colaborador NÃO apaga desconto", assertFails(deleteDoc(doc(emp, "pay_adjustments/old"))));
await check("RH continua gravando daily_payments", assertSucceeds(setDoc(doc(admin, "daily_payments/2026-12-05_emp1"), { date: "2026-12-05", employeeId: "emp1", status: "paid" })));
const pay = (id) => doc(admin, "daily_payments/" + id);
await check("RH NÃO paga de novo o dia já pago", assertFails(setDoc(pay("2026-12-01_emp1"), { status: "paid", totalAmount: 10 }, { merge: true })));
await check("RH paga dia desfeito (pending)", assertSucceeds(setDoc(pay("2026-12-02_emp1"), { status: "paid" }, { merge: true })));
await check("RH desfaz dia pago", assertSucceeds(setDoc(pay("2026-12-01_emp1"), { status: "pending", paidAt: null }, { merge: true })));
await check("RH paga de novo depois de desfazer", assertSucceeds(setDoc(pay("2026-12-01_emp1"), { status: "paid" }, { merge: true })));
await check("colaborador NÃO grava pagamento", assertFails(setDoc(doc(emp, "daily_payments/2026-12-20_emp1"), { date: "2026-12-20", employeeId: "emp1", status: "paid" })));
await env.cleanup();
console.log(ok + "/" + (ok + fail));
process.exit(fail ? 1 : 0);
