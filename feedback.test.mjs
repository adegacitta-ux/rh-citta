import test from "node:test";
import assert from "node:assert/strict";
import { feedbackDraftKey, cleanFeedbackDraft, feedbackSentText, feedbackErrorText } from "./feedback.mjs";

test("chave do rascunho por conta", () => {
  assert.equal(feedbackDraftKey("abc"), "rhCittaFeedbackDraft:abc");
  assert.equal(feedbackDraftKey(""), "rhCittaFeedbackDraft:anon");
});

test("rascunho: aceita JSON, limita tamanho e ignora lixo", () => {
  assert.deepEqual(cleanFeedbackDraft('{"type":"complaint","subject":"A","message":"texto"}'), { type: "complaint", subject: "A", message: "texto" });
  assert.equal(cleanFeedbackDraft("{quebrado"), null);
  assert.equal(cleanFeedbackDraft({ subject: " ", message: "" }), null);
  assert.equal(cleanFeedbackDraft({ type: "x", message: "oi" }).type, "suggestion");
  assert.equal(cleanFeedbackDraft({ message: "a".repeat(3000) }).message.length, 2000);
});

test("confirmação mostra dia e hora", () => {
  assert.equal(feedbackSentText(new Date(2026, 11, 13, 1, 5)), "✓ Mensagem entregue ao RH em 13/12 às 01:05. Obrigado!");
});

test("erros explicam o motivo", () => {
  assert.match(feedbackErrorText({ code: "permission-denied" }), /acesso não está liberado/);
  assert.match(feedbackErrorText({ code: "unavailable" }), /sem internet/);
  assert.match(feedbackErrorText(new Error("x")), /Tente de novo/);
});
