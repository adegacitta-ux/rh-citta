# RH Città — Contexto permanente

Sistema interno de gestão de colaboradores e freelancers do Città Boteco de Vinhos. Prioridade: simplificar a operação real, reduzir esquecimentos e apoiar o desenvolvimento da equipe.

## Princípios
- Simplicidade: nada de burocracia nem módulos maiores que a necessidade real.
- Etapas pequenas, testáveis e reversíveis; mobile-first (testar em 360/390/430px).
- Preservar funcionalidades, regras e dados existentes; auditar a arquitetura antes de alterar código, coleções, regras ou fluxos.
- Nunca afirmar que algo foi implementado ou testado sem executar e verificar.
- Não fazer merge nem publicar em produção sem autorização explícita.
- Não enfraquecer regras de segurança para facilitar desenvolvimento.

## Limites de negócio (não alterar sem pedido explícito)
Diárias e pagamentos; rateio dos 10% de serviço; bonificações; ponto e presença; metas coletivas; escalas; reservas e Google Agenda.
XP é desenvolvimento e reconhecimento, não dinheiro: não altera remuneração, diárias, taxa de serviço, bônus, presença ou elegibilidade.

## Reservas e Google Agenda
Antes de mexer em reservas (formulário público, painel, acessibilidade) ou na integração, ler `docs/RESERVAS-AGENDA.md` e preservar o que está lá. Em resumo:
- Só atualizar/remover a linha da reserva na descrição do evento diário `RESERVAS`.
- Nunca criar eventos individuais nem duplicados. Se o `RESERVAS` do dia não existir, criar só ele (dia inteiro, ID fixo por data).
- Manter a sincronização automática, o botão de nova tentativa e os campos de acessibilidade.
- Não mudar regras de horário ou confirmação sem pedido; atualizar doc e testes se o comportamento mudar.

## Checklist e gamificação
Ler `docs/GAMIFICACAO-CHECKLIST-ACADEMIA.md` antes de mexer em checklist, XP, mascote, treinamentos ou conquistas.

## Segurança e privacidade
- Colaborador acessa só os próprios dados, salvo o que é compartilhado com todos.
- Ações administrativas exigem autorização real no backend/regras, não só botão oculto.
- XP como eventos auditáveis, protegidos contra duplicidade e manipulação pelo cliente.
- Não expor valores financeiros internos aos colaboradores; evitar dados pessoais desnecessários.

## Forma de trabalhar
1. Conferir branch, estado do repositório e alterações pendentes.
2. Ler arquivos e padrões existentes; plano curto se houver risco a regras existentes.
3. Menor escopo que resolva; criar/atualizar testes e rodá-los, relatando resultados reais.
4. Documentar decisões e limitações em `docs/`, não aqui.
5. Abrir PR com resumo, testes, riscos e passos de validação. Sem merge automático.

## Identidade visual
Fundo #f7f6f2, bordô #713c36, dourado discreto, Playfair Display (títulos), DM Sans (textos). Preservar padrões já evoluídos no repositório.

## Manter este arquivo enxuto
Máximo ~50 linhas. Sem histórico, changelog ou exemplos longos: detalhes vão para `docs/`.
