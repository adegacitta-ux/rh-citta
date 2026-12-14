# Módulo Boas-vindas — integração de novos colaboradores

**Projeto:** RH Città  
**Módulo:** Aplicativo do colaborador  
**Fase:** Especificação funcional inicial  
**Escopo desta fase:** acolhimento e cultura da casa, em texto. Não implementar integração completa nesta etapa.

## 1. Objetivo

Oferecer a cada novo colaborador uma recepção simples, acolhedora e coerente com a cultura do Città, diretamente no aplicativo do colaborador.

A experiência deve transmitir que o Città é um ambiente leve e descomplicado, sem criar burocracia nem atrapalhar as atividades operacionais.

## 2. Princípios e restrições

- A experiência deve funcionar bem em celular.
- O conteúdo inicial será somente em texto. Vídeos e outros recursos ficam para uma etapa futura.
- O módulo de ponto deve continuar livre e acessível para o colaborador desde o primeiro acesso.
- A leitura das boas-vindas não pode ser pré-requisito para registrar entrada ou saída.
- Não bloquear, atrasar ou esconder as funções de ponto por causa do onboarding.
- Esta entrega é uma especificação; não autoriza mudanças no fluxo de ponto, autenticação, permissões ou dados existentes.
- Não criar cadastro paralelo de colaboradores nem duplicar dados do RH.

## 3. Conteúdo da tela

### Título

**Bem-vindo ao Città!**

### Mensagem de abertura

Que bom ter você aqui. Nosso Bar é leve, descomplicado e feito pra todo mundo se sentir bem.

### Seção: Boas-vindas

Aqui você vai encontrar um ambiente acolhedor, atendimento simples e a nossa proposta de vinho descomplicado.

### Seção: Primeiros passos

1. Conheça a equipe.
2. Veja nosso cardápio simples.
3. Saiba como funciona o atendimento.
4. Marque seu ponto.

### Ação principal

**Marcar ponto**

A ação deve levar à funcionalidade de ponto já existente no aplicativo. Não criar um segundo mecanismo de registro.

## 4. Comportamento esperado

- A seção Boas-vindas deve estar disponível dentro do aplicativo do colaborador.
- O colaborador deve conseguir consultar o conteúdo sem depender de vídeos, downloads ou serviços externos.
- A funcionalidade de ponto permanece disponível normalmente, inclusive para quem ainda não leu o conteúdo.
- O item “Marcar ponto” deve direcionar para o ponto existente, respeitando as regras atuais de autenticação, localização e registro.
- A implementação não deve alterar cálculos, permissões, regras do Firestore ou histórico do ponto.

## 5. Fora do escopo desta fase

Deixar para etapas futuras, mediante nova definição:

- Vídeo de boas-vindas gravado pelo responsável.
- Tour interativo pelo estabelecimento.
- Apresentação individual dos integrantes da equipe.
- Checklist formal de documentos, acessos ou treinamentos.
- Confirmações obrigatórias de leitura.
- Trilhas de treinamento e integração com a Academia Città.
- Avaliação do primeiro dia ou coleta estruturada de feedback.
- Automação de tarefas administrativas de admissão.

## 6. Critérios de aceite

- [ ] A tela apresenta o título e os textos aprovados nesta especificação.
- [ ] A seção funciona em telas móveis.
- [ ] O conteúdo é textual, sem dependência de vídeo.
- [ ] O colaborador consegue acessar o ponto sem concluir ou abrir as boas-vindas.
- [ ] A ação “Marcar ponto” encaminha para a funcionalidade de ponto existente.
- [ ] Nenhuma regra ou dado do ponto é alterado.
- [ ] Nenhum fluxo do RH existente é removido ou substituído.
- [ ] A implementação permanece integrada à arquitetura atual do RH Città, sem criar outro aplicativo ou Firebase.

## 7. Orientação para implementação

Antes de codificar, inspecionar a navegação atual do aplicativo do colaborador e identificar o ponto correto para incluir a seção. Reutilizar componentes, estilos e rotas existentes sempre que possível.

Implementar de forma isolada e incremental. Não fazer merge nem publicar sem revisão. Executar os testes existentes e acrescentar testes para garantir que o onboarding não bloqueia nem modifica o registro de ponto.

**Decisão registrada:** primeiro oferecer acolhimento e cultura da casa em texto; manter o ponto totalmente acessível desde o início; evoluir a integração em outra etapa.
