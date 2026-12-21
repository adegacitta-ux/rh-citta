// Painel "Equipe por área" (Gestão › Equipe). Só leitura de employees.roles, que o RH marca na ficha.
// Quem tem várias funções conta em cada área; quem não tem nenhuma aparece em "Sem área".
import { GAMIFICATION_ROLES, normalizeRoles, roleLabel } from "./gamification.mjs?v=20261211-conq3";

export const NO_AREA = "sem_area";
export const IDEAL_MAX = 50;

// Número ideal por área, vindo de app_settings/equipe_areas.ideal. Só inteiros de 0 a IDEAL_MAX; o resto some.
export function normalizeIdeals(raw) {
  const out = {};
  const src = raw && typeof raw === "object" ? raw : {};
  for (const r of GAMIFICATION_ROLES) {
    const n = Number(src[r.id]);
    if (Number.isInteger(n) && n > 0 && n <= IDEAL_MAX) out[r.id] = n;
  }
  return out;
}

export function buildTeamAreas(employees, ideals = {}) {
  const active = (Array.isArray(employees) ? employees : []).filter((p) => p && p.status === "active");
  const byName = (a, b) => (a.name || "").localeCompare(b.name || "", "pt-BR");
  const ideal = normalizeIdeals(ideals);
  const areas = GAMIFICATION_ROLES.map((r) => ({ id: r.id, label: r.label, emoji: r.emoji, people: [] }));
  const none = { id: NO_AREA, label: "Sem área", emoji: "❔", people: [] };
  for (const p of active) {
    const roles = normalizeRoles(p.roles);
    const person = { id: p.id, name: p.fullName || "Sem nome", roles: roles.map(roleLabel) };
    if (!roles.length) none.people.push(person);
    for (const id of roles) areas.find((a) => a.id === id).people.push({ ...person, others: roles.filter((x) => x !== id).map(roleLabel) });
  }
  const list = areas.map((a) => {
    const count = a.people.length, target = ideal[a.id] || 0;
    return { ...a, people: a.people.sort(byName), count, ideal: target || null, missing: target > count ? target - count : 0 };
  });
  if (none.people.length) list.push({ ...none, people: none.people.sort(byName), count: none.people.length, ideal: null, missing: 0 });
  return {
    total: active.length,
    multi: active.filter((p) => normalizeRoles(p.roles).length > 1).length,
    missingTotal: list.reduce((s, a) => s + a.missing, 0),
    areas: list,
  };
}

export function areaStatus(area) {
  if (area.id === NO_AREA) return { tone: "warn", text: "marque a função na ficha" };
  if (!area.ideal) return { tone: "neutral", text: "sem número ideal" };
  if (area.missing) return { tone: "low", text: area.missing === 1 ? "falta 1" : `faltam ${area.missing}` };
  if (area.count > area.ideal) return { tone: "ok", text: `${area.count - area.ideal} a mais que o ideal` };
  return { tone: "ok", text: "no ideal" };
}
