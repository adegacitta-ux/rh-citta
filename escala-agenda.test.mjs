import test from "node:test";
import assert from "node:assert/strict";
import { createAgendaSync, buildDailyAgenda, shiftDates, availabilityDates, handmadeEntry, buildBirthday, birthdayEventId, dailyAgendaEventId, closedDatesChanged, upcomingClosedDates, SYNC_DOC } from "./functions/escala-agenda.mjs";

const TODAY = "2026-12-22", D = "2026-12-23";
const FieldValue = { serverTimestamp: () => "agora", delete: () => undefined };

function fakeEnv(initial = {}, events = []) {
  const store = new Map(Object.entries(initial)), google = new Map(events.map(e => [e.id, { etag: "1", ...e }])), log = [];
  const snap = path => ({ id: path.split("/")[1], exists: store.has(path), data: () => store.get(path) });
  const query = (name, tests) => ({
    where: (f, op, v) => query(name, [...tests, d => op === "==" ? d[f] === v : d[f] >= v]),
    get: async () => ({ docs: [...store.keys()].filter(k => k.startsWith(name + "/") && tests.every(t => t(store.get(k)))).map(snap) })
  });
  const db = {
    collection: name => query(name, []),
    doc: path => ({
      get: async () => snap(path), delete: async () => { store.delete(path); },
      set: async (data, opt) => { store.set(path, { ...(opt?.merge ? store.get(path) : {}), ...data }); }
    })
  };
  const env = { store, google, log, status: null, beforeWrite: null };
  let tag = 1;
  const calendar = async (method, url, data, headers = {}) => {
    if (env.status) return { status: env.status, data: {} };
    const u = new URL(url), id = u.pathname.split("/events/")[1];
    if (method === "GET" && !id) {
      const [key, value] = (u.searchParams.get("privateExtendedProperty") || "").split("=");
      const items = [...google.values()].filter(e => e.status !== "cancelled" && (!key || e.extendedProperties?.private?.[key] === value));
      return { status: 200, data: { items: structuredClone(items) } };
    }
    if (method === "GET") return google.has(id) ? { status: 200, data: google.get(id) } : { status: 404, data: {} };
    if (env.beforeWrite) { const run = env.beforeWrite; env.beforeWrite = null; run(); }
    log.push(method);
    if (method === "POST") {
      if (google.has(data.id)) return { status: 409, data: {} };
      google.set(data.id, { ...data, etag: String(++tag) });
      return { status: 200, data: google.get(data.id) };
    }
    const cur = google.get(id);
    if (!cur) return { status: 404, data: {} };
    if (headers["If-Match"] && headers["If-Match"] !== cur.etag) return { status: 412, data: {} };
    if (method === "DELETE") { cur.status = "cancelled"; return { status: 204, data: "" }; }
    google.set(id, { ...cur, ...data, etag: String(++tag) });
    return { status: 200, data: google.get(id) };
  };
  env.sync = createAgendaSync({ db, calendar, FieldValue });
  return env;
}
const base = () => ({
  "employees/ana": { fullName: "Ana Souza", status: "active" }, "employees/bia": { fullName: "Bia Lima", status: "active" },
  "employees/leo": { fullName: "Leo", status: "inactive" },
  "shifts/s1": { uid: "ana", date: D, start: "18:00", end: "00:30", role: "Salão", status: "scheduled", responseStatus: "confirmed" }
});
const evId = dailyAgendaEventId(D);

test("evento do dia: escala, resposta, motivo; cancelado e inativo ficam fora", () => {
  const people = new Map([["ana", { fullName: "Ana", status: "active" }], ["bia", { fullName: "Bia", status: "active" }], ["leo", { fullName: "Leo", status: "inactive" }]]);
  const day = buildDailyAgenda(D, [{ uid: "ana", start: "18:00", end: "00:30", role: "Bar" }, { uid: "leo" }, { uid: "bia", status: "cancelled" }], [{ uid: "bia", reason: "Prova" }], people);
  assert.equal(day.event.summary, "Equipe Città • 1 escalado(s) • 1 indisponível(is)");
  assert.match(day.event.description, /• Ana — 18:00 às 00:30 \(dia seguinte\) — Bar — PENDENTE/);
  assert.match(day.event.description, /• Bia — informou no app — motivo: Prova/);
  assert.equal(day.event.end.date, "2026-12-24");
  assert.equal(buildDailyAgenda(D, [{ uid: "leo" }], [], people), null);
});

test("só reage ao que aparece na agenda; mudança de data atualiza os dois dias", () => {
  const s = { uid: "ana", date: D, status: "scheduled" };
  assert.deepEqual(shiftDates(s, { ...s, updatedAt: 1 }), []);
  assert.deepEqual(shiftDates(s, { ...s, responseStatus: "confirmed" }), [D]);
  assert.deepEqual(shiftDates(s, { ...s, date: "2026-12-24" }), [D, "2026-12-24"]);
  assert.deepEqual(availabilityDates(s, undefined), [D]);
});

