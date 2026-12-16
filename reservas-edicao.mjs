// Regras puras para edição da quantidade de pessoas em uma reserva.
export function parsePeopleCount(value) {
  const people = Number(value);
  return Number.isInteger(people) && people >= 1 && people <= 300 ? people : null;
}

// Ajusta somente o total de reservas feitas pelo site, sem alterar a agenda do Google.
export function adjustedSiteReservationCount(total, previous, next) {
  const currentTotal = Number.isFinite(Number(total)) ? Math.max(0, Number(total)) : 0;
  const previousPeople = Number.isFinite(Number(previous)) ? Math.max(0, Number(previous)) : 0;
  const nextPeople = Number.isFinite(Number(next)) ? Math.max(0, Number(next)) : 0;
  return Math.max(0, currentTotal - previousPeople + nextPeople);
}
