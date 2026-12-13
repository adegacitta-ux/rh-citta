# RH Città — Checklist, XP, Capivara e Academia Città

**Status:** visão funcional aprovada para implementação incremental.  
**Diretriz central:** começar simples, validar com a equipe e evoluir com base no uso real.

## 1. Objetivo

Criar uma experiência simples para ajudar cada colaborador a:
- executar os procedimentos da sua função;
- acompanhar seu próprio progresso;
- aprender por meio de vídeos, materiais e cursos;
- receber reconhecimento pelo desenvolvimento profissional.

O administrador deve conseguir configurar tarefas e conteúdos sem precisar alterar código.

## 2. Princípios de produto

- A ferramenta deve facilitar o trabalho, não criar burocracia.
- Não transformar XP em mecanismo de pressão ou punição.
- Valorizar tanto a execução correta quanto o aprendizado.
- Não favorecer quem possui CNH ou qualificações que não sejam pertinentes à função.
- Cursos e conquistas devem ser acessíveis e relevantes para as atividades do boteco.
- Lançar funcionalidades pequenas e ampliar gradualmente.

## 3. Primeira entrega: Meu Checklist

Implementar inicialmente apenas tarefas por turno.

O colaborador visualiza:
- data e turno;
- função;
- tarefas aplicáveis;
- tarefas concluídas e pendentes;
- progresso do turno;
- XP recebido e total acumulado;
- nível e mascote.

Modelos iniciais:

### Garçom
1. Repor papel e sachês nas papeleiras.
2. Varrer e organizar o salão.
3. Conferir apresentação das mesas e do salão.

### Cozinha
1. Conferir estoque de ingredientes e insumos.
2. Registrar itens faltantes para a lista de compras.
3. Organizar e conferir a praça de trabalho.

### Fritadeira
1. Conferir os itens necessários antes de iniciar o turno.
2. Verificar óleo, equipamentos e utensílios.
3. Conferir estoque e reposição dos produtos para fritura.

### Bar
1. Repor cervejas nas geladeiras.
2. Repor vinhos nas geladeiras.
3. Repor demais bebidas nas geladeiras.

As tarefas devem ser modelos editáveis no banco de dados, não textos fixos na interface.

### Regras de checklist
- Cada turno gera instâncias próprias.
- A geração deve ser idempotente: atualizar a tela ou abrir em outro dispositivo não duplica tarefas.
- Preservar histórico de concluídas e pendentes.
- Não apagar pendências silenciosamente.
- Alterações nos modelos valem apenas para novas instâncias.
- Cada instância preserva um snapshot do modelo utilizado.
- Preparar arquitetura para tarefas diárias e contínuas no futuro, mas não implementá-las no MVP.

## 4. Itens faltantes da cozinha

Na conferência, o colaborador pode registrar o nome de cada item faltante.

O registro contém, no mínimo:
- item;
- data;
- turno;
- colaborador que registrou;
- status simples.

O administrador consulta a lista e pode marcar cada item como “Ciente” ou “Providenciado”.

Não criar módulo de estoque, fornecedores, cotação, compras, inventário ou movimentação de produtos. É somente uma lista operacional de faltantes.

## 5. XP ativo desde o MVP

O XP fica visível para o próprio colaborador desde a primeira versão.

### Regras
- Conceder XP por tarefa concluída.
- Pontuação configurável pelo administrador no modelo da tarefa.
- Conceder uma única vez por instância de tarefa.
- Impedir duplicidade em reabertura, atualização ou sincronização.
- Registrar eventos de XP com origem, pontos, data, responsável e chave de idempotência.
- Não descontar XP automaticamente por atraso ou tarefa pendente.
- Falhas técnicas, cancelamentos e indisponibilidade do sistema não geram punição.
- Ajustes administrativos exigem justificativa e auditoria.
- O XP não possui valor financeiro e não interfere em salários, diárias, taxa de serviço, bônus, presença ou elegibilidade.

Nesta etapa, o checklist é a fonte de XP. Outras fontes entram somente em fases posteriores.

## 6. Capivara evolutiva

O mascote oficial da gamificação será uma capivara simpática, descontraída e original, com identidade consistente em todos os níveis.

Níveis iniciais propostos:

| Nível | Nome | XP acumulado |
|---|---|---:|
| 1 | Filhote | 0–199 |
| 2 | Aprendiz | 200–749 |
| 3 | Parceiro | 750–2.499 |
| 4 | Lenda do Boteco | 2.500–7.999 |
| 5 | Ícone do Città | 8.000+ |

