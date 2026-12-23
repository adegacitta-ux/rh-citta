// Regras de administradores e das coleções que ninguém grava pelo app; e o backup do RH continua lendo tudo.
// Roda no emulador (fora do `node --test`):
//   node tests/admins-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, writeBatch, serverTimestamp } from "firebase/firestore";
import { readFileSync } from "node:fs";
import { BACKUP_COLLECTIONS } from "../backup.mjs";

const env = await initializeTestEnvironment({
  projectId: "demo-rh-admins",
  firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 },
});
await env.clearFirestore();
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/dono"), { active: true });
  await setDoc(doc(db, "admins/gerente"), { active: true });
  await setDoc(doc(db, "admins/antigo"), { active: false });
  await setDoc(doc(db, "employees/ana"), { uid: "ana", fullName: "Ana", email: "a@x.com", status: "active" });
  await setDoc(doc(db, "employees/bia"), { uid: "bia", fullName: "Bia", email: "b@x.com", status: "active", linkedUid: null });
  await setDoc(doc(db, "employee_auth_links/ana"), { employeeId: "ana", linkedAt: new Date() });
  await setDoc(doc(db, "staff_reservations/2026-12-23"), { groups: [] });
});
const as = (uid, email) => env.authenticatedContext(uid, { email, email_verified: true }).firestore();
const gerente = as("gerente", "g@x.com"), antigo = as("antigo", "o@x.com"), ana = as("ana", "a@x.com"), bia2 = as("bia-google", "b@x.com");
const anon = env.unauthenticatedContext().firestore();
let ok = 0, fail = 0;
async function check(name, p) { try { await p; ok++; console.log("OK ", name); } catch (e) { fail++; console.log("FALHOU", name, e?.message || e); } }

await check("administrador NÃO cria outro administrador", assertFails(setDoc(doc(gerente, "admins/novo"), { active: true })));
await check("administrador NÃO desativa o dono", assertFails(updateDoc(doc(gerente, "admins/dono"), { active: false })));
await check("administrador NÃO apaga o dono", assertFails(deleteDoc(doc(gerente, "admins/dono"))));
await check("administrador NÃO muda o próprio registro", assertFails(updateDoc(doc(gerente, "admins/gerente"), { note: "x" })));
await check("administrador NÃO grava em subcoleção de admins", assertFails(setDoc(doc(gerente, "admins/dono/x/y"), { a: 1 })));
await check("administrador inativo NÃO se reativa", assertFails(updateDoc(doc(antigo, "admins/antigo"), { active: true })));
await check("colaborador NÃO vira administrador", assertFails(setDoc(doc(ana, "admins/ana"), { active: true })));
await check("visitante NÃO cria administrador", assertFails(setDoc(doc(anon, "admins/z"), { active: true })));
await check("cada conta lê o próprio registro (login)", assertSucceeds(getDoc(doc(ana, "admins/ana"))));
await check("colaborador NÃO lê o registro de outro", assertFails(getDoc(doc(ana, "admins/dono"))));
await check("colaborador NÃO lista administradores", assertFails(getDocs(collection(ana, "admins"))));
await check("administrador inativo NÃO lista administradores", assertFails(getDocs(collection(antigo, "admins"))));

await check("administrador NÃO grava reservas da equipe", assertFails(setDoc(doc(gerente, "staff_reservations/2026-12-23"), { groups: [1] })));
await check("administrador lê reservas da equipe", assertSucceeds(getDoc(doc(gerente, "staff_reservations/2026-12-23"))));
await check("colaborador lê reservas da equipe", assertSucceeds(getDoc(doc(ana, "staff_reservations/2026-12-23"))));
await check("administrador NÃO troca o vínculo de uma conta", assertFails(updateDoc(doc(gerente, "employee_auth_links/ana"), { employeeId: "bia" })));
await check("administrador NÃO apaga o vínculo de uma conta", assertFails(deleteDoc(doc(gerente, "employee_auth_links/ana"))));
await check("primeiro acesso ainda cria o próprio vínculo", (() => {
  const batch = writeBatch(bia2);
  batch.set(doc(bia2, "employee_auth_links/bia-google"), { employeeId: "bia", linkedAt: serverTimestamp() });
  batch.update(doc(bia2, "employees/bia"), { linkedUid: "bia-google", linkedEmail: "b@x.com", updatedAt: serverTimestamp() });
  return assertSucceeds(batch.commit());
})());

// O backup do RH lista cada coleção inteira; nenhuma pode ficar sem acesso.
for (const name of BACKUP_COLLECTIONS) await check("backup lista " + name, assertSucceeds(getDocs(collection(gerente, name))));

console.log(`\n${ok} ok, ${fail} falhas`);
await env.cleanup();
process.exit(fail ? 1 : 0);