test("cria, atualiza no mesmo evento e apaga quando o dia esvazia", async () => {
  const env = fakeEnv(base());
  await env.sync.syncDates([D], TODAY);
  assert.deepEqual([...env.google.keys()], [evId]);
  assert.equal(env.store.get(SYNC_DOC).lastSyncAt, "agora");
  assert.equal(env.store.get(SYNC_DOC).auto, true);
  env.store.get("shifts/s1").responseStatus = "declined";
  await env.sync.syncDates([D], TODAY);
  assert.match(env.google.get(evId).description, /RECUSADO/);
  await env.sync.syncDates([D], TODAY);
  assert.deepEqual(env.log, ["POST", "PATCH"]); // sem mudança, não grava
  env.store.get("shifts/s1").status = "cancelled";
  await env.sync.syncDates([D], TODAY);
  assert.equal(env.google.get(evId).status, "cancelled");
  assert.equal(env.store.has("calendar_daily_events/" + D), false);
  env.store.get("shifts/s1").status = "scheduled";
  await env.sync.syncDates([D], TODAY); // evento apagado antes volta, sem duplicar
  assert.equal(env.google.get(evId).status, "confirmed");
  assert.equal(env.google.size, 1);
});

test("reaproveita o evento criado pelo botão da tela, mesmo com outro id", async () => {
  const env = fakeEnv(base(), [{ id: "antigo", summary: "x", extendedProperties: { private: { rhDailyAgendaDate: D } } }]);
  await env.sync.syncAll(TODAY);
  assert.deepEqual([...env.google.keys()], ["antigo"]);
  assert.match(env.google.get("antigo").description, /Ana Souza/);
});

test("duas alterações juntas: a gravação velha não apaga a nova", async () => {
  const env = fakeEnv(base());
  await env.sync.syncDates([D], TODAY);
  env.store.get("shifts/s1").role = "Bar";
  env.beforeWrite = () => { env.store.get("shifts/s1").role = "Cozinha"; env.google.get(evId).etag = "outra"; };
  await env.sync.syncDates([D], TODAY);
  assert.match(env.google.get(evId).description, /Cozinha/);
});

test("dias passados não mudam", () => {
  assert.equal(fakeEnv(base()).sync.syncDates(["2026-12-20"], TODAY), null);
});

test("evento digitado no Google entra uma vez e não volta depois de apagado no RH", async () => {
  const env = fakeEnv(base(), [
    { id: "m1", summary: "Indisponível • bia lima", description: "Viagem", start: { date: D } },
    { id: "m2", summary: "Escala - Bia Lima", start: { dateTime: "2026-12-24T18:00:00-03:00" }, end: { dateTime: "2026-12-24T23:00:00-03:00" } },
    { id: "m3", summary: "Escala • Fulano", start: { dateTime: "2026-12-24T18:00:00-03:00" }, end: { dateTime: "2026-12-24T23:00:00-03:00" } }]);
  const first = await env.sync.syncAll(TODAY);
  assert.equal(first.imported, 2);
  assert.equal(env.store.get("availability/bia_" + D).reason, "Viagem");
  assert.equal(env.store.get("shifts/google_m2").start, "18:00");
  env.store.delete("availability/bia_" + D);
  const second = await env.sync.syncAll(TODAY);
  assert.equal(second.imported, 0);
  assert.doesNotMatch(env.google.get(evId).description, /Viagem/);
  assert.equal(handmadeEntry(env.google.get("m1"), new Map()), null);
});

test("sem acesso à agenda: guarda o motivo e mantém a última data", async () => {
  const env = fakeEnv({ ...base(), [SYNC_DOC]: { lastSyncAt: "antes" } });
  env.status = 404;
  await assert.rejects(env.sync.syncAll(TODAY), e => e.noAccess === true);
  assert.equal(env.store.get(SYNC_DOC).lastSyncAt, "antes");
  assert.equal(env.store.get(SYNC_DOC).lastError, "sem_acesso");
  env.status = 503;
  await assert.rejects(env.sync.syncAll(TODAY), e => e.noAccess === false);
});

test("aniversário: dia e mês, todo ano, sem ano de nascimento", () => {
  const ana = { fullName: "Ana Souza", status: "active", birthDate: "1998-01-06" };
  const ev = buildBirthday("ana", ana, "2026");
  assert.equal(ev.summary, "🎂 Aniversário • Ana Souza");
  assert.deepEqual([ev.start.date, ev.end.date, ev.recurrence[0]], ["2026-01-06", "2026-01-07", "RRULE:FREQ=YEARLY"]);
  assert.doesNotMatch(JSON.stringify(ev), /1998/);
  assert.equal(buildBirthday("ana", { ...ana, birthday: "16/03" }, "2026").start.date, "2026-03-16");
  assert.match(buildBirthday("ana", { ...ana, birthday: "29/02" }, "2026").recurrence[0], /BYMONTHDAY=-1/);
  assert.equal(buildBirthday("ana", { ...ana, birthday: "31/02" }, "2026"), null);
  assert.equal(buildBirthday("ana", { ...ana, birthDate: "" }, "2026"), null);
  assert.equal(buildBirthday("ana", { ...ana, status: "inactive" }, "2026"), null);
  assert.match(birthdayEventId("AbC_9"), /^[a-v0-9]+$/);
});

