# Prévia de cada PR (canal do Firebase Hosting)

Todo PR aberto a partir de uma branch deste repositório ganha um endereço temporário,
`https://rh-citta--pr-<número>-<branch>-<código>.web.app`, comentado no próprio PR pelo
workflow `.github/workflows/previa-pr.yml`. Cada novo commit no PR atualiza a prévia.
O endereço expira em 7 dias.

Para que serve: abrir a mudança no celular **antes** do merge. O merge na `main` continua
publicando direto em rh.cittaboteco.com.br (workflow `publicar-hosting.yml`).

Cuidados:
- A prévia usa o **mesmo Firestore de produção**. Prefira a conta de teste de colaborador e não
  confirme pagamentos nem bata ponto de verdade nela.
- Regras do Firestore e Cloud Functions **não** entram na prévia: continuam as que estão no ar.
- O login Google na prévia usa `rh-citta.firebaseapp.com` (regra de `auth-domain.mjs`). O domínio da
  prévia precisa estar em Authentication > Domínios autorizados; o Firebase costuma incluir sozinho
  ao publicar o canal. Se o login recusar o domínio, adicione-o à mão no console.
- O app instalado (PWA) continua apontando para o endereço oficial; teste a prévia no navegador.
