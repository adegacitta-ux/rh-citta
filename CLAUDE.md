# RH Città — Contexto permanente do projeto

## Objetivo
O RH Città é um sistema interno de gestão de colaboradores e freelancers do Città Boteco de Vinhos. A prioridade é simplificar a operação real, reduzir esquecimentos e apoiar o desenvolvimento da equipe.

## Princípios obrigatórios
- Simplicidade operacional: não criar burocracia nem módulos maiores que a necessidade real.
- Evoluir por etapas pequenas, testáveis e reversíveis.
- Mobile-first, com boa usabilidade em telas pequenas.
- Preservar funcionalidades, regras e dados existentes.
- Auditar a arquitetura atual antes de alterar código, coleções, regras ou fluxos.
- Nunca afirmar que algo foi implementado ou testado sem executar e verificar.
- Não fazer merge nem publicar em produção sem autorização explícita.
- Não enfraquecer regras de segurança para facilitar desenvolvimento.

## Reservas e Google Calendar

Antes de alterar reservas, acessibilidade ou integração com o Google Calendar, ler obrigatoriamente `docs/RESERVAS-AGENDA.md` e preservar as regras e limitações ali documentadas. Em especial:
- Atualizar somente a linha da reserva na descrição do evento diário `RESERVAS`.
- Nunca criar eventos individuais. Se o evento diário RESERVAS do dia não existir, a função cria só esse evento (dia inteiro, ID fixo por data), decisão do Ronan em 20/12/2026.
- Ao editar ou cancelar, alterar/remover somente a linha da reserva correspondente.
- Manter a sincronização automática e o botão de nova tentativa para erros.
- Preservar os campos e cuidados de acessibilidade.

## Limites de negócio
Não alterar sem solicitação explícita:
- cálculos de diárias e pagamentos;
- rateio dos 10% de serviço;
- bonificações financeiras;
- controle de ponto e presença;
- metas coletivas existentes;
- escalas, reservas e integração com Google Calendar.

XP é uma pontuação de desenvolvimento e reconhecimento. Não é dinheiro e não pode alterar remuneração, diárias, taxa de serviço, bônus, presença ou elegibilidade.

## Reservas e integração com Google Agenda
Antes de trabalhar em reservas, formulário público de reservas, painel de gestão de reservas ou integração com Google Agenda, consultar obrigatoriamente docs/RESERVAS-AGENDA.md.
- Preservar as regras e decisões documentadas nesse arquivo.
- Verificar os fluxos público e administrativo e a sincronização com eventos existentes no Google Agenda antes de alterar a implementação.
- Atualizar a documentação e os testes quando uma mudança alterar o comportamento documentado.
- Não criar eventos duplicados nem mudar regras de horário ou confirmação sem solicitação explícita.

## Checklist e gamificação
A visão aprovada está em docs/GAMIFICACAO-CHECKLIST-ACADEMIA.md.
Consultar esse documento antes de trabalhar em checklist, XP, mascote, treinamentos ou conquistas.

## Segurança e privacidade
- Colaborador só pode acessar seus próprios dados e registros, salvo informações explicitamente compartilhadas para todos.
- Ações administrativas devem exigir autorização real no backend/regras, não apenas ocultar botões.
- XP deve ser registrado como eventos auditáveis e protegido contra duplicidade e manipulação pelo cliente.
- Não expor valores financeiros internos aos colaboradores.
- Evitar armazenar dados pessoais desnecessários.

## Forma de trabalhar
1. Verificar branch, estado do repositório e alterações não commitadas.
2. Ler os arquivos e padrões existentes antes de propor estrutura nova.
3. Apresentar um plano curto quando houver risco de afetar regras existentes.
4. Implementar o menor escopo que resolva o problema.
5. Criar/atualizar testes relevantes.
6. Executar os testes e relatar resultados reais.
7. Documentar decisões e limitações.
8. Abrir PR com resumo, testes, riscos e passos de validação.
9. Não fazer merge automaticamente.

## Identidade visual
Seguir o sistema visual já adotado no RH Città:
- fundo #f7f6f2;
- bordô #713c36;
- dourado discreto em detalhes;
- Playfair Display para títulos;
- DM Sans para textos;
- experiência mobile-first.
Preservar os padrões já existentes no repositório caso tenham evoluído.