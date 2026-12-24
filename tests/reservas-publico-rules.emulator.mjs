// Regras da página pública de reservas (reservation_public, reservation_counts, reservations do site).
// Roda no emulador (fora do `node --test`):
//   node tests/reservas-publico-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, writeBatch, runTransaction, serverTimestamp, deleteField } from "firebase/firestore";
import { readFileSync } from "node:fs";

const env = await initializeTestEnvironment({
  projectId: "demo-rh-reservas",
  firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 },
});

function spDate(offsetDays) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
function weekday(date) { const [y, m, d] = date.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
const D = spDate(3);           // data válida
const CLOSED = spDate(4);      // dia da semana fechado
const YESTERDAY = spDate(-1);
const FAR = spDate(31);        // um dia além da antecedência (30)
const LAST = spDate(30);       // último dia aceito
const config = {
  open: true, maxPeoplePerNight: 10, maxPeoplePerReservation: 6,
  times: ["19:00", "20:00"], closedWeekdays: [weekday(CLOSED)], daysAhead: 30,
  faq: [{ q: "Horário?", a: "18h à 0h" }]
};
async function seed(extra = {}) {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "admins/admin"), { active: true });
    await setDoc(doc(db, "reservation_public/config"), { ...config, ...extra });
    await setDoc(doc(db, "reservations/old"), { date: D, name: "Fulano", phone: "19999999999", people: 2, status: "pending" });
  });
}
await seed();
const admin = env.authenticatedContext("admin").firestore();
const ana = env.authenticatedContext("ana", { email: "a@x.com", email_verified: true }).firestore();
const anon = env.unauthenticatedContext().firestore();
let ok = 0, fail = 0;
async function check(name, p) { try { await p; ok++; console.log("OK ", name); } catch (e) { fail++; console.log("FALHOU", name, e?.message || e); } }

// Campo com valor undefined some do pedido (ex.: { time: undefined } = pedido sem horário).
const body = (extra = {}) => Object.fromEntries(Object.entries({
  source: "site", date: D, time: "20:00", name: "Maria Silva", phone: "19988887777", people: 4, note: "",
  status: "pending", privacyAccepted: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra
}).filter(([, value]) => value !== undefined));
// Reserva + contador numa gravação só (como a página faz).
function book(db, extra = {}, countPatch = null) {
  const data = body(extra);
  return runTransaction(db, async tx => {
    const cref = doc(db, "reservation_counts", data.date);
    const snap = await tx.get(cref);
    const current = snap.exists() ? snap.data().people : 0;
    const rref = doc(collection(db, "reservations"));
    tx.set(rref, data);
    tx.set(cref, { date: data.date, people: current + data.people, lastReservationId: rref.id, ...(countPatch ? countPatch(rref.id, current) : {}) });
  });
}

await check("público lê a configuração", assertSucceeds(getDoc(doc(anon, "reservation_public/config"))));
await check("público NÃO lista reservation_public", assertFails(getDocs(collection(anon, "reservation_public"))));
await check("público NÃO grava a configuração", assertFails(setDoc(doc(anon, "reservation_public/config"), { ...config, maxPeoplePerNight: 999 })));
await check("colaborador NÃO grava a configuração", assertFails(setDoc(doc(ana, "reservation_public/config"), config)));
await check("RH grava a configuração", assertSucceeds(setDoc(doc(admin, "reservation_public/config"), config)));
await check("público lê ocupação do dia (inexistente)", assertSucceeds(getDoc(doc(anon, "reservation_counts", D))));
await check("público NÃO lê reservas", assertFails(getDoc(doc(anon, "reservations/old"))));
await check("público NÃO lista reservas", assertFails(getDocs(collection(anon, "reservations"))));
await check("colaborador NÃO lê reservas", assertFails(getDoc(doc(ana, "reservations/old"))));
await check("público NÃO lista ocupação", assertFails(getDocs(collection(anon, "reservation_counts"))));

