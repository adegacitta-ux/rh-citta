# Registro de ponto — arquitetura simples

## Decisão

Manter o registro de ponto do RH Città com a estrutura atual do Firestore e priorizar confiabilidade sem criar uma infraestrutura maior do que a operação precisa.

## Regras da primeira versão

- Registrar entrada e saída na coleção existente `time_entries`.
- Usar `serverTimestamp()` para os horários oficiais.
- Exigir localização dentro de 100 m do Città e precisão de GPS de até 50 m.
- Permitir uma entrada em aberto por colaborador; bloquear nova entrada quando já existir uma entrada em aberto.
- Desabilitar os botões durante o envio para evitar cliques repetidos na mesma tela.
- Exibir sucesso somente depois que a gravação for confirmada.
- Em falha de conexão, informar que o registro não foi confirmado e orientar a tentar novamente.
- Permitir correção administrativa com justificativa.
- Manter a conferência/aprovação antes de importar os registros para a folha.

## O que fica fora desta etapa

- Registro offline ou fila de sincronização.
- Coleção auxiliar de estado do ponto.
- Índices auxiliares de idempotência.
- Controle de versão ou migração de dados.
- Reconciliação automática ou mecanismos avançados de antifraude.

## Limite conhecido

A consulta de registros em aberto e o bloqueio dos botões protegem o fluxo normal e repetição na mesma tela. Isso não equivale a um bloqueio transacional contra duas marcações simultâneas feitas em dispositivos diferentes. Não adicionar essa camada agora sem evidência de que o problema ocorre; se necessário, avaliar depois um controle mínimo no documento do colaborador, sem criar uma nova coleção.

## Homologação antes de liberar

1. Registrar entrada e confirmar o horário gravado.
2. Registrar saída e confirmar o horário gravado.
3. Tentar registrar outra entrada com uma entrada ainda aberta.
4. Testar GPS negado, impreciso e fora do raio.
5. Interromper a internet durante o envio e confirmar que não aparece mensagem de sucesso.
6. Conferir correção administrativa e importação para revisão da folha.

## Separação de alterações

A melhoria de confirmação visual está no PR #8, branch `melhoria-retorno-ponto`. Esta decisão arquitetural fica em branch própria e não altera `main`, não publica regras e não faz deploy.
