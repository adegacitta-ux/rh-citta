// Separa o texto de uma reserva do Google Calendar em uma linha por grupo.
// Ex.: "CAROL - 16 PESSOAS (PARTE SUPERIOR) Carlos e Catarina - 16 pessoas (área descoberta) Sueli - 2 pessoas"
// → [{ name: "CAROL", people: 16, note: "PARTE SUPERIOR" }, { name: "Carlos e Catarina", people: 16, note: "área descoberta" }, ...]
const ENTRY = /([^\n]*?)[\s\-–—:,;|]*(\d{1,3})\s*(?:pessoas?|pax|adultos?|clientes?)\b[\s.,;]*(?:\(([^)]*)\))?/giu;

function clean(text) {
  return String(text || "").replace(/\s+/g, " ").replace(/^[\s\-–—:,;|•*]+|[\s\-–—:,;|•*]+$/g, "").trim();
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
    entries.push({ name: clean(match[1]), people, note: clean(match[3]) });
    last = ENTRY.lastIndex;
  }
  if (!entries.length) return [];
  const rest = clean(source.slice(last));
  if (rest) entries.push({ name: rest, people: null, note: "" });
  return entries;
}
