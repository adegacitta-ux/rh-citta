// Separa o texto de uma reserva do Google Calendar em uma linha por grupo.
// Ex.: "CAROL - 16 PESSOAS (PARTE SUPERIOR) Carlos e Catarina - 16 pessoas (área descoberta) Sueli - 2 pessoas"
// → [{ name: "CAROL", people: 16, note: "PARTE SUPERIOR" }, { name: "Carlos e Catarina", people: 16, note: "área descoberta" }, ...]
const ENTRY = /([^\n]*?)[\s\-–—:,;|]*(\d{1,3})\s*(?:pessoas?|pax|adultos?|clientes?)\b[\s.,;]*(?:\((?!\d{2}\)[ \t]*\d)([^)]*)\))?/giu;

function clean(text) {
  return String(text || "").replace(/\s+/g, " ").replace(/^[\s\-–—:,;|•·*]+|[\s\-–—:,;|•·*]+$/g, "").trim();
}

// Contato escrito depois da quantidade, fora de parênteses ("Ana - 3 pessoas · WhatsApp 19 99999-0000").
// É observação daquele grupo, nunca o nome de outro. Na mesma linha, ou sozinho na linha de baixo; 10 a 13 dígitos.
// \p{Zs} inclui o espaço especial (nbsp) que o Google Agenda grava ao editar o evento à mão.
const PHONE = "\\+?\\(?\\d(?:[\\p{Zs}\\t\\u200b().-]*\\d){9,12}(?!\\d)";
const CONTACT = "(?:(?:whats\\s?app|whats|zap|telefone|tel|fone|celular|cel)\\b[\\p{Zs}\\t\\u200b.:]*)?" + PHONE;
const TRAILING_CONTACT = new RegExp("[\\p{Zs}\\t\\u200b.·•\\-–—|,;:]*(?:(" + CONTACT + ")|\\n\\s*(" + CONTACT + ")[\\p{Zs}\\t\\u200b]*(?=\\n|$))", "iuy");
const ANY_CONTACT = new RegExp(CONTACT, "giu");

/** Tira telefone (e a palavra "WhatsApp" antes dele) de um texto que a equipe vai ver. */
export function withoutPhone(text) {
  return clean(String(text || "").replace(ANY_CONTACT, " ").replace(/\(\s*\)/g, " "));
}

export function parseReservationGuests(text) {
  // Descrições do Google Agenda podem vir com HTML (<br>, <b>...).
  const source = String(text || "")
    .replace(/\r/g, "")
    .replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
  const entries = [];
  let last = 0;
  let match;
  ENTRY.lastIndex = 0;
  while ((match = ENTRY.exec(source))) {
    const people = Number(match[2]);
    if (!people) continue;
    const entry = { name: clean(match[1]), people, note: clean(match[3]) };
    entries.push(entry);
    TRAILING_CONTACT.lastIndex = match.index + match[0].trimEnd().length;
    const contact = TRAILING_CONTACT.exec(source);
    if (contact) {
      entry.note = [entry.note, clean(contact[1] || contact[2])].filter(Boolean).join(" · ");
      ENTRY.lastIndex = TRAILING_CONTACT.lastIndex;
    }
    last = ENTRY.lastIndex;
  }
  if (!entries.length) return [];
  const rest = clean(source.slice(last));
  if (rest) entries.push({ name: rest, people: null, note: "" });
  return entries;
}


/** Projeta cada grupo de um evento em uma linha independente para o app do colaborador. */
export function reservationStaffItems(reservation) {
  const guests = parseReservationGuests(withoutTotalLine(reservation.description || ""));
  if (guests.length) {
    return guests.map((guest, index) => ({ guest: { ...guest, name: withoutPhone(guest.name) }, index }))
      .filter(({ guest }) => guest.name || guest.people).map(({ guest, index }) => ({
      id: String(reservation.id) + ":grupo:" + index,
      reservationId: String(reservation.id),
      name: String(guest.name || withoutPhone(reservation.name) || "Reserva").slice(0, 80),
      people: Number.isInteger(guest.people) && guest.people > 0 ? guest.people : null,
      tableNumber: String(reservation.guestTables?.[index]?.tableNumber || (guests.length === 1 ? reservation.tableNumber : "") || "").trim().slice(0, 20)
    }));
  }
  return [{
    id: String(reservation.id), reservationId: String(reservation.id),
    name: String(withoutPhone(reservation.name) || "Reserva").slice(0, 80),
    people: Number.isInteger(Number(reservation.people)) && Number(reservation.people) > 0 ? Number(reservation.people) : null,
    tableNumber: String(reservation.tableNumber || "").trim().slice(0, 20)
  }];
}

// ---- Evento diário RESERVAS: separar o que a equipe digitou do que o RH escreveu ----
// O RH (Cloud Function) acrescenta uma linha por reserva do site/manual no evento RESERVAS e guarda
// essas linhas em extendedProperties.private.rhCittaReservationLines ({ idDaReserva: "linha" }).
// Essas reservas já existem no Firestore; ao ler o evento, elas precisam ser descontadas,
// senão contam duas vezes (lotação, total do dia, lista da equipe).
// Este arquivo tem uma cópia idêntica em functions/reservas-parse.mjs (teste garante).

const TOTAL_RH = /^\s*Total RH:\s*(\d{1,3})\s+pessoas\s*$/im;

/** Linhas que o RH escreveu no evento (texto exato), lidas da propriedade privada. */
export function rhSyncedLines(event) {
  const raw = event && event.extendedProperties && event.extendedProperties.private
    && event.extendedProperties.private.rhCittaReservationLines;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? Object.values(parsed).filter(line => typeof line === "string" && line.trim()) : [];
  } catch {
    return [];
  }
}

