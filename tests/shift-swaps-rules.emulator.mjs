// Regras da troca de escala (shift_swaps).
// Roda no emulador (fora do `node --test`):
//   npx firebase emulators:exec --only firestore --project demo-rh-troca "node tests/shift-swaps-rules.emulator.mjs firestore.rules"
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, serverTimestamp, writeBatch } from "firebase/firestore";
import { readFileSync } from "node:fs";

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080").split(":");
const env = await initializeTestEnvironment({
  projectId: "demo-rh-troca",
  firestore: { rules: readFileSync(process.argv[2], "utf8"), host, port: Number(port) },
});
const FUT = "2099-01-10", PAST = "2020-01-10";
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/admin"), { active: true });
  for (const id of ["ana", "bia", "caio"]) await setDoc(doc(db, "employees/" + id), { uid: id, status: "active", linkedUid: null, fullName: id });
  await setDoc(doc(db, "employees/ex"), { uid: "ex", status: "inactive", linkedUid: null });
  const shift = (uid, date, extra = {}) => ({ uid, date, start: "19:00", end: "23:00", role: "Garçom", status: "scheduled", responseStatus: "confirmed", createdAt: new Date(), createdBy: "admin", ...extra });
  await setDoc(doc(db, "shifts/s1"), shift("ana", FUT));
  await setDoc(doc(db, "shifts/s2"), shift("ana", FUT, { status: "cancelled" }));
  await setDoc(doc(db, "shifts/s3"), shift("ana", FUT, { responseStatus: "declined" }));
  await setDoc(doc(db, "shifts/s4"), shift("ana", PAST));
  await setDoc(doc(db, "shifts/s5"), shift("bia", FUT));
  await setDoc(doc(db, "shifts/s6"), shift("ana", FUT));
});
const admin = env.authenticatedContext("admin").firestore();
const ana = env.authenticatedContext("ana").firestore();
const bia = env.authenticatedContext("bia").firestore();
const caio = env.authenticatedContext("caio").firestore();
const ex = env.authenticatedContext("ex").firestore();
const anon = env.unauthenticatedContext().firestore();
let ok = 0, fail = 0;
async function check(name, p) { try { await p; ok++; console.log("OK ", name); } catch (e) { fail++; console.log("FALHOU", name, e?.message || e); } }
const req = (shiftId, extra = {}) => ({ shiftId, date: FUT, start: "19:00", end: "23:00", role: "Garçom", fromId: "ana", fromName: "Ana", toId: null, toName: null, note: "", status: "open", createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra });
const sw = (db, id) => doc(db, "shift_swaps/" + id);

