# RH Città — Plano PWA (acompanhamento)

Branch: `feature/rh-citta-pwa` (criada a partir da `main` em a5cad92; não existia antes).
Regra do projeto: **sem merge automático** — o merge só acontece com OK do Ronan.

| Etapa | Situação |
|---|---|
| 1. Auditoria e preparação | ✅ concluída (11/12/2026) |
| 2. Estrutura PWA e instalação | ✅ concluída no código; falta testar em celular real após o merge |
| 3. Service worker e offline básico | ✅ concluída |
| 4. Ponto offline | ⛔ não será feita — decisão do Ronan em 11/12/2026: "Ponto continua só com internet" |
| 5. Testes e auditoria | ✅ testes automáticos; ⏳ teste manual em Android/iPhone após o merge |
| 6. Publicação | ⏳ PR aberto, aguardando revisão do Ronan |

---

## Etapa 1 — Auditoria

### Como o sistema é hoje
- **Hospedagem:** Firebase Hosting em `https://rh.cittaboteco.com.br/` (publica a `main`). O endereço antigo do GitHub Pages redireciona para lá (`novo-endereco.js`).
- **HTML principal:** `index.html` (casca mínima; o `app.js` desenha todas as telas). Cadastro público separado em `cadastro/index.html`.
- **JavaScript:** `app.js` (~300 KB, telas do admin e do colaborador), módulos `*.mjs` (payroll, clock, taxa, dashboard, gamification, escala-mes, whatsapp), `reservations.js`, `cadastro/cadastro.js`. Versões por `?v=` no `index.html`/imports.
- **CSS:** `styles.css` (~86 KB). Fontes DM Sans e Playfair Display do Google Fonts.
- **Firebase:** `firebase.js`, SDK 13.4.0 carregado do CDN `www.gstatic.com`. App Check existe mas está **desligado** (`APP_CHECK_ENABLED=false`).
- **Autenticação:** Google via `signInWithPopup`; `onAuthStateChanged` decide entre login, cadastro pendente, área do colaborador e painel admin; `signOut` no botão Sair. Persistência padrão do Firebase Auth (IndexedDB do navegador).
- **Firestore:** cache em memória (sem `persistentLocalCache`), ou seja, **nenhum dado do Firestore fica gravado no aparelho**. Regras em `firestore.rules`, publicadas à mão pelo Ronan no console.
- **Google Calendar / Drive:** token pelo Google Identity Services (`accounts.google.com/gsi/client`), só para o admin.
- **Ponto:** GPS obrigatório (precisão ≤ 50 m, ≤ 100 m do Città), só colaborador ativo, trava contra entrada duplicada (`time_entry_locks`), a regra exige `entryAt == request.time` (hora do servidor). Sem internet o app já recusa a marcação com aviso.

