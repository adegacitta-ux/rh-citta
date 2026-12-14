# Módulo Boas-vindas — integração de novos colaboradores

**Projeto:** RH Città  
**Módulo:** Aplicativo do colaborador  
**Fase:** Especificação funcional  
**Escopo desta fase:** acolhimento e cultura da casa em texto, conclusão registrada, liberação da Academia Città e logout.

## 1. Objetivo

Oferecer a cada novo colaborador uma recepção simples, acolhedora e coerente com a cultura do Città, diretamente no aplicativo do colaborador.

A integração apresenta a história e a cultura da casa. Sua conclusão é pré-requisito para liberar os cursos e as aulas da Academia Città. Essa exigência não pode bloquear o registro de ponto.

## 2. Princípios e restrições

- A experiência deve funcionar bem em celular.
- O conteúdo inicial será somente em texto. Vídeos e outros recursos ficam para uma etapa futura.
- O módulo de ponto deve continuar livre e acessível para o colaborador desde o primeiro acesso.
- A leitura/conclusão da integração é pré-requisito apenas para acessar os cursos e as aulas da Academia Città.
- Não bloquear, atrasar ou esconder as funções de ponto por causa do onboarding.
- Não incluir botão, link ou chamada “Marcar ponto” dentro da tela de boas-vindas/integração.
- A conclusão deve ficar registrada permanentemente, associada ao colaborador e com data e horário.
- Não criar cadastro paralelo de colaboradores nem duplicar dados do RH.
- Preservar os fluxos, autenticação, permissões e dados existentes, alterando somente o necessário para implementar os requisitos descritos.

## 3. Conteúdo da integração

### Título

**Bem-vindo ao Città!**

### Mensagem de abertura

Que bom ter você aqui. Nosso Bar é leve, descomplicado e feito pra todo mundo se sentir bem.

### Nossa história: de um recomeço a um sonho compartilhado

Em 2021, depois de uma demissão, o Ronan decidiu transformar um momento difícil em uma nova oportunidade.

Com a ajuda da Kátia, começou a vender vinhos por delivery, diretamente de casa. Era o início de um sonho construído aos poucos, com coragem, dedicação e muita vontade de fazer acontecer.

O projeto foi crescendo, conquistando clientes e mostrando que aquela ideia poderia se tornar algo maior.

Até que chegou um dia muito especial: **18 de novembro de 2023**, a data em que inauguramos o Città Boteco de Vinhos.

O que começou com algumas entregas feitas de casa se transformou em um espaço de encontros, música, comida, amizades e, claro, muito vinho.

Nossa proposta sempre foi mostrar que vinho não precisa ser complicado. Aqui, acreditamos em vinho descomplicado, atendimento leve e pessoas à vontade para aproveitar o momento.

Hoje, o Città é feito por muito mais do que paredes, mesas e garrafas. É feito por pessoas que contribuem diariamente para que cada cliente tenha uma experiência especial.

**E agora você também faz parte dessa história.**

Seja bem-vindo ao Città! Nossa história continua sendo escrita todos os dias, e queremos contar com você nessa jornada.

### Primeiros passos

1. Conheça a equipe.
2. Conheça nosso ambiente e nossa proposta.
3. Saiba como funciona o atendimento.
4. Conheça a Academia Città e os treinamentos disponíveis depois de concluir esta integração.

## 4. Conclusão da integração e liberação da Academia

- A integração deve ser apresentada ao colaborador antes de liberar o acesso aos cursos e às aulas da Academia Città.
- Ao terminar o conteúdo, o colaborador deve encontrar uma ação clara: **“Concluir integração”**.
- Ao confirmar, o sistema deve registrar a conclusão vinculada ao cadastro autenticado do colaborador.
- Registrar a data e o horário da conclusão.
- O registro deve permanecer salvo mesmo após logout, novo login ou troca de dispositivo.
- A conclusão já registrada não deve ser apagada nem ter sua data original sobrescrita por acessos posteriores.
- Depois da conclusão, liberar **todos os cursos e todas as aulas disponíveis** na Academia Città para o colaborador.
- Não exigir aprovação manual do administrador para liberar os cursos após a conclusão, salvo se houver uma regra já existente na Academia que precise ser preservada e compatibilizada.
- A integração não deve exigir prova, nota ou avaliação nesta primeira fase.

