// Regras do chefão da semana (academy_boss e academy_battles). Roda no emulador (fora do `node --test`):
//   node tests/chefao-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection } from "firebase/firestore";
import { readFileSync } from "node:fs";

const env = await initializeTestEnvironment({ projectId: "demo-rh-chefao", firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 } });
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/admin"), { active: true });
  await setDoc(doc(db, "employees/ana"), { uid: "ana", status: "active", email: "a@x.com" });
  await setDoc(doc(db, "employees/cai"), { uid: "cai", status: "inactive", email: "c@x.com" });
  await setDoc(doc(db, "academy_boss/2026-12-21"), { hp: 100, maxHp: 180 });
  await setDoc(doc(db, "academy_battles/ana"), { questions: [{ correct: 2 }] });
});
await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "academy_phases/ana"), { employeeId: "ana", cleared: {} }));
const as = (id) => env.authenticatedContext(id, { email: id[0] + "@x.com", email_verified: true }).firestore();
const admin = as("admin"), ana = as("ana"), cai = as("cai"), anon = env.unauthenticatedContext().firestore();
let ok = 0, fail = 0;
async function check(name, p) { try { await p; ok++; console.log("OK ", name); } catch (e) { fail++; console.log("FALHOU", name, e?.message || e); } }
const B = "academy_boss/2026-12-21", L = "academy_battles/ana";
await check("equipe lê a vida do chefão", assertSucceeds(getDoc(doc(ana, B))));
await check("equipe lê semana ainda sem chefão", assertSucceeds(getDoc(doc(ana, "academy_boss/2026-12-28"))));
await check("RH lê e lista", assertSucceeds(getDocs(collection(admin, "academy_boss"))));
await check("inativo não lê", assertFails(getDoc(doc(cai, B))));
await check("sem login não lê", assertFails(getDoc(doc(anon, B))));
await check("pessoa lê as próprias fases", assertSucceeds(getDoc(doc(ana, "academy_phases/ana"))));
await check("pessoa não lê as fases de outra", assertFails(getDoc(doc(ana, "academy_phases/bia"))));
await check("RH lista as fases (backup)", assertSucceeds(getDocs(collection(admin, "academy_phases"))));
for (const [who, db] of [["equipe", ana], ["RH", admin]]) {
  await check(who + " não muda a vida", assertFails(updateDoc(doc(db, B), { hp: 0 })));
  await check(who + " não conquista fase pelo app", assertFails(setDoc(doc(db, "academy_phases/ana"), { employeeId: "ana", cleared: { l1: 1 } })));
  await check(who + " não cria chefão", assertFails(setDoc(doc(db, "academy_boss/2027-01-04"), { hp: 1 })));
  await check(who + " não apaga chefão", assertFails(deleteDoc(doc(db, B))));
  await check(who + " não lê a batalha (tem as respostas)", assertFails(getDoc(doc(db, L))));
  await check(who + " não grava batalha", assertFails(setDoc(doc(db, L), { index: 0 })));
}
console.log(`\n${ok} ok, ${fail} falhas`);
await env.cleanup();
process.exit(fail ? 1 : 0);
