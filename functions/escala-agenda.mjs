// Cópia automática das escalas e indisponibilidades para a agenda "RH Città — Freelancers".
// Um evento de dia inteiro por data, com o mesmo formato, marca e id que o botão da tela Escala usa:
// os dois podem rodar juntos sem duplicar. Banco e agenda entram por parâmetro (testes sem Google).
import { plusDays, isValidCalendarDate } from "./agenda.mjs";

export const FREELANCERS_CALENDAR_ID = "ac50356cd90665aa4e6c514e28e22dc641a7909d268acaa10eeee732febcd7c0@group.calendar.google.com";
export const SYNC_DOC = "app_settings/agenda_freelancers";
const TIME_ZONE = "America/Sao_Paulo";
const BASE = "https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(FREELANCERS_CALENDAR_ID) + "/events";

const isDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
export const dailyAgendaEventId = date => "rhagenda" + date.replace(/-/g, "");

function changedDates(before, after, fields) {
  if (before && after && fields.every(key => (before[key] ?? "") === (after[key] ?? ""))) return [];
  return [...new Set([before?.date, after?.date])].filter(isDate);
}
export const shiftDates = (before, after) => changedDates(before, after, ["date", "uid", "start", "end", "role", "status", "responseStatus"]);
export const availabilityDates = (before, after) => changedDates(before, after, ["date", "uid", "reason", "status"]);

// Dias sem expediente marcados em Reservas: reservation_public/config, closedDates { "AAAA-MM-DD": motivo }.
export const CLOSED_DOC = "reservation_public/config";
export function closedDatesOf(config) {
  const raw = config?.closedDates;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.keys(raw).filter(isDate).map(date => [date, typeof raw[date] === "string" ? raw[date].trim().slice(0, 60) : ""]));
}
// O que o site cittaboteco.com.br pode saber: só as datas de hoje em diante e o motivo, que já é público.
export function upcomingClosedDates(config, today) {
  return Object.fromEntries(Object.entries(closedDatesOf(config)).filter(([date]) => date >= today).sort());
}
// Datas marcadas, desmarcadas ou com motivo trocado entre duas versões da configuração.
export function closedDatesChanged(before, after) {
  const a = closedDatesOf(before), b = closedDatesOf(after);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(date => a[date] !== b[date]).sort();
}

function timeLabel(shift) {
  if (!shift.start || !shift.end) return "Horário não definido";
  return shift.start + " às " + shift.end + (shift.end < shift.start ? " (dia seguinte)" : "");
}

// Monta o evento do dia; null quando não sobra escala nem indisponibilidade de colaborador ativo.
// closed: motivo do dia sem expediente ("" = sem motivo; undefined = dia normal). Dia fechado sempre tem evento.
export function buildDailyAgenda(date, shifts, availability, employees, closed) {
  const isClosed = closed !== undefined;
  const active = item => item.status !== "cancelled" && employees.get(item.uid)?.status === "active";
  const name = item => employees.get(item.uid).fullName || "Freelancer";
  const work = shifts.filter(active).map(s => ({ ...s, name: name(s), start: s.start || "", end: s.end || "" }))
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  const off = availability.filter(active).map(a => ({ ...a, name: name(a) })).sort((a, b) => a.name.localeCompare(b.name));
  if (!work.length && !off.length && !isClosed) return null;
  // O título conta só quem não recusou; quem recusou continua na lista, como RECUSADO.
  const coming = work.filter(s => s.responseStatus !== "declined").length;
  const answer = { confirmed: "CONFIRMADO", declined: "RECUSADO" };
  const counts = coming + " escalado(s) • " + off.length + " indisponível(is)";
  const closedLabel = "Sem expediente" + (closed ? " (" + closed + ")" : "");
  const lines = ["EQUIPE CITTA — " + date, "", ...(isClosed ? [closedLabel.toUpperCase(), ""] : []), "ESCALAS",
    ...(work.length ? work.map(s => "• " + s.name + " — " + timeLabel(s) + (s.role ? " — " + s.role : "") + " — " + (answer[s.responseStatus] || "PENDENTE")) : ["Nenhuma escala cadastrada."]),
    "", "INDISPONIBILIDADES",
    ...(off.length ? off.map(a => "• " + a.name + " — " + (a.syncSource === "google" ? "marcado na agenda" : "informou no app") + " — motivo: " + (String(a.reason || "").trim() || "não informado")) : ["Nenhuma indisponibilidade informada."]),
    "", "RH_CITTA_DAILY_AGENDA:" + date];
  return {
    shiftCount: coming, availabilityCount: off.length,
    event: {
      summary: isClosed ? "🚫 " + closedLabel + (work.length || off.length ? " • " + counts : "") : "Equipe Città • " + counts,
      description: lines.join("\n"), start: { date }, end: { date: plusDays(date, 1) },
      extendedProperties: { private: { rhDailyAgendaDate: date, rhSource: "rh-citta", rhType: "daily-agenda" } }
    }
  };
}

