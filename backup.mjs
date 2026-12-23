// Lista do backup sob demanda do RH (botões "Exportar dados" e "Salvar backup no Drive").
// Fica num módulo separado para o teste backup.test.mjs conferir, contra o firestore.rules,
// que nenhuma coleção nova fica de fora sem uma decisão escrita em BACKUP_SKIPPED.

export const BACKUP_COLLECTIONS = [
  "absence_notices", "checklist_templates", "checklist_items", "gamificationEvents", "gamificationProfiles",
  "gamificationLevelUps", "missing_items", "employees", "employee_private", "employee_auth_links", "admins",
  "time_entries", "time_entry_locks", "time_entry_deletions", "daily_payments", "pay_adjustments",
  "service_nights", "service_shares", "goals", "goal_public", "goal_bonus_payments", "goal_bonus_rules",
  "shifts", "shift_swaps", "availability", "calendar_daily_events", "employee_feedback", "recruitment_candidates",
  "privacy_consents", "reservations", "reservation_day_settings", "reservation_public", "reservation_counts",
  "reservation_calendar_counts", "customers", "payroll_entries", "payroll_closures", "gamificationTips", "team_message",
  // Academia: cursos, aulas, gabaritos (só o RH lê), progresso e resultados corrigidos no servidor.
  "academy_courses", "academy_lessons", "academy_keys", "academy_progress", "academy_results", "academy_phases",
  // Configurações editadas pelo RH (feriados, recompensa da Academia, texto de boas-vindas).
  "app_settings",
];

// Coleções do firestore.rules que ficam fora de propósito, com o motivo.
export const BACKUP_SKIPPED = {
  staff_reservations: "cópia derivada de reservations, refeita pelo servidor a cada mudança",
  push_tokens: "endereços de notificação dos aparelhos; o RH não pode listar e o app recria sozinho",
  academy_boss: "jogo da Academia; a vida do chefão recomeça toda semana",
  academy_battles: "jogo da Academia; batalha do dia com as respostas certas, ninguém pode ler",
  admin_push_tokens: "endereços de notificação dos aparelhos do RH; ninguém pode listar e o app recria sozinho",
};
