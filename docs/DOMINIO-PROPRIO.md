# RH Città no domínio próprio (rh.cittaboteco.com.br)

Decisão (19/12/2026): o RH sai do GitHub Pages e passa para o Firebase Hosting do projeto `rh-citta`,
no endereço `rh.cittaboteco.com.br`. Nenhum dado muda de lugar: Firestore, Functions e regras são os mesmos.

## O que já está no código
- `firebase.json` tem o bloco `hosting` (publica a raiz do repositório, sem `functions/`, `tests/`, `docs/`, `scripts/` e testes).
- `.github/workflows/publicar-hosting.yml` publica **só o Hosting** a cada push na `main` (ou manualmente).
- `auth-domain.mjs` escolhe o `authDomain`: no domínio próprio o login Google usa `rh.cittaboteco.com.br` em todos
  os aparelhos (o Hosting serve `/__/auth` sozinho). No GitHub Pages e em `rh-citta.web.app` nada muda.

## Passo a passo da troca (nesta ordem)
1. Criar o segredo `FIREBASE_SERVICE_ACCOUNT_RH_CITTA` no GitHub (Settings > Secrets and variables > Actions),
   com uma conta de serviço do projeto `rh-citta` com papel "Administrador do Firebase Hosting".
   Atalho: `firebase init hosting:github` cria o segredo automaticamente.
2. Fazer o merge deste PR. Conferir o workflow "Publicar RH no Firebase Hosting" verde e abrir `https://rh-citta.web.app`.
3. Firebase Console > Hosting > Adicionar domínio personalizado: `rh.cittaboteco.com.br`.
   Criar no Registro.br os registros que o Firebase mostrar (normalmente TXT + A). Esperar o status "Conectado".
4. Firebase Console > Authentication > Configurações > Domínios autorizados: adicionar `rh.cittaboteco.com.br`.
5. Google Cloud Console (projeto rh-citta) > APIs e serviços > Credenciais > cliente OAuth "Web client":
   adicionar `https://rh.cittaboteco.com.br/__/auth/handler` em URIs de redirecionamento autorizados.
6. Google Cloud Console > APIs e serviços > Credenciais > chave de API do navegador (a do `firebase.js`):
   se ela tiver restrição de sites (referenciadores HTTP), adicionar `https://rh.cittaboteco.com.br/*`.
   Se o "Web client" OAuth tiver origens JavaScript autorizadas, adicionar `https://rh.cittaboteco.com.br`.
7. Testar no domínio novo: login Google no computador, no Android e no iPhone com o app instalado na tela inicial;
   ponto, escala e notificações.
8. Avisar a equipe: abrir o endereço novo, entrar de novo, reinstalar o app e reativar as notificações
   (o navegador trata o domínio novo como outro site).
9. Depois da troca validada: trocar `PUBLIC_RESERVATION_URL` em `reservas-publico.mjs` e os links da documentação,
   e então decidir quando desligar o GitHub Pages. Até lá, manter `adegacitta-ux.github.io/__/auth`.

## Virada (feita no código por `novo-endereco.js`)
- Todas as páginas carregam `novo-endereco.js` como primeiro script. Ele só age no endereço antigo
  `adegacitta-ux.github.io/rh-citta/`:
  - no navegador (app, reservas, cadastro, privacidade) vai direto para a mesma página em `rh.cittaboteco.com.br`,
    mantendo `?` e `#`;
  - no app instalado na tela inicial **não** redireciona: mostra um aviso fixo no topo com o botão "Abrir"
    (sair do app instalado no meio do turno abriria o navegador). Cada pessoa reinstala o app pelo endereço novo.
- `PUBLIC_RESERVATION_URL` passou a ser `https://rh.cittaboteco.com.br/reservar.html`. Quem ainda tiver o link
  antigo cai no redirecionamento.
- O GitHub Pages continua publicando a `main` (é ele que serve o redirecionamento e o aviso).
- Para desfazer a virada sem mexer no domínio: remover a linha `novo-endereco.js` das 4 páginas e voltar
  `PUBLIC_RESERVATION_URL` (reverter o PR).

## Fora deste PR
- App Check continua desligado (`APP_CHECK_ENABLED = false` em `firebase.js`). Ao religar, cadastrar também
  `rh.cittaboteco.com.br` na chave do reCAPTCHA Enterprise.
- O link público de reservas (`PUBLIC_RESERVATION_URL`) só muda no passo 9, porque é o link que os clientes recebem.

## Desfazer
Remover o domínio no Firebase Hosting e voltar a usar `adegacitta-ux.github.io/rh-citta/`, que continua no ar.