Ritmo ajustado em 13/12/2026 (antes: 100/250/500, Lenda saía em ~3 semanas), já contando +1 XP por hora trabalhada. Com ~38 XP por noite (tarefas + pontualidade + horas), Aprendiz sai em ~5 noites, Parceiro em ~1 mês (fixo), Lenda em ~4 meses e Ícone do Città em ~1 ano vindo 4 noites por semana.

A capivara mantém o mesmo rosto e personalidade, evoluindo em detalhes, roupas e acessórios. A identidade visual deve combinar com o Città.

A tela do colaborador mostra:
- mascote atual;
- nível;
- XP acumulado;
- progresso até o próximo nível.

Ao subir de nível, apresentar uma comemoração visual uma única vez. Respeitar `prefers-reduced-motion`.

Não usar imagens aleatórias ou personagens visualmente inconsistentes. Preferir um conjunto de ilustrações próprias e coerentes.

## 7. Academia Città — evolução incremental

A Academia Città é a área de aprendizado profissional. A ideia está aprovada, mas deve começar simples.

### Primeira versão da Academia
- Administrador cadastra um conteúdo.
- Conteúdo pode ser vídeo por link, texto ou material de apoio.
- Administrador define título, descrição, função ou público, XP e perguntas de verificação.
- Colaborador acessa o conteúdo e conclui uma verificação simples, como um pequeno questionário.
- Sistema registra a conclusão.
- XP é creditado uma única vez após cumprir os critérios definidos.
- Colaborador consulta seus treinamentos concluídos.

Exemplo inicial:
**“Como tirar o chopp perfeito”**
- vídeo curto;
- conteúdo relacionado à função de bar/atendimento;
- perguntas simples para verificar compreensão;
- pontuação de XP configurada pelo administrador.

Outros exemplos possíveis:
- excelência no atendimento;
- boas práticas na cozinha;
- segurança na fritadeira;
- organização e conservação de bebidas;
- noções de vinhos e serviço.

Não presumir que o colaborador assistiu a um vídeo apenas porque abriu o link. Usar uma confirmação de conclusão acompanhada de questionário ou validação adequada.

### Cursos externos
Em uma etapa posterior, permitir que o colaborador envie certificado ou comprovante de curso externo. O administrador valida e, então, o XP é concedido. Não automatizar a aceitação de certificados.

### Pontuação
O administrador configura os pontos por conteúdo. Cursos mais aprofundados podem conceder XP maior que tarefas rotineiras, mas os valores devem ser calibrados com o uso real. Não fixar uma distribuição percentual rígida entre checklist, cursos, missões e reconhecimentos.

## 8. Conquistas e reconhecimento — fases posteriores

Possibilidades futuras:
- medalhas por marcos de aprendizagem;
- sequência de turnos com checklist completo;
- reconhecimento administrativo por iniciativa e ajuda à equipe;
- missões especiais;
- trilhas de especialização por função;
- aprendizado de uma segunda função;
- celebrações coletivas ligadas às metas da equipe.

Não implementar ranking público nesta fase. Evitar comparar colaboradores de forma que gere constrangimento ou competição prejudicial.

Reconhecimentos administrativos devem ter motivo registrado e não gerar XP automaticamente sem regra explícita.

## 9. Trilhas de aprendizagem futuras

Exemplos de trilhas:
- Garçom: atendimento, vendas, vinhos e experiência do cliente.
- Bar: chopp, bebidas, vinhos, conservação e organização.
- Cozinha: higiene, manipulação, preparo e organização.
- Fritadeira: segurança, óleo, equipamentos e padrão de fritura.
- Multifunção: capacitação validada em uma segunda função.

A conclusão de uma trilha poderá gerar uma conquista especial. Isso não deve, por si só, alterar cargo, remuneração ou escala.

## 10. Administração

O administrador autorizado poderá:
- criar, editar, ordenar, ativar, desativar e arquivar modelos de tarefas;
- definir funções aplicáveis;
- configurar XP de cada tarefa;
- cadastrar conteúdos da Academia;
- configurar público, perguntas, critérios e XP dos treinamentos;
- consultar checklists, itens faltantes e histórico de XP;
- validar cursos externos em fase futura.

Alterações de modelos não podem modificar registros históricos já criados.

## 11. Segurança e integridade

