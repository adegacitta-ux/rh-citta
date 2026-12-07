# RH Città

Sistema interno de gestão de freelancers do Città Boteco de Vinhos.

## Estado atual
- Login por telefone (celular brasileiro com DDD) com Firebase Authentication, verificação por SMS e reCAPTCHA.
- Acesso liberado apenas a administradores ativos, cadastrados em `admins/{uid}` no Firestore.
- Painel geral e navegação para funcionários, metas, disponibilidade, manifestações e pagamentos. Esses módulos ainda são telas "em implementação".

## Próximas etapas
Auto cadastro e aprovação, metas coletivas, disponibilidade (Google Agenda), manifestações, importação de XML do ponto e cálculo de pagamentos.

## Segurança
- A configuração do Firebase em `firebase.js` é pública por natureza; a proteção está nas regras do Firestore e na autenticação.
- Recomendado: restringir a chave de API por domínio no Google Cloud e ativar o App Check.
- Publique as regras de `firestore.rules` no Firebase (Firestore → Regras); o arquivo no GitHub não as aplica sozinho.
- Para liberar um administrador: após ele entrar, copie o UID mostrado na tela e crie o documento `admins/{uid}` com o campo `active: true`.

## Publicação
Settings → Pages → Deploy from a branch → main → /(root). O domínio publicado precisa estar em Authentication → Domínios autorizados.

## Arquivos
- `index.html`: página base (tela de carregamento).
- `styles.css`: estilos responsivos.
- `app.js`: login, controle de acesso e navegação.
- `firebase.js`: inicialização do Firebase.
- `firestore.rules`: regras de segurança do Firestore.
