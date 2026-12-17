# Tarefa para Claude — corrigir e preparar publicação das regras do Firestore

## Contexto

A publicação das regras no Firebase Console falhou com erros de sintaxe (Unexpected 'allow', Unexpected ')' e Unexpected 'match'). A falha está relacionada ao bloco `match /missing_items/{missingId}` no arquivo `firestore.rules`, que foi truncado durante a alteração para permitir que a Gestão adicione itens à lista de compras.

O PR #126 introduziu a funcionalidade de Gestão adicionar itens, mas a versão de `firestore.rules` integrada à `main` ficou malformada. Há um PR de correção aberto (#127), que deve ser revisado criticamente; não presumir que está correto apenas porque existe.

## Objetivo

Entregar um arquivo `firestore.rules` sintaticamente válido, preservar todas as regras e permissões atuais do RH Città e permitir que a Gestão crie itens na coleção compartilhada `missing_items`.

## Instruções obrigatórias

1. Leia `CLAUDE.md` antes de começar.
2. Confira o estado atual de `main`, o histórico do PR #126 e o conteúdo/diff do PR #127.
3. Trabalhe em uma branch nova baseada na `main` atualizada. Não faça alterações diretamente na `main`.
4. Audite o arquivo inteiro `firestore.rules`; não faça uma substituição parcial nem restaure cegamente uma versão antiga que possa descartar regras legítimas adicionadas depois.
5. Corrija o bloco `match /missing_items/{missingId}` mantendo:
   - leitura por administradores e colaboradores ativos;
   - criação administrativa somente com `isAdmin()`, `employeeId == null`, `employeeName == 'Gestão'`, `turnSource == 'gestao'`, status inicial `open`, campos permitidos estritamente validados e `createdBy == request.auth.uid`;
   - criação por colaborador ativo com os campos e validações que o fluxo atual do app realmente utiliza;
   - atualização administrativa de status e cancelamento do próprio item pelo colaborador, conforme as regras originais;
   - exclusão desabilitada para preservar histórico.
6. Verifique se há conteúdo duplicado ou código solto depois do fechamento final do bloco `service cloud.firestore`.
7. Atualize `firebase.json` para declarar o arquivo de regras, preservando a configuração atual de Functions. A configuração esperada deve incluir a propriedade `firestore.rules: "firestore.rules"` no formato aceito pelo Firebase CLI.
8. Não altere outras regras de negócio, coleções, funções, dados, pagamentos, ponto, reservas ou integrações.

## Validação exigida

- Validar sintaxe/compilação das regras usando ferramenta oficial do Firebase (preferencialmente Firebase Emulator Suite / Firestore Rules Unit Testing ou outro método reproduzível).
- Se o ambiente não permitir executar a validação, registrar explicitamente a limitação. Não afirmar que está validado só por inspeção visual.
- Executar testes relevantes existentes.
- Conferir o diff final para garantir que nenhuma regra não relacionada foi removida ou enfraquecida.
- Confirmar que `firebase.json` continua contendo a configuração original de Functions e agora referencia `firestore.rules`.

## Segurança e entrega

- Criar PR direcionado à `main`, com resumo, testes executados, limitações e instruções para publicação.
- **Não fazer merge.**
- **Não executar `firebase deploy` nem publicar regras no projeto Firebase.** A publicação será feita pelo responsável após revisar e aprovar o PR.
- Não substituir as regras no Firebase Console por um bloco isolado; a publicação deve usar o arquivo completo do repositório.

## Critérios de aceite

- [ ] `firestore.rules` completo e compilável.
- [ ] Gestão consegue criar itens válidos em `missing_items`.
- [ ] Colaboradores ativos continuam criando itens como antes.
- [ ] Leitura, atualização e histórico continuam protegidos.
- [ ] Nenhuma regra não relacionada foi removida ou enfraquecida.
- [ ] `firebase.json` referencia `firestore.rules` e preserva Functions.
- [ ] Validação e testes documentados com resultados reais.
- [ ] PR aberto, sem merge e sem deploy.
