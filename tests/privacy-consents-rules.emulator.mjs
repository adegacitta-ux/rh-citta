// Regras do aceite de privacidade (privacy_consents).
// Roda no emulador (fora do `node --test`):
//   node tests/privacy-consents-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, serverTimestamp } from "firebase/firestore";
import { readFileSync } from "node:fs";

const env = await initializeTestEnvironment({
  projectId: "demo-rh-privacidade",
  firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 },
});
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/admin"), { active: true });
  await setDoc(doc(db, "privacy_consents/bob_2026-12-13"), { uid: "bob", email: "b@x.com", version: "2026-12-13", accepted: true, acceptedAt: new Date() });
});
const V = "2026-12-13";
const admin = env.authenticatedContext("admin").firestore();
const ana = env.authenticatedContext("ana", { email: "a@x.com", email_verified: true }).firestore();
const anon = env.unauthenticatedContext().firestore();
let ok = 0, fail = 0;
async function check(name, p) { try { await p; ok++; console.log("OK ", name); } catch (e) { fail++; console.log("FALHOU", name, e?.message || e); } }
const body = (extra = {}) => ({ uid: "ana", email: "a@x.com", version: V, accepted: true, acceptedAt: serverTimestamp(), ...extra });
const ref = (db, id = "ana_" + V) => doc(db, "privacy_consents", id);

await check("colaborador lê o próprio aceite ainda inexistente", assertSucceeds(getDoc(ref(ana))));
await check("colaborador NÃO lê aceite de outra pessoa", assertFails(getDoc(ref(ana, "bob_" + V))));
await check("colaborador NÃO lista aceites", assertFails(getDocs(collection(ana, "privacy_consents"))));
await check("sem login NÃO lê", assertFails(getDoc(ref(anon))));
await check("sem login NÃO cria", assertFails(setDoc(ref(anon), body())));
await check("NÃO cria com id de outra versão", assertFails(setDoc(ref(ana, "ana_2026-01-01"), body())));
await check("NÃO cria em nome de outra conta", assertFails(setDoc(ref(ana, "bob_2026-12-14"), body({ uid: "bob", version: "2026-12-14" }))));
await check("NÃO cria com e-mail de outra pessoa", assertFails(setDoc(ref(ana), body({ email: "x@x.com" }))));
await check("NÃO cria com accepted=false", assertFails(setDoc(ref(ana), body({ accepted: false }))));
await check("NÃO cria com data escolhida pelo celular", assertFails(setDoc(ref(ana), body({ acceptedAt: new Date("2020-01-01") }))));
await check("NÃO cria com campo extra", assertFails(setDoc(ref(ana), body({ ip: "1.2.3.4" }))));
await check("NÃO cria com versão fora do formato", assertFails(setDoc(ref(ana, "ana_v1"), body({ version: "v1" }))));
await check("colaborador cria o próprio aceite", assertSucceeds(setDoc(ref(ana), body())));
await check("colaborador lê o próprio aceite", assertSucceeds(getDoc(ref(ana))));
await check("NÃO regrava o aceite (sem update)", assertFails(setDoc(ref(ana), body())));
await check("NÃO edita o aceite", assertFails(updateDoc(ref(ana), { accepted: false })));
await check("NÃO apaga o aceite", assertFails(deleteDoc(ref(ana))));
await check("RH lista aceites da versão", assertSucceeds(getDocs(query(collection(admin, "privacy_consents"), where("version", "==", V)))));
await check("RH lê um aceite", assertSucceeds(getDoc(ref(admin, "bob_" + V))));
await check("RH NÃO edita aceite", assertFails(updateDoc(ref(admin, "bob_" + V), { accepted: false })));
await check("RH NÃO apaga aceite", assertFails(deleteDoc(ref(admin, "bob_" + V))));

await env.cleanup();
console.log(`\n${ok} OK, ${fail} FALHOU`);
process.exit(fail ? 1 : 0);
