// "Fale com o RH" (Mais › Mensagem): textos de envio e rascunho guardado no próprio celular.
// A mensagem continua anônima no Firestore; o rascunho fica só no aparelho de quem escreve
// e é apagado assim que o RH recebe.

export const FEEDBACK_SLOW_MS = 8000;

export function feedbackDraftKey(uid) {
  return "rhCittaFeedbackDraft:" + String(uid || "anon");
}

export function cleanFeedbackDraft(raw) {
  let data = raw;
  if (typeof raw === "string") {
    try { data = JSON.parse(raw); } catch (e) { return null; }
  }
  if (!data || typeof data !== "object") return null;
  const type = ["suggestion", "complaint", "praise"].includes(data.type) ? data.type : "suggestion";
  const subject = typeof data.subject === "string" ? data.subject.slice(0, 100) : "";
  const message = typeof data.message === "string" ? data.message.slice(0, 2000) : "";
  if (!subject.trim() && !message.trim()) return null;
  return { type, subject, message };
}

export function feedbackSentText(date = new Date()) {
  const two = (n) => String(n).padStart(2, "0");
  return `✓ Mensagem entregue ao RH em ${two(date.getDate())}/${two(date.getMonth() + 1)} às ${two(date.getHours())}:${two(date.getMinutes())}. Obrigado!`;
}

export function feedbackErrorText(error) {
  const code = String(error?.code || "").replace(/^firestore\//, "");
  if (code === "permission-denied") return "Não foi enviada: seu acesso não está liberado para mandar mensagem. Avise o RH pessoalmente. O texto continua guardado aqui.";
  if (code === "unavailable" || code === "deadline-exceeded" || (typeof navigator !== "undefined" && navigator.onLine === false)) return "Não foi enviada: sem internet. O texto continua guardado aqui. Tente de novo quando tiver sinal.";
  return "Não foi enviada. O texto continua guardado aqui. Tente de novo.";
}