// Aniversário: um evento por colaborador ativo, repetido todo ano, sem idade nem ano de nascimento.
// O RH guarda "DD/MM" (birthday) ou a data de nascimento (birthDate), nessa ordem, como na tela Hoje.
export const birthdayEventId = uid => "rhaniver" + Buffer.from(String(uid), "utf8").toString("hex");
export function buildBirthday(uid, employee, year) {
  if (employee?.status !== "active" || !String(employee.fullName || "").trim()) return null;
  const short = /^(\d{2})\/(\d{2})$/.exec(employee.birthday || ""), full = /^\d{4}-(\d{2})-(\d{2})/.exec(employee.birthDate || "");
  const [day, month] = short ? [short[1], short[2]] : full ? [full[2], full[1]] : [];
  const leap = month === "02" && day === "29"; // fora do ano bissexto, cai no último dia de fevereiro
  const date = year + "-" + month + "-" + (leap ? "28" : day);
  if (!day || !isValidCalendarDate(date)) return null;
  return {
    summary: "🎂 Aniversário • " + employee.fullName.trim(), start: { date }, end: { date: plusDays(date, 1) },
    recurrence: ["RRULE:FREQ=YEARLY" + (leap ? ";BYMONTH=2;BYMONTHDAY=-1" : "")], transparency: "transparent",
    extendedProperties: { private: { rhType: "birthday", rhSource: "rh-citta", rhBirthday: day + "/" + month } }
  };
}

const privateOf = event => event.extendedProperties?.private || {};
const sameEvent = (event, wanted) => event.summary === wanted.summary && (event.description || "") === wanted.description;
const normalizeName = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