// Pedir
await check("NÃO pede troca de escala de outra pessoa", assertFails(setDoc(sw(ana, "s5"), req("s5"))));
await check("NÃO pede troca de escala cancelada", assertFails(setDoc(sw(ana, "s2"), req("s2"))));
await check("NÃO pede troca de escala recusada", assertFails(setDoc(sw(ana, "s3"), req("s3"))));
await check("NÃO pede troca de escala passada", assertFails(setDoc(sw(ana, "s4"), req("s4", { date: PAST }))));
await check("NÃO pede com horário diferente da escala", assertFails(setDoc(sw(ana, "s1"), req("s1", { start: "18:00" }))));
await check("NÃO pede já aceito", assertFails(setDoc(sw(ana, "s1"), req("s1", { status: "accepted", toId: "bia", toName: "Bia" }))));
await check("NÃO pede com hora do celular", assertFails(setDoc(sw(ana, "s1"), req("s1", { createdAt: new Date() }))));
await check("NÃO pede com campo extra", assertFails(setDoc(sw(ana, "s1"), req("s1", { valor: 1 }))));
await check("NÃO pede com recado gigante", assertFails(setDoc(sw(ana, "s1"), req("s1", { note: "x".repeat(121) }))));
await check("inativo NÃO pede", assertFails(setDoc(sw(ex, "s1"), req("s1", { fromId: "ex" }))));
await check("sem login NÃO pede", assertFails(setDoc(sw(anon, "s1"), req("s1"))));
await check("Ana pede troca da própria escala", assertSucceeds(setDoc(sw(ana, "s1"), req("s1", { note: "médico" }))));
// Ver
await check("colega vê pedidos abertos", assertSucceeds(getDocs(query(collection(bia, "shift_swaps"), where("status", "==", "open")))));
await check("sem login NÃO vê", assertFails(getDocs(query(collection(anon, "shift_swaps"), where("status", "==", "open")))));
await check("colaborador NÃO lista tudo sem filtro", assertFails(getDocs(collection(bia, "shift_swaps"))));
// Aceitar
await check("Ana NÃO aceita o próprio pedido", assertFails(updateDoc(sw(ana, "s1"), { status: "accepted", toId: "ana", toName: "Ana", updatedAt: serverTimestamp() })));
await check("Bia NÃO aceita em nome de outro", assertFails(updateDoc(sw(bia, "s1"), { status: "accepted", toId: "caio", toName: "Caio", updatedAt: serverTimestamp() })));
await check("Bia NÃO muda a data ao aceitar", assertFails(updateDoc(sw(bia, "s1"), { status: "accepted", toId: "bia", toName: "Bia", date: "2099-02-01", updatedAt: serverTimestamp() })));
await check("Bia NÃO aprova", assertFails(updateDoc(sw(bia, "s1"), { status: "approved", toId: "bia", toName: "Bia", updatedAt: serverTimestamp() })));
await check("Bia aceita cobrir", assertSucceeds(updateDoc(sw(bia, "s1"), { status: "accepted", toId: "bia", toName: "Bia", updatedAt: serverTimestamp() })));
await check("Caio NÃO aceita pedido já aceito", assertFails(updateDoc(sw(caio, "s1"), { status: "accepted", toId: "caio", toName: "Caio", updatedAt: serverTimestamp() })));
await check("Caio NÃO lê pedido aceito por outra", assertFails(getDoc(sw(caio, "s1"))));
await check("Bia lê o pedido que aceitou", assertSucceeds(getDoc(sw(bia, "s1"))));
await check("Bia NÃO pega a escala sozinha", assertFails(updateDoc(doc(bia, "shifts/s1"), { uid: "bia" })));
// Desistir
await check("Bia desiste e o pedido volta a abrir", assertSucceeds(updateDoc(sw(bia, "s1"), { status: "open", toId: null, toName: null, updatedAt: serverTimestamp() })));
await check("Caio aceita depois", assertSucceeds(updateDoc(sw(caio, "s1"), { status: "accepted", toId: "caio", toName: "Caio", updatedAt: serverTimestamp() })));
await check("Bia NÃO desiste pelo Caio", assertFails(updateDoc(sw(bia, "s1"), { status: "open", toId: null, toName: null, updatedAt: serverTimestamp() })));
// RH aprova (lote: escala + troca)
await check("RH aprova: escala passa para o Caio", assertSucceeds((async () => {
  const b = writeBatch(admin);
  b.update(doc(admin, "shifts/s1"), { uid: "caio", responseStatus: "confirmed", responseAt: serverTimestamp(), swappedFromUid: "ana", swapId: "s1", updatedAt: serverTimestamp() });
  b.update(sw(admin, "s1"), { status: "approved", decidedAt: serverTimestamp(), decidedBy: "admin", updatedAt: serverTimestamp() });
  await b.commit();
})()));
await check("Ana NÃO cancela depois de aprovado", assertFails(updateDoc(sw(ana, "s1"), { status: "cancelled", updatedAt: serverTimestamp() })));
await check("Ana NÃO reabre aprovado", assertFails(setDoc(sw(ana, "s1"), req("s1"))));
// Cancelar e reabrir
await check("Ana pede troca de outra escala", assertSucceeds(setDoc(sw(ana, "s6"), req("s6"))));
await check("Bia NÃO cancela pedido da Ana", assertFails(updateDoc(sw(bia, "s6"), { status: "cancelled", updatedAt: serverTimestamp() })));
await check("Ana cancela", assertSucceeds(updateDoc(sw(ana, "s6"), { status: "cancelled", updatedAt: serverTimestamp() })));
await check("Ana reabre mantendo createdAt", assertSucceeds((async () => {
  const old = (await getDoc(sw(ana, "s6"))).data();
  await setDoc(sw(ana, "s6"), req("s6", { createdAt: old.createdAt }));
})()));
await check("RH recusa", assertSucceeds(updateDoc(sw(admin, "s6"), { status: "rejected", decidedAt: serverTimestamp(), decidedBy: "admin", updatedAt: serverTimestamp() })));
await check("ninguém apaga (colaborador)", assertFails(deleteDoc(sw(ana, "s6"))));
await check("ninguém apaga (RH)", assertFails(deleteDoc(sw(admin, "s6"))));
console.log(`\n${ok} ok, ${fail} falharam`);
await env.cleanup();
process.exit(fail ? 1 : 0);
