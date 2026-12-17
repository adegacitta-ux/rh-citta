# RH Città — menu inferior do colaborador

A navegação inferior da área do colaborador usa `.emp-tabbar`, posicionada fixa no viewport.
A folha `employee-mobile-nav.css` complementa o estilo-base sem alterar as abas,
suas permissões ou a lógica de navegação.

## Regras de layout

- Reservar espaço inferior no conteúdo para que a última informação não fique atrás do menu.
- Respeitar `safe-area-inset-*` quando o navegador/aparelho informar a área segura.
- Usar `100dvh` com fallback para `100vh` em navegadores que não suportam a unidade dinâmica.
- Manter alvos de toque com pelo menos 48 px e permitir que rótulos curtos quebrem linha em telas estreitas.
- O menu deve permanecer acima do conteúdo, sem ficar atrás da barra de navegação do sistema.

## Validação manual

Verificar no Android (Chrome e PWA instalado), em larguras de 360, 390 e 430 px:
1. O menu aparece inteiro ao abrir a área do colaborador.
2. Ícones e rótulos ficam visíveis e os botões continuam clicáveis.
3. O menu permanece fixo durante a rolagem.
4. O último conteúdo pode ser alcançado sem ficar encoberto pelo menu.
5. A opção “Mais” abre a folha acima do menu.
6. Conferir também orientação paisagem e aparelhos com navegação por gestos ou três botões.

A validação automatizada de layout não substitui o teste em aparelhos físicos. Não declarar teste físico como concluído sem executá-lo.