await check("público reserva 4 pessoas", assertSucceeds(book(anon)));
await check("ocupação do dia = 4", (async () => { const s = await getDoc(doc(anon, "reservation_counts", D)); if (s.data().people !== 4) throw new Error("people=" + s.data().people); })());
await check("público reserva mais 6 (chega a 10 = lotação)", assertSucceeds(book(anon, { people: 6 })));
await check("público pode enviar pedido acima da lotação (aguarda confirmação)", assertSucceeds(book(anon, { people: 1 })));
await seed();
await check("NÃO reserva sem somar no contador", assertFails(setDoc(doc(collection(anon, "reservations")), body())));
await check("NÃO soma menos que as pessoas da reserva", assertFails(book(anon, {}, () => ({ people: 1 }))));
await check("NÃO zera o contador", assertFails(book(anon, {}, () => ({ people: 0 }))));
await check("NÃO mexe no contador sem reserva nova", assertFails(setDoc(doc(anon, "reservation_counts", D), { date: D, people: 0, lastReservationId: "old" })));
await check("NÃO apaga contador (público)", assertFails(deleteDoc(doc(anon, "reservation_counts", D))));
await check("NÃO acima do máximo por reserva", assertFails(book(anon, { people: 7 })));
await check("NÃO com 0 pessoas", assertFails(book(anon, { people: 0 })));
await check("NÃO com horário fora da lista", assertFails(book(anon, { time: "23:00" })));
// Sem horário marcado (20/12/2026): pedido novo vem sem `time`; se vier, segue a lista da configuração.
await check("público reserva sem horário (chegada 17h–20h)", assertSucceeds(book(anon, { time: undefined })));
await check("NÃO com horário que não é texto", assertFails(book(anon, { time: 2000 })));
await check("NÃO sem horário e com campo extra", assertFails(book(anon, { time: undefined, arrival: "17h" })));
await check("NÃO em dia fechado", assertFails(book(anon, { date: CLOSED })));
await check("NÃO em data passada", assertFails(book(anon, { date: YESTERDAY })));
await check("NÃO além da antecedência", assertFails(book(anon, { date: FAR })));
await check("NÃO com status já confirmado", assertFails(book(anon, { status: "arrived" })));
await check("NÃO com source diferente", assertFails(book(anon, { source: "google" })));
await check("NÃO com campo extra", assertFails(book(anon, { peopleOverride: true })));
await check("NÃO com telefone com letras", assertFails(book(anon, { phone: "abc1234567" })));
await check("NÃO com data de criação inventada", assertFails(book(anon, { createdAt: new Date("2020-01-01") })));
await check("NÃO sem aceite de privacidade", assertFails(book(anon, { privacyAccepted: false })));
await check("público reserva no último dia da antecedência", assertSucceeds(book(anon, { date: LAST })));
// O relógio do emulador não muda: aqui confere conforme a hora real, e no fim com o limite trocado.
const spHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
await check(spHour < 20 ? "público reserva hoje (antes das 20h)" : "NÃO reserva hoje (depois das 20h)",
  (spHour < 20 ? assertSucceeds : assertFails)(book(anon, { date: spDate(0) })));
await check("público NÃO edita a reserva", assertFails(updateDoc(doc(anon, "reservations/old"), { people: 1 })));
await check("público NÃO apaga a reserva", assertFails(deleteDoc(doc(anon, "reservations/old"))));
await check("RH lê reservas do site", assertSucceeds(getDocs(collection(admin, "reservations"))));
// Cadastro de clientes (customers): só o RH, pela regra geral do fim do arquivo.
await check("RH grava cliente", assertSucceeds(setDoc(doc(admin, "customers/19999991234"), { name: "Ana", phone: "19999991234" })));
await check("RH lista clientes", assertSucceeds(getDocs(collection(admin, "customers"))));
await check("colaborador NÃO lê cliente", assertFails(getDoc(doc(ana, "customers/19999991234"))));
await check("colaborador NÃO lista clientes", assertFails(getDocs(collection(ana, "customers"))));
await check("colaborador NÃO grava cliente", assertFails(setDoc(doc(ana, "customers/19999991234"), { name: "X" })));
await check("público NÃO lê cliente", assertFails(getDoc(doc(anon, "customers/19999991234"))));
await check("público NÃO grava cliente", assertFails(setDoc(doc(anon, "customers/19999991234"), { name: "X" })));
await check("RH recusa pedido (cancelled + rejectedAt) e devolve lugares", assertSucceeds((async () => {
  const b = writeBatch(admin);
  b.update(doc(admin, "reservations/old"), { status: "cancelled", rejectedAt: serverTimestamp(), updatedAt: serverTimestamp() });
  b.set(doc(admin, "reservation_counts", spDate(0)), { date: spDate(0), people: 0, lastReservationId: "old" });
  await b.commit();
})()));
await check("RH cancela e devolve lugares", assertSucceeds((async () => {
  const b = writeBatch(admin);
  b.update(doc(admin, "reservations/old"), { status: "cancelled" });
  b.set(doc(admin, "reservation_counts", spDate(0)), { date: spDate(0), people: 0, lastReservationId: "old" });
  await b.commit();
})()));

