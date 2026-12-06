# RH Città

Sistema interno de gestão de freelancers do Città Boteco de Vinhos.

## Primeira versão
Esta entrega é a estrutura visual inicial (front-end demonstrativo):
- painel geral;
- navegação para funcionários, metas, disponibilidade, manifestações e pagamentos;
- tela de acesso visual;
- formulário de auto cadastro demonstrativo.

## Importante: antes de usar com pessoas reais
O formulário e o login ainda não gravam dados nem autenticam usuários. Não inserir dados pessoais reais nesta versão.
A autenticação por telefone deve usar Firebase Authentication com verificação por SMS; os dados devem ficar no Firestore, protegidos por regras e validações no servidor.
As integrações com Google Calendar, importação XML e cálculos de pagamento serão implementadas em etapas próprias.

## Publicação
Ative GitHub Pages em Settings → Pages → Deploy from a branch → main → /(root).

## Arquivos
- `index.html`: aplicação inicial.
- `styles.css`: estilos responsivos.
- `app.js`: navegação e demonstrações locais.
