// Regras dos avisos de indisponibilidade (absence_notices).
// Roda no emulador (fora do `node --test`):
//   node tests/absence-notices-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, serverTimestamp, addDoc } from "firebase/firestore";
import { readFileSync } from "node:fs";

const env = await initializeTestEnvironment({
  projectId: "demo-rh-ausencia",
  firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 },
});
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/admin"), { active: true });
  await setDoc(doc(db, "employees/ana"), { uid: "ana", status: "active", linkedUid: null });
  await setDoc(doc(db, "employees/ex"), { uid: "ex", status: "inactive", linkedUid: null });
  await setDoc(doc(db, "shifts/sd"), { uid: "ana", date: "2026-12-16", responseStatus: "declined" });
  await setDoc(doc(db, "shifts/sc"), { uid: "ana", date: "2026-12-17", responseStatus: "confirmed" });
  await setDoc(doc(db, "shifts/sb"), { uid: "bob", date: "2026-12-16", responseStatus: "declined" });
  await setDoc(doc(db, "availability/ana_2026-12-18"), { uid: "ana", date: "2026-12-18", reason: "", status: "reported" });
  await setDoc(doc(db, "absence_notices/n1"), { uid: "ana", kind: "declined", date: "2026-12-16", refId: "s1", reason: "", seen: false, createdAt: new Date() });
});
const admin = env.authenticatedContext("admin").firestore();
const ana = env.authenticatedContext("ana").firestore();
const ex = env.authenticatedContext("ex").firestore();
const anon = env.unauthenticatedContext().firestore();
let ok = 0, fail = 0;
async function check(name, p) { try { await p; ok++; console.log("OK ", name); } catch (e) { fail++; console.log("FALHOU", name, e?.message || e); } }
const body = (extra = {}) => ({ uid: "ana", kind: "off_added", date: "2026-12-18", refId: "ana_2026-12-18", reason: "médico", seen: false, createdAt: serverTimestamp(), ...extra });
const col = db => collection(db, "absence_notices");

await check("colaborador cria aviso de folga que existe", assertSucceeds(addDoc(col(ana), body())));
await check("cria Não vou de escala recusada", assertSucceeds(addDoc(col(ana), body({ kind: "declined", date: "2026-12-16", refId: "sd" }))));
await check("cria voltou de escala confirmada", assertSucceeds(addDoc(col(ana), body({ kind: "undeclined", date: "2026-12-17", refId: "sc" }))));
await check("cria Já posso trabalhar de folga que não existe mais", assertSucceeds(addDoc(col(ana), body({ kind: "off_removed", date: "2026-12-19", refId: "ana_2026-12-19" }))));
await check("NÃO cria folga que não existe", assertFails(addDoc(col(ana), body({ date: "2026-12-19", refId: "ana_2026-12-19" }))));
await check("NÃO cria Já posso com folga ainda lá", assertFails(addDoc(col(ana), body({ kind: "off_removed" }))));
await check("NÃO cria Não vou de escala confirmada", assertFails(addDoc(col(ana), body({ kind: "declined", date: "2026-12-17", refId: "sc" }))));
await check("NÃO cria Não vou com data trocada", assertFails(addDoc(col(ana), body({ kind: "declined", date: "2026-12-20", refId: "sd" }))));
await check("NÃO cria Não vou de escala de outra pessoa", assertFails(addDoc(col(ana), body({ kind: "declined", date: "2026-12-16", refId: "sb" }))));
await check("NÃO cria Não vou de escala inexistente", assertFails(addDoc(col(ana), body({ kind: "declined", date: "2026-12-16", refId: "nada" }))));
await check("NÃO cria em nome de outra pessoa", assertFails(addDoc(col(ana), body({ uid: "bob" }))));
await check("NÃO cria tipo inventado", assertFails(addDoc(col(ana), body({ kind: "bonus" }))));
await check("NÃO cria já visto", assertFails(addDoc(col(ana), body({ seen: true }))));
await check("NÃO cria com hora do celular", assertFails(addDoc(col(ana), body({ createdAt: new Date("2020-01-01") }))));
await check("NÃO cria com data fora do formato", assertFails(addDoc(col(ana), body({ date: "18/12" }))));
await check("NÃO cria com motivo gigante", assertFails(addDoc(col(ana), body({ reason: "x".repeat(121) }))));
await check("NÃO cria com campo extra", assertFails(addDoc(col(ana), body({ valor: 10 }))));
await check("inativo NÃO cria", assertFails(addDoc(col(ex), body({ uid: "ex" }))));
await check("sem login NÃO cria", assertFails(addDoc(col(anon), body())));
await check("colaborador NÃO lê avisos", assertFails(getDoc(doc(ana, "absence_notices/n1"))));
await check("colaborador NÃO lista avisos", assertFails(getDocs(col(ana))));
await check("colaborador NÃO marca visto", assertFails(updateDoc(doc(ana, "absence_notices/n1"), { seen: true, seenAt: serverTimestamp() })));
await check("colaborador NÃO apaga", assertFails(deleteDoc(doc(ana, "absence_notices/n1"))));
await check("RH lista os não vistos", assertSucceeds(getDocs(query(col(admin), where("seen", "==", false)))));
await check("RH marca visto", assertSucceeds(updateDoc(doc(admin, "absence_notices/n1"), { seen: true, seenAt: serverTimestamp() })));
console.log(`\n${ok} ok, ${fail} falharam`);
await env.cleanup();
process.exit(fail ? 1 : 0);