// Reservas digitadas na agenda (função lotacaoDaAgenda) também ocupam a lotação.
await seed();
await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "reservation_calendar_counts", D), { date: D, people: 7, reservations: 2 }); });
await check("público lê lotação da agenda (1 dia)", assertSucceeds(getDoc(doc(anon, "reservation_calendar_counts", D))));
await check("público NÃO lista lotação da agenda", assertFails(getDocs(collection(anon, "reservation_calendar_counts"))));
await check("público NÃO grava lotação da agenda", assertFails(setDoc(doc(anon, "reservation_calendar_counts", D), { date: D, people: 0, reservations: 0 })));
await check("colaborador NÃO grava lotação da agenda", assertFails(setDoc(doc(ana, "reservation_calendar_counts", D), { date: D, people: 0, reservations: 0 })));
await check("agenda 7 + site 3 = 10 cabe", assertSucceeds(book(anon, { people: 3 })));
await check("agenda lotada ainda recebe pedido sujeito à confirmação", assertSucceeds(book(anon, { people: 1 })));
await check("outro dia sem agenda continua livre", assertSucceeds(book(anon, { date: LAST, people: 6 })));
await check("RH zera a lotação da agenda", assertSucceeds(setDoc(doc(admin, "reservation_calendar_counts", D), { date: D, people: 0, reservations: 0 })));
await check("depois de zerar cabe de novo", assertSucceeds(book(anon, { people: 1 })));

await seed({ open: false });
await check("NÃO reserva com página fechada", assertFails(book(anon)));
await seed({ closedWeekdays: [weekday(D)] });
await check("dia da semana (domingo=0) confere com o celular", assertFails(book(anon)));

// Dias sem expediente (22/12/2026): closedDates = { data: motivo }. Sem o campo, tudo segue como antes.
await seed({ closedDates: { [D]: "", [LAST]: "Natal" } });
await check("NÃO em data sem expediente", assertFails(book(anon)));
await check("NÃO em data sem expediente com motivo", assertFails(book(anon, { date: LAST })));
await check("data que não foi marcada continua aberta", assertSucceeds(book(anon, { date: spDate(5) })));
await check("público NÃO marca dia sem expediente", assertFails(setDoc(doc(anon, "reservation_public/config"), { closedDates: {} }, { merge: true })));
await check("colaborador NÃO marca dia sem expediente", assertFails(setDoc(doc(ana, "reservation_public/config"), { closedDates: {} }, { merge: true })));
await check("RH desmarca o dia", assertSucceeds(setDoc(doc(admin, "reservation_public/config"), { closedDates: { [D]: deleteField() } }, { merge: true })));
await check("depois de desmarcar aceita de novo", assertSucceeds(book(anon)));
await check("a outra data segue fechada", assertFails(book(anon, { date: LAST })));

// Limite do próprio dia: mesmas regras com o 20 trocado pela hora atual (já passou) e pela seguinte (ainda não).
const rulesText = readFileSync(process.argv[2], "utf8");
const cutoff = ".hours() < 20)";
await check("regra das 20h existe uma vez", (async () => { if (rulesText.split(cutoff).length !== 2) throw new Error("não achei a regra"); })());
for (const [limit, accepts] of [[spHour, false], [spHour + 1, true]]) {
  const other = await initializeTestEnvironment({
    projectId: "demo-rh-reservas-limite-" + (accepts ? "antes" : "depois"),
    firestore: { rules: rulesText.replace(cutoff, ".hours() < " + limit + ")"), host: "127.0.0.1", port: 8080 },
  });
  await other.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "reservation_public/config"), { ...config, closedWeekdays: [] }); });
  const visitor = other.unauthenticatedContext().firestore();
  await check((accepts ? "antes" : "NÃO depois") + " do limite: reserva para hoje", (accepts ? assertSucceeds : assertFails)(book(visitor, { date: spDate(0) })));
  await check((accepts ? "antes" : "depois") + " do limite: amanhã continua aberto", assertSucceeds(book(visitor, { date: spDate(1) })));
  await other.cleanup();
}

await env.cleanup();
console.log(`\n${ok} OK, ${fail} FALHOU`);
process.exit(fail ? 1 : 0);
