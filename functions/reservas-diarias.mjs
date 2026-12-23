import { findRhLines } from "./reservas-parse.mjs";

export function reservationDescriptionLine(data) {
  const name = String(data.name || "Cliente").trim();
  const people = Number(data.people) || 0;
  // Pedido do site ainda não confirmado: a linha avisa (some quando a equipe marca como confirmada).
  const waiting = data.source === "site" && data.status !== "confirmed" ? "⏳ aguardando confirmação" : "";
  const extras = [waiting, data.time || "", data.phone ? "WhatsApp " + data.phone : "", data.tableNumber ? "Mesa " + String(data.tableNumber).trim().slice(0, 20) : "", data.note || ""].filter(Boolean);
  const accessibility = data.accessibilityNeeded
    ? "♿ ACESSIBILIDADE" + (data.accessibilityNotes ? ": " + String(data.accessibilityNotes).slice(0, 200) : "")
    : "";
  if (accessibility) extras.push(accessibility);
  return name + " - " + people + (people === 1 ? " pessoa" : " pessoas") + (extras.length ? " (" + extras.join(" · ") + ")" : "");
}

export function updateReservationDescription(description, storedLines, id, data, remove = false) {
  const lines = storedLines && typeof storedLines === "object" ? { ...storedLines } : {};
  const previousLine = lines[id];
  const current = String(description || "").split(/\r?\n/);
  // A linha desta reserva pode ter sido mudada à mão no Google: troca ou remove a mesma, sem deixar uma cópia.
  // As linhas das outras reservas do RH ficam fora da procura.
  const others = findRhLines(current, Object.entries(lines).filter(([key, line]) => key !== id && typeof line === "string").map(([, line]) => line));
  const mine = previousLine ? findRhLines(current.map((line, index) => others.has(index) && line !== previousLine ? "" : line), [previousLine]) : new Set();
  const next = current.filter((line, index) => !mine.has(index));
  if (remove) {
    delete lines[id];
  } else {
    const line = reservationDescriptionLine(data);
    if (!next.includes(line)) next.push(line);
    lines[id] = line;
  }
  return {
    description: next.join("\n").replace(/^\n+|\n+$/g, ""),
    lines
  };
}
