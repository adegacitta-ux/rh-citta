# Ajuste — filtros do histórico de checklists

**Projeto:** RH Città  
**Módulo:** Checklists  
**Tela:** Histórico  
**Tipo:** Correção de interface e filtro

## Problema observado

Na tela **Checklists > Histórico**, o seletor aparece identificado como **“Ver por função”**, mas as opções exibidas são nomes de colaboradores (por exemplo: Angela, Felipe Gomes, Giulia, João, Joice, Júlia Sena, Kátia Marques, Keyse, Monalisa, Nycole Pacheco dos Santos, Ramon e Ronan Città).

O rótulo e o conteúdo do filtro não correspondem. O usuário espera filtrar por função, mas recebe uma lista de pessoas.

## Comportamento esperado

Separar a consulta em dois modos de visualização:

1. **Por função** — listar as funções/cargos cadastrados e filtrar o histórico pelas tarefas associadas a cada função.
2. **Por colaborador** — listar os colaboradores e filtrar o histórico pelas tarefas realizadas por cada pessoa.

Os nomes de colaboradores não devem aparecer dentro do seletor identificado como “Por função”.

## Requisitos de interface

- Disponibilizar uma seleção clara entre **“Por função”** e **“Por colaborador”**.
- Quando “Por função” estiver selecionado, mostrar somente funções/cargos válidos cadastrados no sistema.
- Quando “Por colaborador” estiver selecionado, mostrar somente colaboradores válidos.
- Atualizar as opções do filtro conforme o modo escolhido.
- Manter o período e os dados do histórico atuais, sem alterar os registros já salvos.
- Manter a visualização e os indicadores de progresso existentes; alterar apenas o agrupamento/filtro necessário.
- Se não houver funções ou colaboradores disponíveis, apresentar estado vazio claro, sem misturar as duas categorias.

## Regras de dados

- Reutilizar as fontes de dados já existentes para funções e colaboradores.
- Não inferir função a partir do nome da pessoa nem criar listas fixas/hardcoded.
- Não alterar registros históricos, pontuação XP, aprovações, tarefas ou regras de checklist.
- Não duplicar cadastros nem modificar permissões do RH.

## Critérios de aceite

- [ ] A tela oferece os modos “Por função” e “Por colaborador”.
- [ ] “Por função” lista apenas funções/cargos cadastrados.
- [ ] “Por colaborador” lista apenas nomes de colaboradores cadastrados.
- [ ] A seleção filtra corretamente o histórico no modo escolhido.
- [ ] O rótulo do filtro sempre corresponde às opções exibidas.
- [ ] O histórico, os percentuais e os registros existentes continuam preservados.
- [ ] Não há mudanças em XP, aprovações, tarefas, ponto ou permissões.

## Orientação para implementação

Inspecionar a implementação atual da tela de histórico e identificar a origem do seletor e dos dados. Corrigir o vínculo entre modo de visualização, opções disponíveis e filtro aplicado, reutilizando os dados já existentes. Acrescentar testes para garantir que funções e colaboradores não sejam misturados. Não alterar outras áreas do módulo Checklists.

**Evidência:** captura de tela fornecida pelo responsável em 14/12/2026, mostrando o seletor “Ver por função” aberto com nomes de colaboradores.
