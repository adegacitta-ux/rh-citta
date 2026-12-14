# Módulo Boas-vindas — integração de novos colaboradores

**Projeto:** RH Città  
**Módulo:** Aplicativo do colaborador  
**Fase:** Especificação funcional  
**Escopo desta fase:** acolhimento e cultura da casa, em texto, e requisitos de navegação/saída da conta.

## 1. Objetivo

Oferecer a cada novo colaborador uma recepção simples, acolhedora e coerente com a cultura do Città, diretamente no aplicativo do colaborador.

A experiência deve transmitir que o Città é um ambiente leve e descomplicado, sem criar burocracia nem atrapalhar as atividades operacionais.

## 2. Princípios e restrições

- A experiência deve funcionar bem em celular.
- O conteúdo inicial será somente em texto. Vídeos e outros recursos ficam para uma etapa futura.
- O módulo de ponto deve continuar livre e acessível para o colaborador desde o primeiro acesso.
- A leitura das boas-vindas não pode ser pré-requisito para registrar entrada ou saída.
- Não bloquear, atrasar ou esconder as funções de ponto por causa do onboarding.
- Esta entrega é uma especificação; não autoriza mudanças no fluxo de ponto, autenticação, permissões ou dados existentes, exceto a ação explícita de encerrar a sessão descrita nesta especificação.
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

## 4. Comportamento esperado — boas-vindas e ponto

- A seção Boas-vindas deve estar disponível dentro do aplicativo do colaborador.
- O colaborador deve conseguir consultar o conteúdo sem depender de vídeos, downloads ou serviços externos.
- A funcionalidade de ponto permanece disponível normalmente, inclusive para quem ainda não leu o conteúdo.
- O item “Marcar ponto” deve direcionar para o ponto existente, respeitando as regras atuais de autenticação, localização e registro.
- A implementação não deve alterar cálculos, permissões, regras do Firestore ou histórico do ponto.

## 5. Sair da conta (logout)

O aplicativo do colaborador deve oferecer uma opção clara para encerrar a sessão.

### Requisitos

- Exibir a opção **“Sair”** ou **“Fazer logout”** em local fácil de encontrar, preferencialmente no menu ou na área de perfil do colaborador.
- Ao acionar a opção, encerrar a sessão do usuário pelo Firebase Authentication, usando o mecanismo de autenticação já existente no projeto.
- Após o logout, redirecionar o usuário para a tela de login existente.
- Não excluir cadastro, dados do colaborador, histórico ou registros do Firestore.
- Não apagar dados locais nem marcações de ponto pendentes de sincronização quando o dispositivo estiver offline.
- Ao entrar novamente, carregar os dados vinculados à conta autenticada do próprio colaborador.
- Não criar um fluxo de autenticação paralelo nem alterar os provedores ou regras de acesso existentes.

### Critérios de aceite do logout

- [ ] A opção “Sair” fica visível e acessível na experiência do colaborador.
- [ ] Acionar “Sair” encerra a sessão Firebase Authentication atual.
- [ ] O usuário é direcionado à tela de login após sair.
- [ ] O logout não apaga dados do colaborador nem registros existentes.
- [ ] Dados e marcações pendentes de sincronização não são descartados por causa do logout.
- [ ] Um novo login permite recuperar os dados da própria conta.

## 6. Fora do escopo desta fase

Deixar para etapas futuras, mediante nova definição:

- Vídeo de boas-vindas gravado pelo responsável.
- Tour interativo pelo estabelecimento.
- Apresentação individual dos integrantes da equipe.
- Checklist formal de documentos, acessos ou treinamentos.
- Confirmações obrigatórias de leitura.
- Trilhas de treinamento e integração com a Academia Città.
- Avaliação do primeiro dia ou coleta estruturada de feedback.
- Automação de tarefas administrativas de admissão.

## 7. Critérios de aceite gerais

- [ ] A tela apresenta o título e os textos aprovados nesta especificação.
- [ ] A seção funciona em telas móveis.
- [ ] O conteúdo é textual, sem dependência de vídeo.
- [ ] O colaborador consegue acessar o ponto sem concluir ou abrir as boas-vindas.
- [ ] A ação “Marcar ponto” encaminha para a funcionalidade de ponto existente.
- [ ] Nenhuma regra ou dado do ponto é alterado.
- [ ] Nenhum fluxo do RH existente é removido ou substituído.
- [ ] A implementação permanece integrada à arquitetura atual do RH Città, sem criar outro aplicativo ou Firebase.
- [ ] O logout atende aos critérios definidos na seção 5.

## 8. Orientação para implementação

Antes de codificar, inspecionar a navegação atual do aplicativo do colaborador e identificar o ponto correto para incluir a seção e a opção de logout. Reutilizar componentes, estilos e rotas existentes sempre que possível.

Implementar de forma isolada e incremental. Não fazer merge nem publicar sem revisão. Executar os testes existentes e acrescentar testes para garantir que o onboarding não bloqueia nem modifica o registro de ponto e que o logout encerra somente a sessão, sem descartar dados pendentes.

**Decisões registradas:** acolhimento e cultura da casa em texto; ponto totalmente acessível desde o início; opção de logout no aplicativo do colaborador, sem perda de dados ou marcações pendentes.