# RH Città — menu inferior do colaborador

A navegação inferior da área do colaborador usa `.emp-tabbar`, posicionada fixa no viewport.
A folha `employee-mobile-nav.css` complementa o estilo-base sem alterar as abas,
suas permissões ou a lógica de navegação.

## Regras de layout

- Reservar espaço inferior no conteúdo para que a última informação não fique atrás do menu.
- Respeitar `safe-area-inset-*` quando o navegador/aparelho informar a área segura.
- Usar `100dvh` com fallback para `100vh` em navegadores que não suportam a unidade dinâmica.
- Manter alvos de toque com pelo menos 48 px e permitir que rótulos curtos quebrem linha em telas estreitas.
- O menu deve permanecer acima do conteúdo e da marca-d'água do colaborador, sem ficar atrás da barra de navegação do sistema.
- A folha “Mais” deve ficar acima do menu inferior.
- Ao alterar o CSS do menu, atualizar também a query string do arquivo no `index.html`.
- Ao precisar forçar a atualização dos arquivos instalados no PWA, incrementar `SW_VERSION` em `sw.js`.

## Histórico da correção Android

A imagem de teste em Android mostrou a área do colaborador sem o menu inferior. Na inspeção,
foi identificado que a marca-d'água usa `z-index: 50`, acima do menu anterior (`z-index: 30`).
O ajuste eleva o menu para `z-index: 100` e a folha “Mais” para `z-index: 110`, além de
trocar a versão do CSS e incrementar a versão do cache do service worker para solicitar
uma atualização do PWA.

## Validação manual

Verificar no Android (Chrome e PWA instalado), em larguras de 360, 390 e 430 px:
1. O menu aparece inteiro ao abrir a área do colaborador.
2. Ícones e rótulos ficam visíveis e os botões continuam clicáveis.
3. O menu permanece fixo durante a rolagem.
4. O último conteúdo pode ser alcançado sem ficar encoberto pelo menu.
5. A opção “Mais” abre a folha acima do menu.
6. Conferir também orientação paisagem e aparelhos com navegação por gestos ou três botões.

A validação automatizada de layout não substitui o teste em aparelhos físicos. Não declarar teste físico como concluído sem executá-lo.


## Ajuste para PWA Android com navegação de três botões

O teste real no Galaxy A15 (PWA instalado, navegação Android por três botões) mostrou que o `safe-area-inset-bottom` pode não reservar a faixa do sistema. Por isso, o menu inferior passa a manter um recuo mínimo de 32 px do limite da viewport em aparelhos compactos, além da safe area quando disponível. O espaço reservado no conteúdo e a posição da folha “Mais” acompanham esse recuo. A versão do CSS e o cache do service worker devem ser incrementados juntos. Validar em PWA instalado com navegação de três botões e por gestos, incluindo aparelhos iOS.


## Segundo ajuste de altura no Galaxy A15

Após o primeiro ajuste, o menu voltou a ficar visível, mas o teste físico mostrou que ainda estava muito próximo da barra de navegação Android. O recuo mínimo inferior foi aumentado de 32 px para 52 px. O espaço reservado no conteúdo e a posição da folha “Mais” foram ampliados em 20 px para acompanhar o menu. Atualizar em conjunto a versão do CSS e o cache do service worker (`20261217-nav4`). Validar novamente no PWA instalado do Galaxy A15, conferindo distância confortável da barra do sistema, botões clicáveis e conteúdo final acessível.

## Menu encostado na borda (19/12/2026)

A revisão de design mostrou que o recuo fixo de 52 px valia para todos os aparelhos: no navegador e no iPhone sobrava uma faixa abaixo do menu, com o conteúdo passando por baixo dele. Agora o menu fica em `bottom: 0` e a folga do Galaxy A15 vira preenchimento branco dentro do próprio menu (`padding-bottom: max(58px, …)`), aplicada só quando o app está instalado no Android (classe `.is-android-app`, decidida por `nav-inferior.mjs`). A altura útil dos botões no A15 continua a mesma; nos outros aparelhos vale só a `safe-area-inset-bottom`. Os rótulos inativos passaram de #9aa1ad para #5f6673 (contraste ~5,9:1) e de 10,5 px para 11 px. Validar de novo no PWA do Galaxy A15 e no iPhone instalado.
