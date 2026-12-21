# RH Città — responsividade

Base para que gestão, colaborador, login, cadastro e modais se adaptem a qualquer tela
sem correções por aparelho.

## Arquivos e ordem de carga

| Arquivo | Papel |
| --- | --- |
| `styles.css` | Estilos de cada tela (histórico, com media queries próprias). |
| `responsive.css` | **Base responsiva global**: variáveis, pontos de quebra, áreas de toque, modais, avisos fixos, teclado, paisagem e menu lateral da gestão. Vem logo depois de `styles.css`. |
| `employee-mobile-nav.css` | Só o menu inferior do colaborador e a folha "Mais". |
| `employee-brand.css` | Cores da marca na área do colaborador. |
| `employee-responsive.css` | Ajustes de largura e tipografia dentro de `.emp-app`. |

O teste `responsive.test.mjs` confere a ordem de carga, os pontos de quebra, a ausência de
`!important` e de largura fixa em `responsive.css` e o balanço de chaves de todos os CSS.

## Pontos de quebra oficiais

- `max-width:420px`: celular pequeno (320–420).
- `max-width:700px`: celular (formulários em uma coluna, ações empilhadas).
- `max-width:1000px`: tablet. Até aqui o menu lateral da gestão é gaveta (☰); acima, fica fixo e acompanha a rolagem.
- Paisagem de celular: `(orientation:landscape) and (max-height:520px)`.
- Toque: `(pointer:coarse)`, para áreas de toque de 44 px só onde o dedo é o ponteiro.

`styles.css` ainda tem pontos antigos (370, 380, 480, 560, 600, 640, 720, 900). Não foram
reescritos para não mudar telas que já funcionam; CSS novo deve usar só os oficiais.

## Variáveis

- `--rh-safe-top/right/bottom/left`: áreas seguras do iPhone e Android.
- `--rh-touch` (44px): altura mínima de botões, links de ação, `summary` e linhas com caixa de seleção no celular.
- `--rh-gutter`: margem lateral fluida.
- `--rh-modal-max-h`: altura máxima de modal (usa `100dvh`, que acompanha a barra do navegador).
- `--rh-bottom-ui`: altura do que fica fixo no rodapé (0 na gestão; menu inferior no colaborador).
  Avisos fixos (cookies, retorno de reserva, toasts) somam essa altura para não ficar embaixo do menu.

## Regras para telas novas

1. Blocos com largura fluida (`%`, `min()`, `clamp()`, `minmax(0,1fr)`), nunca `width` fixo em px.
2. Cabeçalho com título e ações: usar `.panel-heading`; as ações quebram linha sozinhas.
3. Modal: `max-height:var(--rh-modal-max-h)` e rolagem interna; botões de confirmar no fim, visíveis.
4. Campos no celular com 16 px (abaixo disso o iPhone dá zoom e a tela anda para o lado).
5. Caixas de seleção não usam `width:100%` (a base já protege).
6. Ao trocar CSS, atualizar a `?v=` no `index.html` e o `SW_VERSION` do `sw.js`.

## Teclado

- Campos têm `scroll-margin-bottom` para não parar atrás do menu inferior.
- Com um campo de texto focado no celular, o menu inferior do colaborador some e volta ao sair
  do campo (CSS `:has`, sem JavaScript; iOS 15.4+ e Chrome 105+).

## Auditoria automática

`scripts/auditoria-responsiva.mjs` abre o app no emulador do Firebase com Chrome (puppeteer)
e, em 14 tamanhos (320, 360, 375, 390, 430, 480, 600, 768, 820, 1024, 1280, 1440 e paisagem
740×360 e 915×412), visita todas as telas da gestão, todas as abas do colaborador, o modal de
edição, a folha "Mais", o login e a reserva pública. Em cada uma verifica:

- rolagem horizontal da página;
- elementos fora da tela (fora de áreas com rolagem própria);
- texto cortado;
- botões e campos menores que 32 px;
- menu inferior cobrindo botões no fim da página;
- modais que passam da tela e botão "Salvar" do modal alcançável;
- folha "Mais" acima do menu inferior.

Como rodar: ver o cabeçalho do script. É emulação no navegador: não substitui o teste em
aparelho real (teclado real, barra do sistema do Android, notch do iPhone, fonte ampliada do sistema).

## Leitura da tela inicial do colaborador (21/12/2026)

Bloco no fim de `employee-brand.css`, só visual e restrito a `.emp-app`:
textos de apoio da aba Ponto (data, "Pronto para começar", "Só registra no Città", aviso de
boas-vindas, "Como funciona o ponto", menu da conta) passam de cinza-claro (~3:1) para
`#5f6673` (~5,9:1) e de 9–12 px para 13–15 px; rótulos do menu inferior vão de 11 para 12 px;
"Responder dia a dia", o ✕ do aviso e a seta do menu da conta ganham 44 px de toque; o cartão
"Reservas do dia" perde o espaço vazio interno. Para desfazer: apagar o bloco e voltar a `?v=`.

## App do colaborador com as cores do logo (21/12/2026)

`employee-home.css`, carregado depois de `employee-responsive.css`, só visual e restrito a `.emp-app`.
Pedido do responsável: sair do marrom/bordô e deixar o app mais leve e descontraído, com as cores do logo.
- Cores do logo: vinho-escuro das letras `#380008` (texto), framboesa `#c21f55` (ação principal; o
  `#d82860` do logo fica em detalhes), rosa clarinho `#fdeef3` (fundos), verde-folha `#356650`
  ("Registrar saída", escala, "Trabalhando") e `#6b5258` nos textos de apoio. O rosa claro `#e880a0`
  só em enfeites e bordas (contraste baixo para texto).
- Fonte: Nunito em tudo no app do colaborador (títulos e hora em peso 800–900). O painel da gestão
  continua com DM Sans e Playfair.
- Telas de entrada (login, privacidade, primeiro acesso, aguardando aprovação, falha de conexão) e
  aviso de cookies também usam as cores do logo e a Nunito. O login é o mesmo para colaboradores e
  gestão; o painel da gestão, depois do login, não muda.
- `--brand-purple` dentro de `.emp-app` passa a ser framboesa, então os botões escuros antigos acompanham.
- Para desfazer: tirar o `<link>` do `employee-home.css` do `index.html` (e a Nunito do link do Google Fonts).