test("aniversário: cria uma vez, acompanha a ficha e sai quando a pessoa é inativada", async () => {
  const env = fakeEnv(base()), id = birthdayEventId("ana"), ana = env.store.get("employees/ana");
  ana.birthday = "06/01";
  assert.equal((await env.sync.syncAll(TODAY)).birthdays, 1);
  assert.equal((await env.sync.syncAll(TODAY)).birthdays, 0);
  ana.birthday = "07/01";
  await env.sync.syncAll(TODAY);
  assert.equal(env.google.get(id).start.date, "2026-01-07");
  ana.status = "inactive";
  await env.sync.syncAll(TODAY);
  assert.equal(env.google.get(id).status, "cancelled");
  ana.status = "active";
  await env.sync.syncAll(TODAY);
  assert.equal(env.google.get(id).status, "confirmed");
});

test("título não conta quem recusou, mas a lista mostra; todos recusaram mantém o evento", () => {
  const people = new Map([["ana", { fullName: "Ana", status: "active" }], ["bia", { fullName: "Bia", status: "active" }]]);
  const day = buildDailyAgenda(D, [{ uid: "ana" }, { uid: "bia", responseStatus: "declined" }], [], people);
  assert.equal(day.event.summary, "Equipe Città • 1 escalado(s) • 0 indisponível(is)");
  assert.match(day.event.description, /• Bia — .*RECUSADO/);
  assert.equal(buildDailyAgenda(D, [{ uid: "bia", responseStatus: "declined" }], [], people).event.summary, "Equipe Città • 0 escalado(s) • 0 indisponível(is)");
});

test("dia sem expediente: marca, mantém quem está na escala e volta ao normal", async () => {
  const EMPTY = "2026-12-25", CONFIG = "reservation_public/config";
  const env = fakeEnv({ ...base(), [CONFIG]: { open: true, closedDates: { [D]: "Natal", [EMPTY]: "", "2026-12-01": "passado" } } });
  await env.sync.syncAll(TODAY);
  assert.equal(env.google.get(evId).summary, "🚫 Sem expediente (Natal) • 1 escalado(s) • 0 indisponível(is)");
  assert.match(env.google.get(evId).description, /SEM EXPEDIENTE \(NATAL\)\n\nESCALAS\n• Ana Souza/);
  assert.equal(env.google.get(dailyAgendaEventId(EMPTY)).summary, "🚫 Sem expediente");
  assert.equal(env.google.has(dailyAgendaEventId("2026-12-01")), false);
  const writes = env.log.length;
  await env.sync.syncAll(TODAY);
  await env.sync.syncDates([D, EMPTY], TODAY);
  assert.equal(env.log.length, writes); // nada mudou, nada é regravado

  const before = env.store.get(CONFIG);
  env.store.set(CONFIG, { open: true, closedDates: {} });
  const dates = closedDatesChanged(before, env.store.get(CONFIG));
  assert.deepEqual(dates, ["2026-12-01", D, EMPTY]);
  await env.sync.syncDates(dates, TODAY);
  assert.equal(env.google.get(evId).summary, "Equipe Città • 1 escalado(s) • 0 indisponível(is)");
  assert.equal(env.google.get(dailyAgendaEventId(EMPTY)).status, "cancelled");
});

test("closedDatesChanged: motivo trocado conta; outras mudanças da página não", () => {
  assert.deepEqual(closedDatesChanged({ closedDates: { [D]: "" } }, { closedDates: { [D]: "Natal" } }), [D]);
  assert.deepEqual(closedDatesChanged({ open: true, closedDates: { [D]: "x" } }, { open: false, closedDates: { [D]: "x" } }), []);
  assert.deepEqual(closedDatesChanged(undefined, { open: true }), []);
});

test("site recebe só as datas fechadas de hoje em diante, e nada mais da configuração", () => {
  const config = { open: true, maxPeoplePerNight: 80, closedDates: { "2026-12-27": "", "2026-12-21": "Passou", "2026-12-22": " Natal ", lixo: "x" } };
  assert.deepEqual(upcomingClosedDates(config, TODAY), { "2026-12-22": "Natal", "2026-12-27": "" });
  assert.deepEqual(upcomingClosedDates(undefined, TODAY), {});
});