## 5. Ponto

- A funcionalidade de ponto permanece disponível normalmente desde o primeiro acesso, antes, durante e depois da integração.
- O acesso ao ponto deve continuar pelo local/atalho próprio já existente no aplicativo, fora da tela de boas-vindas/integração.
- Não incluir botão, link ou chamada para marcar ponto dentro do conteúdo de boas-vindas.
- A integração e a liberação da Academia não podem alterar cálculos, permissões, regras do Firestore ou histórico do ponto.
- Não criar um segundo mecanismo de registro de ponto.

## 6. Sair da conta (logout)

O aplicativo do colaborador deve oferecer uma opção clara para encerrar a sessão.

### Requisitos

- Exibir a opção **“Sair”** em local fácil de encontrar, preferencialmente no menu ou na área de perfil do colaborador.
- Ao acionar a opção, encerrar a sessão pelo Firebase Authentication, usando o mecanismo de autenticação já existente no projeto.
- Após o logout, redirecionar o usuário para a tela de login existente.
- Não excluir cadastro, dados do colaborador, histórico, conclusão da integração ou registros do Firestore.
- Não apagar dados locais nem marcações de ponto pendentes de sincronização quando o dispositivo estiver offline.
- Ao entrar novamente, carregar os dados vinculados à conta autenticada do próprio colaborador, incluindo o status e a data da conclusão da integração.
- Não criar um fluxo de autenticação paralelo nem alterar os provedores ou regras de acesso existentes.

## 7. Critérios de aceite

- [ ] A tela apresenta o título, a mensagem de boas-vindas e a história do Città conforme esta especificação.
- [ ] A experiência funciona em telas móveis e o conteúdo inicial é textual.
- [ ] A tela de boas-vindas não contém botão, link ou chamada “Marcar ponto”.
- [ ] O colaborador consegue acessar o ponto desde o primeiro acesso, sem concluir a integração, pelo acesso próprio já existente no aplicativo.
- [ ] Antes da conclusão, os cursos e as aulas da Academia permanecem bloqueados para o colaborador.
- [ ] A ação “Concluir integração” registra colaborador, data e horário.
- [ ] O registro permanece após logout, novo login e troca de dispositivo.
- [ ] A data original de conclusão não é sobrescrita por acessos posteriores.
- [ ] Após a conclusão, todos os cursos e aulas disponíveis ficam liberados.
- [ ] Não há exigência de avaliação ou aprovação manual nesta primeira fase.
- [ ] A opção “Sair” encerra a sessão Firebase Authentication e retorna à tela de login.
- [ ] O logout não apaga dados do colaborador, conclusão da integração ou registros existentes.
- [ ] Dados e marcações pendentes de sincronização não são descartados por causa do logout.
- [ ] Nenhuma regra ou dado do ponto é alterado.
- [ ] Nenhum fluxo existente do RH ou da Academia é removido ou substituído.

## 8. Orientação para implementação

Antes de codificar, inspecionar a navegação atual do aplicativo do colaborador, o modelo de dados do RH Città e a integração existente com a Academia Città. Identificar como o colaborador é relacionado entre os sistemas e reutilizar essa identidade, sem criar cadastros duplicados.

Implementar de forma isolada e incremental. A liberação dos cursos deve ser controlada por um estado de conclusão confiável, validado também nas regras de acesso necessárias — não apenas escondendo botões na interface. Não enfraquecer regras de segurança do Firestore nem confiar em um valor editável pelo próprio cliente sem validação adequada.

Preservar integralmente o ponto e a fila de sincronização offline. Testar conclusão, persistência após novo login, bloqueio/liberação da Academia, logout e ponto offline. Não fazer merge nem publicar sem revisão.

**Decisões registradas:** integração textual com a história do Città; conclusão obrigatória antes de liberar todos os cursos e aulas da Academia; registro permanente com data e horário; ponto acessível desde o primeiro login pelo acesso próprio do aplicativo, sem botão na tela de boas-vindas; logout sem perda de dados ou marcações pendentes.