// Evento digitado à mão no Google: "Escala • Nome" (com horário) ou "Indisponível • Nome" (dia inteiro).
export function handmadeEntry(event, employees) {
  const meta = privateOf(event);
  if (event.status === "cancelled" || meta.rhShiftId || meta.rhAvailabilityId || meta.rhDailyAgendaDate || meta.rhImportedId) return null;
  const find = name => [...employees].find(([, e]) => e.status === "active" && normalizeName(e.fullName) === normalizeName(name))?.[0];
  const note = String(event.description || "").trim();
  const off = String(event.summary || "").match(/^Indisponível\s*[•-]\s*(.+)$/i);
  if (off && event.start?.date) {
    const uid = find(off[1]), date = event.start.date;
    return uid ? { path: "availability/" + uid + "_" + date, data: { uid, date, reason: note, status: "reported" } } : null;
  }
  const work = String(event.summary || "").match(/^Escala\s*[•-]\s*(.+)$/i);
  if (!work || !event.start?.dateTime || !event.end?.dateTime) return null;
  const uid = find(work[1]);
  if (!uid) return null;
  const start = new Date(event.start.dateTime), end = new Date(event.end.dateTime);
  const hour = value => value.toLocaleTimeString("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });
  return { path: "shifts/google_" + event.id, data: {
    uid, date: start.toLocaleDateString("en-CA", { timeZone: TIME_ZONE }), start: hour(start), end: hour(end), role: note, status: "scheduled", createdBy: "google-agenda"
  } };
}

export class CalendarError extends Error {
  constructor(action, res) {
    super("Não foi possível " + action + " (" + res.status + ")");
    const reason = res.data?.error?.errors?.[0]?.reason || "";
    // Agenda não compartilhada com a função: repetir não resolve, só o compartilhamento.
    this.noAccess = res.status === 404 || (res.status === 403 && !/limit|quota/i.test(reason));
  }
}

export function createAgendaSync({ db, calendar, FieldValue }) {
  async function listEvents(filters) {
    const events = [];
    let pageToken = "";
    do {
      const params = new URLSearchParams({ singleEvents: "true", maxResults: "2500", showDeleted: "false", ...filters });
      if (pageToken) params.set("pageToken", pageToken);
      const res = await calendar("GET", BASE + "?" + params);
      if (res.status !== 200) throw new CalendarError("ler a agenda", res);
      events.push(...(res.data.items || []));
      pageToken = res.data.nextPageToken || "";
    } while (pageToken);
    return events;
  }

  async function loadDay(date) {
    const [shiftSnap, offSnap, config] = await Promise.all([...["shifts", "availability"].map(name => db.collection(name).where("date", "==", date).get()), db.doc(CLOSED_DOC).get()]);
    const shifts = shiftSnap.docs.map(d => d.data()), off = offSnap.docs.map(d => d.data());
    const uids = [...new Set([...shifts, ...off].map(item => item.uid).filter(Boolean))];
    const people = await Promise.all(uids.map(uid => db.doc("employees/" + uid).get()));
    return buildDailyAgenda(date, shifts, off, new Map(people.filter(p => p.exists).map(p => [p.id, p.data()])), closedDatesOf(config.data())[date]);
  }

  async function insertEvent(id, wanted, label) {
    const created = await calendar("POST", BASE, { ...wanted, id });
    if (created.status < 300) return created.data;
    if (created.status !== 409) throw new CalendarError("criar " + label, created);
    // 409: criado agora por outra execução, ou apagado antes. Lê de novo; apagado é restaurado.
    const existing = await calendar("GET", BASE + "/" + id);
    if (existing.status !== 200) throw new CalendarError("ler " + label, existing);
    if (existing.data.status !== "cancelled") return null;
    const restored = await calendar("PATCH", BASE + "/" + id, { ...wanted, status: "confirmed" });
    if (restored.status >= 300) throw new CalendarError("recriar " + label, restored);
    return restored.data;
  }

  // Lê o evento ANTES do banco e grava com ETag: se outra execução gravou no meio, refaz com dados novos.
  async function syncDay(date) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const [event] = await listEvents({ privateExtendedProperty: "rhDailyAgendaDate=" + date });
      const day = await loadDay(date);
      const saved = db.doc("calendar_daily_events/" + date);
      if (!day && !event) { await saved.delete(); return; }
      if (event && day && sameEvent(event, day.event)) return;
      let result;
      if (event) {
        const headers = event.etag ? { "If-Match": event.etag } : {};
        const res = day
          ? await calendar("PATCH", BASE + "/" + encodeURIComponent(event.id), day.event, headers)
          : await calendar("DELETE", BASE + "/" + encodeURIComponent(event.id), undefined, headers);
        if ([404, 410, 412].includes(res.status)) continue;
        if (res.status >= 300) throw new CalendarError("atualizar o dia " + date, res);
        if (!day) { await saved.delete(); return; }
        result = res.data;
      } else {
        result = await insertEvent(dailyAgendaEventId(date), day.event, "o dia " + date);
        if (!result) continue;
      }
      await saved.set({ date, googleEventId: result.id, googleCalendarId: FREELANCERS_CALENDAR_ID, updatedAt: FieldValue.serverTimestamp(), shiftCount: day.shiftCount, availabilityCount: day.availabilityCount });
      return;
    }
    throw new Error("O dia " + date + " está recebendo alterações simultâneas.");
  }

  // Importa uma vez só: o evento fica marcado, então apagar no RH não faz a escala voltar.
  async function importHandmade(events, employees) {
    let imported = 0;
    for (const event of events) {
      const entry = handmadeEntry(event, employees);
      if (!entry) continue;
      const ref = db.doc(entry.path);
      if (!(await ref.get()).exists) {
        await ref.set({ ...entry.data, googleEventId: event.id, googleCalendarId: FREELANCERS_CALENDAR_ID, syncSource: "google", createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
        imported++;
      }
      const marked = await calendar("PATCH", BASE + "/" + encodeURIComponent(event.id), { extendedProperties: { private: { rhImportedId: entry.path.split("/")[1] } } });
      if (marked.status >= 300) throw new CalendarError("marcar evento importado", marked);
    }
    return imported;
  }

  async function syncBirthdays(employees, year) {
    const events = new Map((await listEvents({ singleEvents: "false", privateExtendedProperty: "rhType=birthday" })).map(e => [e.id, e]));
    let changed = 0;
    for (const [uid, employee] of employees) {
      const id = birthdayEventId(uid), wanted = buildBirthday(uid, employee, year), event = events.get(id);
      if (!wanted) continue;
      events.delete(id);
      if (event && event.summary === wanted.summary && privateOf(event).rhBirthday === wanted.extendedProperties.private.rhBirthday) continue;
      if (event) {
        const res = await calendar("PATCH", BASE + "/" + id, wanted);
        if (res.status >= 300) throw new CalendarError("atualizar aniversário", res);
      } else await insertEvent(id, wanted, "aniversário");
      changed++;
    }
    // Sobrou: colaborador inativo, excluído ou sem data.
    for (const id of events.keys()) {
      const res = await calendar("DELETE", BASE + "/" + id);
      if (res.status >= 300 && ![404, 410].includes(res.status)) throw new CalendarError("remover aniversário", res);
      changed++;
    }
    return changed;
  }

  // Confere tudo de ontem em diante; só grava os dias diferentes. Dias passados ficam como estão.
  async function syncAll(today) {
    const from = plusDays(today, -1);
    const events = await listEvents({ timeMin: from + "T00:00:00-03:00", timeMax: plusDays(today, 366) + "T00:00:00-03:00" });
    const employeeSnap = await db.collection("employees").get();
    const employees = new Map(employeeSnap.docs.map(d => [d.id, d.data()]));
    const imported = await importHandmade(events, employees);
    const [shifts, off, saved] = await Promise.all(["shifts", "availability", "calendar_daily_events"]
      .map(async name => (await db.collection(name).where("date", ">=", from).get()).docs.map(d => d.data())));
    const closed = closedDatesOf((await db.doc(CLOSED_DOC).get()).data());
    const byDate = new Map(events.filter(e => privateOf(e).rhDailyAgendaDate >= from).map(e => [privateOf(e).rhDailyAgendaDate, e]));
    const dates = new Set([...shifts, ...off, ...saved].map(item => item.date).filter(isDate).concat([...byDate.keys()], Object.keys(closed).filter(date => date >= from)));
    let changed = 0;
    for (const date of [...dates].sort()) {
      const day = buildDailyAgenda(date, shifts.filter(s => s.date === date), off.filter(a => a.date === date), employees, closed[date]);
      const event = byDate.get(date);
      if (day && event && sameEvent(event, day.event)) continue;
      if (!day && !event && !saved.some(s => s.date === date)) continue;
      await syncDay(date);
      changed++;
    }
    const birthdays = await syncBirthdays(employees, today.slice(0, 4));
    return { imported, changed, days: dates.size, birthdays };
  }

  // Data e hora que a tela Escala mostra. Falha guarda o motivo e mantém a data da última que deu certo.
  async function record(work) {
    const ref = db.doc(SYNC_DOC);
    try {
      const result = await work();
      await ref.set({ auto: true, lastSyncAt: FieldValue.serverTimestamp(), lastError: FieldValue.delete(), lastErrorAt: FieldValue.delete() }, { merge: true });
      return result;
    } catch (error) {
      await ref.set({ lastError: error.noAccess ? "sem_acesso" : "falha", lastErrorAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
      throw error;
    }
  }

  return {
    syncDates: (dates, today) => {
      const valid = dates.filter(date => date >= plusDays(today, -1));
      return valid.length ? record(async () => { for (const date of valid) await syncDay(date); return { days: valid.length }; }) : null;
    },
    syncAll: today => record(() => syncAll(today))
  };
}
