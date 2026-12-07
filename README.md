# RH Città

Sistema interno de gestão de freelancers do Città Boteco de Vinhos.

## Estado atual
- Login com Google pelo Firebase Authentication.
- Autocadastro de freelancers após o primeiro login.
- Dados iniciais: nome completo, celular/WhatsApp, data de nascimento e chave PIX opcional.
- Novos cadastros ficam com status `pending` até aprovação administrativa.
- Painel administrativo lista solicitações e permite aprovar cada freelancer.
- Usuários aprovados entram em uma tela inicial da equipe; os demais módulos serão ativados por etapas.
- Hospedagem estática pelo GitHub Pages e banco no Cloud Firestore.

## Aprovação administrativa
1. Entre com a conta Google do administrador.
2. No Firestore, crie `admins/{UID_DO_ADMIN}` com `active: true`.
3. Acesse Funcionários no RH Città.
4. Clique em Aprovar no cadastro recebido.

A aprovação altera o campo `status` para `active`. O acesso administrativo continua separado do cadastro de freelancer.

## Segurança
- A configuração web do Firebase em `firebase.js` contém identificadores públicos; a proteção dos dados depende das regras.
- Publique manualmente `firestore.rules` no Firebase Console (Firestore → Regras). O commit no GitHub não publica as regras automaticamente.
- Cada freelancer pode consultar apenas o próprio documento. A listagem e aprovação são exclusivas de administradores ativos.
- O freelancer não pode alterar seu próprio status de aprovação.
- A chave PIX é opcional nesta primeira etapa; restrinja o acesso administrativo e não compartilhe os dados dos funcionários.

## Publicação
GitHub → Settings → Pages → Deploy from a branch → main → /(root).
O domínio publicado precisa estar em Authentication → Configurações → Domínios autorizados.

## Próximas etapas
Metas coletivas, disponibilidade e Google Agenda, sugestões e reclamações, importação XML do ponto, cálculo de pagamentos e premiações.

## Arquivos
- `index.html`: página base.
- `styles.css`: estilos responsivos.
- `app.js`: login, autocadastro, aprovação e navegação.
- `firebase.js`: inicialização do Firebase.
- `firestore.rules`: regras de segurança do Firestore.