### O que já existia de PWA
- Manifest: **não havia**. Service worker: **não havia**. Estratégia de cache: **nenhuma**.
- Ícones: só `favicon.svg`, usado também como `apple-touch-icon` (o iPhone ignora SVG nesse papel).
- `theme-color` escuro (#171714).

### Limitações de instalação
- **Android/Chrome:** instala com manifest + ícones 192/512 + `display: standalone` + HTTPS. O GitHub Pages já serve HTTPS.
- **iPhone/Safari:** só por Compartilhar › Adicionar à Tela de Início (não existe botão de instalar automático). Ícone precisa ser PNG (`apple-touch-icon`). O app instalado no iPhone tem **armazenamento separado do Safari**: a pessoa entra com o Google de novo dentro do app.
- **Risco principal:** login com `signInWithPopup` dentro do app instalado no iPhone. Em versões recentes do iOS costuma abrir uma janela do Safari por cima e voltar logado, mas historicamente já falhou. Precisa ser testado num iPhone real logo após o merge (ver Etapa 5).

### O que não funciona sem internet (e continua assim)
Login, todos os dados (Firestore), **ponto** (decisão da Etapa 4), Pagar/Ganhos, escala, metas, dicas, reservas, Google Calendar, backup no Drive, links do WhatsApp e envio do cadastro público. Sem internet o app só abre a casca e avisa.

### Arquitetura escolhida
- `manifest.webmanifest` + ícones PNG (Android e iPhone) + metas do Safari no `index.html`.
- `sw.js` com **lista do que pode ser guardado** (só arquivos públicos). Todo o resto passa direto, sem service worker.
- `pwa.js` separado do `app.js`: registra o service worker, mostra "Sem internet" / "Conexão restabelecida" e "Nova versão — Atualizar". Não toca em login, dados nem ponto.
- **Nenhuma alteração** em `app.js`, `firebase.js`, `firestore.rules`, cálculos, metas, escalas, reservas ou permissões.

---

## Etapa 2 — Estrutura PWA e instalação

**Feito**
- `manifest.webmanifest`: nome e nome curto "RH Città", `display: standalone`, `start_url`/`scope` = `./` (mesma URL e domínio de hoje), `theme_color` #713C36 (bordô), `background_color` #F7F6F2.
- Ícones em `icons/`: 192 e 512 (normal), 192 e 512 *maskable* (Android recorta em círculo/gota sem cortar o desenho), `apple-touch-icon.png` 180×180 (iPhone). Desde 21/12/2026 o desenho é a ilustração do logo do Città (taça rosa com corações, folhas e framboesa, sem o texto), sobre creme #F7F6F2, igual ao ícone do site cittaboteco.com.br; o `favicon.svg` virou `favicon.ico` (16/32/48 px). Para gerar de novo: `python3 scripts/gerar-icones.py <citta-portal>/citta-logo.webp` e trocar o `?v=` dos ícones no HTML, manifest e `sw.js` (e o `SW_VERSION`).
- `index.html`: `<link rel="manifest">`, `apple-touch-icon` PNG, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, `mobile-web-app-capable`, `theme-color` bordô, script `pwa.js`.
- Botão **"Instalar app"** (pedido do Ronan, 11/12): no Android/Chrome usa o pedido de instalação do próprio navegador (`beforeinstallprompt`), então só aparece quando o Chrome permite instalar. No iPhone o Safari não tem instalação por botão, então ele abre o passo a passo (Compartilhar › Adicionar à Tela de Início). Não aparece com o app já instalado; ao fechar (×) volta só depois de 7 dias. Só aparece em celular/tablet: no computador não aparece (pedido do Ronan, 11/12). Desde 20/12, no Android sem pedido do navegador (Samsung Internet, ou Chrome que não dispara `beforeinstallprompt`), o convite aparece depois de 6 s e o botão abre o passo a passo pelo menu do navegador. Desde 20/12 o iPhone também recebe o convite (abre o passo a passo do Safari), mas só em rh.cittaboteco.com.br, onde o login dentro do app instalado foi testado pelo Ronan.
- Instruções para a equipe em `docs/INSTALAR-APP.md` (com texto pronto para o grupo).

**Testes:** Chrome (Android emulado) — `Page.getInstallabilityErrors` vazio = **instalável**; manifest sem erros. Teste em celular real: após o merge (Etapa 5).

---

## Etapa 3 — Service worker e offline básico

**Estratégia**
- Arquivos do próprio app (HTML, CSS, JS, ícones): **rede primeiro**, cópia local só se a rede falhar. Com internet o comportamento é igual ao de hoje (sempre a versão nova). A página tem 6 s para responder; depois disso abre a última cópia (conexão muito ruim).
- SDK do Firebase (`www.gstatic.com/firebasejs/13.4.0/…`) e fontes: cache primeiro (arquivos públicos e versionados).
- Limpeza: a página informa o que está usando; um arquivo guardado com o mesmo caminho e outra versão (ex.: `app.js?v=ANTIGO`) é apagado. Um módulo importado com e sem `?v` ao mesmo tempo (ex.: `payroll.mjs`) mantém as duas cópias — isso quebrava o offline e foi corrigido com teste.
- **Nunca interceptados nem guardados:** Firestore, Firebase Auth (login, tokens, `/__/auth`), `accounts.google.com`, `oauth2`, Calendar, Drive, App Check/reCAPTCHA, WhatsApp, qualquer POST e qualquer pedido com `Authorization`. Respostas `private`/`no-store`, parciais ou opacas também não.
- Conexão: além do `navigator.onLine` (que engana em Wi-Fi sem internet), o `pwa.js` faz um `HEAD` leve para confirmar e, quando offline, testa de novo a cada 15 s.
- Atualização controlada: versão nova do service worker fica esperando; aparece "Nova versão do RH Città disponível — Atualizar". Só recarrega quando a pessoa toca. Caches de versões antigas são apagados.
- Página não guardada e sem internet: tela "Sem internet" com botão "Tentar de novo". App preso em "Carregando…" sem internet: troca por aviso e botão.

**Segurança:** dados de colaboradores, financeiros, tokens e senhas não passam pelo cache (teste automático confere o conteúdo do cache). Duas pessoas no mesmo celular: o cache só tem arquivos públicos; o login continua sendo o do Firebase (quem usa celular de outra pessoa deve tocar em Sair, como hoje).

---

## Etapa 4 — Ponto offline

**Não implementada, por decisão do Ronan (11/12/2026).** Motivo: as regras atuais exigem hora do servidor e GPS na hora da marcação, e no plano grátis do Firebase não há Cloud Functions para validar uma marcação feita offline. Fazer fila offline exigiria aceitar a hora do celular (fácil de burlar) ou registrar a hora da chegada no servidor (hora errada). O ponto segue como hoje: precisa de internet e GPS, com aviso claro.

---

## Etapa 5 — Testes e auditoria

### Automáticos (rodam no container)
- `node --test`: **65/65** (inclui 8 novos em `sw.test.mjs`: o que vai e o que nunca vai para o cache, respostas que podem ser guardadas, troca de versão, manifest e ícones existentes).
- Teste de navegador (Chrome, celular Android emulado, 390 px; capturas em 360/390/430 px), com o SDK do Firebase simulado porque o container não acessa o CDN do Google — **20/20**:
  1. App abre online (tela de login). 2. Service worker ativo. 3. Chrome diz que é instalável. 4. Manifest sem erros. 5. Cache só com arquivos públicos (nenhum Firestore/login/API, mesmo depois de chamadas a eles). 6. Cache contém app.js, styles.css e SDK. 7. **Sem internet: app abre do cache.** 8. Aviso "Sem internet". 9. Página sem cópia offline mostra "Sem internet / Tentar de novo". 10. Aviso "Conexão restabelecida". 11. Aviso some sozinho. 12. Versão nova mostra "Atualizar" sem recarregar sozinho. 13. Ao tocar, recarrega na versão nova e apaga o cache antigo. 14. Android: aparece "Instalar app". 15. Tocar abre a instalação do Chrome. 16. iPhone: aparece "Instalar app". 17. iPhone: abre o passo a passo. 18. Fechado, não volta por 7 dias. 19. App já instalado: sem botão. 20. Sem erros de JavaScript no console.
- Peso adicionado: `sw.js` ~9 KB, `pwa.js` ~8 KB, ícones ~73 KB (baixados uma vez). Nenhuma biblioteca nova.

### Regressão do ERP
Nenhum arquivo de lógica foi alterado (`app.js`, `firebase.js`, `firestore.rules`, módulos `.mjs`, `reservations.js`, `cadastro/`). Login, cadastro, painel, colaborador, metas, dicas, escala, reservas, Calendar, ponto e permissões rodam o mesmo código; o service worker não intercepta Firestore, Auth nem APIs do Google.

### Manuais (após o merge, em celular real) — pendentes
- [ ] Android/Chrome: aparece "Instalar app", ícone bordô na tela inicial, abre sem barra do navegador, login Google funciona, ponto (entrada/saída) funciona.
- [ ] iPhone/Safari: Adicionar à Tela de Início, ícone correto, abre sem barra, **login Google dentro do app** (risco principal), ponto funciona.
- [ ] Modo avião com o app instalado: abre com aviso "Sem internet"; ao voltar, "Conexão restabelecida".
- [ ] Notebook (admin): Hoje, Pagar, Escala, Reservas/Calendar e backup no Drive continuam iguais.

---

## Etapa 6 — Publicação
- PR aberto da `feature/rh-citta-pwa` para a `main`, **sem merge automático**.
- Nada para publicar no Firebase: **nenhuma regra nem índice novo**.
- Depois do merge: Ctrl+Shift+R no notebook; celulares pegam a versão nova sozinhos (rede primeiro).

## Riscos remanescentes
1. **Login no iPhone com o app instalado** (popup). Se falhar, o plano B é continuar usando pelo Safari enquanto ajustamos o login (sem mexer em regras).
2. Conexão muito lenta (> 6 s): pode abrir a última versão guardada; na próxima abertura vem a nova.
3. Ao mudar o `sw.js`, trocar `SW_VERSION` para a equipe receber o "Atualizar".
4. O `theme-color` mudou de escuro para bordô (barra do navegador no Android).
5. O service worker também cobre `/cadastro/` (rede primeiro); sem impacto no envio.

## Como desfazer
Remover o `<link rel="manifest">` e o `pwa.js` do `index.html` e publicar um `sw.js` que só faz `self.registration.unregister()`.
