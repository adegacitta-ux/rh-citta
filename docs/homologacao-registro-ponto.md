# Homologação — Registro de ponto RH Città

**Objetivo:** validar o fluxo atual de entrada e saída antes de liberar qualquer melhoria.
**Escopo:** testes manuais em aparelho real, sem alterar a produção, as regras do Firestore ou a branch `main`.

## Preparação
- [ ] Usar um colaborador de teste ativo.
- [ ] Confirmar que o aparelho está com data/hora automáticas e permissão de localização habilitada.
- [ ] Realizar os testes em ambiente autorizado, evitando registros de teste na operação real.
- [ ] Anotar aparelho, navegador, data, horário e resultado de cada cenário.

## Cenários de homologação

| ID | Cenário | Resultado esperado |
|---|---|---|
| P01 | Registrar entrada com internet e GPS válidos, dentro do raio | Registro criado; horário oficial vindo do servidor; tela confirma somente após gravação |
| P02 | Tentar registrar outra entrada enquanto há uma entrada aberta | Nova entrada bloqueada; registro anterior permanece aberto |
| P03 | Registrar saída de uma entrada aberta, com internet e GPS válidos | Registro existente é encerrado; saída gravada no servidor |
| P04 | Tentar registrar saída sem entrada aberta | Ação impedida com mensagem compreensível; nenhum registro indevido |
| P05 | Negar permissão de GPS | Registro não é concluído; mensagem orienta a habilitar localização |
| P06 | GPS com precisão pior que 50 m | Registro recusado com orientação para melhorar a precisão |
| P07 | Estar fora do raio de 100 m | Registro recusado; nenhum horário é gravado |
| P08 | Desligar a internet antes de iniciar o registro | Falha informada; não exibir confirmação de sucesso |
| P09 | Interromper a conexão durante o envio | Não exibir sucesso sem confirmação da gravação; conferir no Firestore se houve gravação antes de tentar novamente |
| P10 | Tocar repetidamente no botão durante o envio | A interface impede cliques repetidos enquanto a operação está em andamento |
| P11 | RH encerrar manualmente um registro aberto com justificativa | Encerramento aparece no painel com justificativa |
| P12 | Importar um registro fechado para revisão da folha | Registro importado uma única vez, com status de revisão pendente |

## Registro dos resultados

Para cada cenário, preencher:
- **Status:** aprovado / reprovado / não executado.
- **Evidência:** captura de tela ou identificação do registro no painel/Firestore, sem expor dados pessoais desnecessários.
- **Observação:** mensagem exibida, horário e comportamento percebido.

## Critérios para liberar
- [ ] P01, P02 e P03 aprovados.
- [ ] Cenários de GPS P05, P06 e P07 aprovados.
- [ ] Cenários de conexão P08 e P09 aprovados, sem falso sucesso nem duplicidade.
- [ ] Correção administrativa e importação P11 e P12 aprovadas.
- [ ] Falhas encontradas corrigidas e retestadas.
- [ ] Revisão final do PR antes de qualquer merge.

## Limites conhecidos
- O bloqueio de botões evita repetição na mesma tela, mas não é um bloqueio transacional entre dois aparelhos diferentes.
- A validação de coordenadas e precisão não comprova, sozinha, que o GPS não foi adulterado.
- Não há modo offline nem fila de sincronização neste escopo.
- Em caso de perda de conexão durante o envio, verificar se o registro foi gravado antes de repetir a ação.

**Importante:** este documento é um roteiro. Nenhum cenário é considerado aprovado até ser executado e registrado.