// Descrição em linhas de texto puro (a agenda pode devolver HTML depois de uma edição manual).
function descriptionLines(description) {
  return String(description || "")
    .replace(/\r/g, "")
    .replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .split("\n");
}

function lineGuest(line) {
  const groups = parseReservationGuests(line).filter(entry => entry.people); // sobra de texto não é grupo
  if (groups.length !== 1) return null; // linha com vários grupos: não dá para decidir
  const name = groups[0].name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const digits = ((String(line).match(ANY_CONTACT) || [])[0] || "").replace(/\D/g, "");
  return { name, people: groups[0].people, phone: digits.length > 11 ? digits.replace(/^55/, "") : digits };
}

/** As duas linhas são a mesma reserva? Mesma quantidade e mesmo telefone; sem os dois telefones, mesmo nome. */
export function sameReservationLine(a, b) {
  const one = lineGuest(a), two = lineGuest(b);
  if (!one || !two || one.people !== two.people) return false;
  if (one.phone && two.phone) return one.phone === two.phone;
  return Boolean(one.name) && one.name === two.name;
}

/**
 * Posição, em `lines`, de cada linha escrita pelo RH. Primeiro o texto exato; se a linha foi mudada à mão
 * no Google (parênteses, observação), a que tiver a mesma reserva. Sem isso ela contava duas vezes (23/12/2026).
 */
export function findRhLines(lines, synced) {
  const wanted = (synced || []).map(line => line.trim());
  const exact = new Set(wanted);
  const found = new Set();
  lines.forEach((line, index) => { if (exact.has(line.trim())) found.add(index); });
  const present = new Set([...found].map(index => lines[index].trim()));
  for (const line of wanted) {
    if (present.has(line)) continue;
    const index = lines.findIndex((candidate, i) => !found.has(i) && sameReservationLine(candidate, line));
    if (index >= 0) found.add(index);
  }
  return found;
}

/** Só o que a equipe digitou no evento: tira as linhas escritas pelo RH, mesmo se mudadas à mão. */
export function manualDescription(event) {
  const lines = descriptionLines(event && event.description);
  const fromRh = findRhLines(lines, rhSyncedLines(event));
  return lines.filter((line, index) => !fromRh.has(index)).join("\n").replace(/^\n+|\n+$/g, "");
}

/** O evento só tem linhas do RH (nada digitado pela equipe)? */
export function onlyRhLines(event) {
  return rhSyncedLines(event).length > 0 && !manualDescription(event).trim();
}

/** Total digitado pela equipe numa linha "Total RH: N pessoas" (vale sobre a soma das linhas). */
export function explicitTotal(text) {
  const match = String(text || "").match(TOTAL_RH);
  return match ? Number(match[1]) : null;
}

/** Tira a linha "Total RH: N pessoas" (não é um grupo de clientes). */
export function withoutTotalLine(text) {
  return String(text || "").split(/\r?\n/).filter(line => !TOTAL_RH.test(line)).join("\n").replace(/^\n+|\n+$/g, "");
}

/** Pessoas que a equipe digitou no evento: "Total RH" se houver; senão a soma de "N pessoas". */
export function manualPeople(event) {
  const text = manualDescription(event);
  const total = explicitTotal(text);
  if (total !== null) return total;
  const pattern = /(\d{1,3})\s*(?:pessoas?|pax|adultos?|clientes?)/gi;
  const collect = value => [...String(value || "").matchAll(pattern)].map(match => Number(match[1]));
  const fromDescription = collect(text);
  // Título só vale quando o evento não tem nenhuma linha do RH (ex.: "Reserva Ana - 4 pessoas").
  const counts = fromDescription.length || rhSyncedLines(event).length ? fromDescription : collect(event && event.summary);
  return counts.length ? counts.reduce((sum, value) => sum + value, 0) : null;
}

/** Nova descrição do evento: parte digitada (editada no RH) + as linhas do RH que estão no evento agora. */
export function mergeManualDescription(manualText, event) {
  const lines = descriptionLines(event && event.description);
  const keep = [...findRhLines(lines, rhSyncedLines(event))].sort((a, b) => a - b).map(index => lines[index].trim());
  return [String(manualText || "").replace(/^\n+|\n+$/g, ""), ...keep].filter(Boolean).join("\n");
}

/**
 * Tira do texto digitado pela equipe a linha de um grupo (mesmo nome e quantidade).
 * Só remove linha que tem um único grupo; se a linha tiver vários, quem decide é a equipe na agenda.
 * Retorna o texto novo ou lança erro com a explicação.
 */
export function removeManualGuestLine(text, guest, occurrence = 0) {
  const lines = String(text || "").split("\n");
  const groupsIn = line => parseReservationGuests(line).filter(entry => Number.isInteger(entry.people));
  // Mesmo nome, quantidade e observação; "occurrence" diz qual delas (0 = a primeira) quando há repetidas.
  const same = entry => entry.name === guest.name && entry.people === guest.people && (entry.note || "") === (guest.note || "");
  const matches = lines
    .map((line, index) => ({ index, groups: groupsIn(line) }))
    .flatMap(item => item.groups.filter(same).map(() => item));
  if (!matches[occurrence]) throw new Error("Não encontrei " + (guest.name || "esse grupo") + " no evento RESERVAS. Toque em Importar e tente de novo.");
  const target = matches[occurrence];
  if (target.groups.length > 1) throw new Error("A linha de " + (guest.name || "esse grupo") + " tem outros grupos junto. Remova direto no Google Agenda.");
  lines.splice(target.index, 1);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
}
