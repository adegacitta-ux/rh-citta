# Academia Città (fase 2, primeira versão)

- **Onde**: colaborador › Mais › Academia Città. RH › Checklists › Academia (quem já fez, só leitura).
- **Curso no ar**: "Vinhos para Iniciantes" (3 aulas; vídeo do YouTube na aula 1). Conteúdo em `academia-curso.mjs`, portado da demo `academia-citta-mvp`.
- **Regras** (`academia.mjs`, testes em `academia.test.mjs`): aulas abrem em ordem; vídeo libera a avaliação com 80% assistido (segundos realmente tocados; sem player, "Abrir no YouTube" + "Já assisti"); 5 perguntas sorteadas de 10; passa com 80%; 3 tentativas e pausa de 24 h; só dicas de revisão, sem gabarito.
- **XP**: aula aprovada = evento `academy_lesson` (id `{emp}_academy_lesson_training_{aula}`), uma vez por aula, no mesmo saldo da capivara. Pontos fixos no `firestore.rules` (`academyLessonXp`), iguais aos de `academia-curso.mjs` (o teste confere).
- **Dinheiro**: desligado. A Academia vale só XP e conquistas (medalhas calculadas no aparelho). Ligar recompensa em dinheiro é outra entrega, sem retroativo.
- **Dados**: `academy_progress/{employeeId}` (um documento por pessoa: vídeo assistido e tentativas; guarda as últimas 20 por aula). Só a pessoa grava; RH só lê; ninguém apaga.
- **Limite conhecido**: a correção é feita no aparelho (o gabarito vai junto com o app). Quem mexer no código consegue no máximo o XP das aulas publicadas, uma vez cada (160 XP hoje). Antes de ligar dinheiro, a correção precisa ir para o servidor.
- **Nova aula**: acrescente em `academia-curso.mjs` (id, xp, 10 questões) e no mapa `academyLessonXp` do `firestore.rules`; publique as regras.
- **Teste das regras**: `node tests/academia-rules.emulator.mjs firestore.rules` (emulador do Firestore na porta 8080).