- Colaborador acessa apenas seus próprios checklists, XP e treinamentos, além de conteúdos explicitamente disponibilizados ao seu público.
- Administrador tem acesso conforme permissões existentes.
- Regras de segurança devem ser aplicadas no Firestore/backend, não apenas na interface.
- Cliente não pode escolher livremente a quantidade de XP a receber.
- Crédito de XP deve ser validado e idempotente.
- Eventos de XP devem ser auditáveis.
- Não armazenar documentos/certificados sem necessidade e sem controles adequados.
- Não expor dados pessoais ou financeiros de outros colaboradores.

## 12. Fora do escopo sem aprovação específica

Não alterar:
- pagamentos, diárias ou remuneração;
- rateio dos 10% de serviço;
- bônus financeiros;
- ponto e presença;
- metas coletivas existentes;
- escalas, reservas ou Google Calendar.

Não implementar penalidades automáticas, ranking público, premiação financeira por XP ou requisitos de CNH.

## 13. Estratégia de implementação

Trabalhar em entregas pequenas:

**Fase 1 — Checklist + XP + capivara**
- checklist por turno;
- modelos editáveis;
- itens faltantes da cozinha;
- XP por tarefa;
- níveis e mascote;
- painel administrativo básico;
- testes e documentação.

**Fase 2 — Academia Città básica**
- cadastro de vídeo/material;
- público por função;
- questionário simples;
- conclusão e XP idempotente;
- histórico do colaborador.

**Fase 3 — Cursos externos**
- envio de certificado;
- fila de validação administrativa;
- XP após aprovação.

**Fase 4 — Conquistas e trilhas**
- medalhas;
- missões;
- trilhas por função;
- reconhecimento positivo;
- experiências coletivas.

Não tentar implementar todas as fases em uma única alteração. Concluir e validar cada fase antes de avançar.

## 14. Critérios de qualidade

- Testar telas em 360, 390 e 430 px.
- Testar permissões entre colaboradores e administradores.
- Testar idempotência e histórico.
- Testar crédito único de XP.
- Testar transições de nível e comemoração sem repetição.
- Testar questionários e conclusão de treinamento quando a Academia for implementada.
- Documentar testes executados e limitações reais.
- Abrir PR para revisão; não fazer merge automático.

## 15. Revisão final antes da Fase 1 (Ronan, 11/12/2026)

Princípio de gestão: **o RH Città deve ajudar a desenvolver pessoas, não apenas controlar pessoas.**
O escopo da Fase 1 está fechado. Os detalhes abaixo foram consolidados sem ampliar a primeira entrega.

| # | Detalhe | Fase 1 (agora) | Depois |
|---|---------|----------------|--------|
| 1 | Configuração de XP | Mudar o XP de uma tarefa vale só para as próximas. Cada tarefa gerada guarda o XP de quando foi criada, e os eventos já concedidos são imutáveis. | — |
| 2 | Correção de tarefas | O RH pode **reabrir** uma conclusão ou marcar como **não feita**. Sempre com motivo, e cada correção fica gravada na própria tarefa (`corrections`). Tirar XP gera um evento de ajuste auditável. | — |
| 3 | Treinamentos obrigatórios | — | Conteúdos recomendados ou obrigatórios por função, sem punição. Academia, Fase 2. |
| 4 | Aprendizado entre funções | — | Reconhecer quando alguém aprende uma segunda função com habilidade validada pelo RH. Fase 3. |
| 5 | Capivara individual | XP, nível e medalhas ficam no Firestore (`gamificationProfiles`, `gamificationEvents`, `gamificationLevelUps`). Trocar de celular ou reinstalar não perde nada. | — |
| 6 | Acessibilidade | Textos curtos e simples, botões grandes (toque ≥ 44 px), funciona em 360 px e respeita "reduzir movimento". | Revisar com a equipe real. |
| 7 | Indicadores administrativos | O painel mostra XP e nível por pessoa só para o RH, sem ranking público. | Quem concluiu treinamentos e o que a equipe já aprendeu, a partir da Fase 2. |

### Plano de evolução

1. **Primeira entrega: Rotina e reconhecimento.** Checklist, XP, capivara e histórico.
2. **Segunda entrega: Aprendizado.** Academia Città, vídeos e questionários.
3. **Terceira entrega: Crescimento profissional.** Certificados, novas funções, trilhas e conquistas.
4. **Quarta entrega: Cultura de equipe.** Reconhecimento, desafios coletivos e desenvolvimento da equipe.

Não inventar mais funcionalidades agora: implementar, testar com a equipe e aprender com o uso real.
