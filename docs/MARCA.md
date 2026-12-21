# Logo do Città no RH

Só apresentação: nenhuma mudança em login, Firebase, App Check, regras, permissões ou dados.

## Onde aparece

| Tela | O que mostra | Onde fica o código |
| --- | --- | --- |
| Carregando (antes do JavaScript) | Logo completo + "GESTÃO DE PESSOAS" | `index.html` (HTML estático, não usa `marca.mjs`) |
| Login, privacidade, primeiro acesso, aguardando, inativo, falha de conexão | Logo completo + "GESTÃO DE PESSOAS" | `authBrandHtml()` em `marca.mjs` |
| Menu lateral da gestão | Só a taça, ao lado de "CITTÀ / GESTÃO DE PESSOAS" | `sidebarBrandInnerHtml()` |
| Topo do colaborador | Só a taça, à direita, discreta (avatar e menu da conta continuam) | `brandSymbolHtml()` |

Estilos: fim de `employee-brand.css` (seção "Logo do Città").

## Arquivos

- `marca/citta-logo-112.webp` e `-224.webp` (1x/2x): logo completo, exibido com 104 px de largura.
- `marca/citta-simbolo-60.webp` e `-120.webp` (1x/2x): só a ilustração da taça, sem o texto,
  que fica ilegível em tamanho pequeno.
- Origem: `citta-logo.webp` (1892×1892, fundo transparente) do repositório `citta-portal`.
  O símbolo é o recorte da ilustração acima do texto, sem o acento do "À" que invadia o recorte:
  o mesmo recorte de `scripts/gerar-icones.py` (ícones do app). Aqui fica sem fundo, para o app.

## Contraste

A taça tem contorno escuro: some em fundo escuro. Hoje todos os lugares onde ela aparece são
claros (cartão branco, menu lateral claro, topo branco do colaborador), então não há fundo extra.
Se algum desses fundos ficar escuro, ponha um fundo claro arredondado atrás da imagem.

## Trocar a arte

Gere de novo os arquivos de `marca/` com os mesmos nomes, troque `MARCA_V` em `marca.mjs`,
a `?v=` do `marca.mjs` no `app.js`, a `?v=` das imagens no `index.html` e o `SW_VERSION` do `sw.js`.
`marca.test.mjs` confere que as imagens existem e que as versões batem.

Não usamos ainda o logo em `cadastro/index.html` (Banco de Talentos) e `privacidade.html`,
que têm seu próprio "C"; ficam para uma próxima etapa, se quiser.
