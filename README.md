# RH Città

Sistema interno de gestão de pessoas do Città Boteco de Vinhos.

## Acesso
- Aplicação: https://rh.cittaboteco.com.br/ (o endereço antigo adegacitta-ux.github.io/rh-citta/ redireciona para cá)
- Cadastro público no Banco de Talentos: https://rh.cittaboteco.com.br/cadastro/
- Repositório: https://github.com/adegacitta-ux/rh-citta

## Módulos
- **Equipe:** cadastro manual, aprovação, edição, inativação e reativação; perfis vinculados a contas Google por e-mail verificado.
- **Banco de talentos:** cadastro público e interno, etapas de seleção, pesquisa e promoção de candidatos aprovados para a equipe.
- **Escala:** turnos dos freelancers ativos, indisponibilidades e sincronização com Google Calendar.
- **Reservas:** consulta somente leitura da agenda `adegacitta@gmail.com`, controle de chegada/liberação às 20h, estimativa manual de clientes sem reserva e cálculo inicial de equipe por função.
- **Reservas do dia (equipe):** botão no painel do colaborador com nome, quantidade de pessoas e mesa; a Gestão define a mesa e as alterações atualizam a lista e a descrição do mesmo evento do Google Calendar.

### Parâmetros iniciais do dimensionador
- Garçons: 20 clientes por profissional (atenção acima de 25).
- Bar: 30 clientes por profissional (atenção acima de 40).
- Cozinha: 30 clientes por profissional (atenção acima de 40).
- Fritadeira: 25 clientes por profissional (atenção acima de 35).
- Até 20h, a previsão considera as quantidades reservadas; após 20h, considera somente as chegadas confirmadas, somadas à estimativa manual de clientes sem reserva.
- Reservas sem quantidade precisam ser completadas no painel. O sistema não inventa quantidades nem aplica percentual histórico de comparecimento nesta primeira versão.

- **Equipe pela escala (22/12/2026):** cada setor mostra quantos estão na escala do dia sobre o necessário e os nomes (mesma conta de setor do calendário mensal; quem respondeu Não posso não conta). Ao tocar no setor, quem já está escalado aparece marcado e travado, com a resposta; marca-se só quem falta, e **Continuar com selecionados** abre a tela Escala. O quadro só lê a escala: remover ou trocar alguém é na tela Escala.

### Visão mensal de reservas
- O módulo oferece alternância entre **Visão diária** e **Visão mensal**.
- Na visão mensal, use **Importar mês** para consultar e atualizar as reservas de todo o mês selecionado.
- **Calendário único da operação (20/12/2026):** cada dia mostra, no mesmo calendário, as pessoas previstas (reservas + estimativa sem reserva), a equipe escalada sobre a necessária (verde = cobre, vermelho = falta gente), escalas sem resposta (⏳), quem respondeu Não posso (✕) e indisponibilidades avisadas (🚫).
- Tocar em um dia abre o detalhe abaixo do calendário: reservas, equipe por função com a resposta de cada pessoa e indisponíveis. Dali, **Ver reservas do dia** abre a visão diária e **Montar escala** abre a tela Escala na data.
- **Falta equipe nos próximos dias (22/12/2026):** a tela **Hoje** lista, da noite atual até 14 dias à frente, os dias em que alguém da escala respondeu que não vai e não sobrou ninguém, ou sobrou menos gente do que as reservas pedem. Tocar no dia abre a Escala na data. Dia sem nenhuma escala não aparece, porque o bar pode não abrir. Cancelar na Escala o turno de quem recusou tira o dia da lista.
- O resumo do mês conta dias com equipe abaixo do previsto e escalas sem resposta só de hoje em diante.
- É só leitura: não grava nada e não muda reservas, escalas nem a agenda Google. A lógica fica em `operacao-mes.mjs` (testes em `operacao-mes.test.mjs`); a necessidade por função usa as mesmas referências da visão diária. A função da escala é texto livre: "garçom/salão", "bar", "cozinha" e "fritadeira/fritura" são reconhecidas; outras aparecem como "Outras funções".
- O total mensal é a soma das previsões diárias e não representa pessoas únicas.

### Configuração Google OAuth para reservas
- O módulo usa o escopo `https://www.googleapis.com/auth/calendar.events` para consultar reservas e atualizar a descrição do evento quando a quantidade de pessoas é corrigida pelo RH. A autorização Google pode precisar ser concedida novamente após a mudança de permissão.
- No Google Cloud Console, confirme a API Google Calendar habilitada e inclua esse escopo na tela de consentimento OAuth (Data Access), se ainda não estiver listado.
- Autorize a conta `adegacitta@gmail.com` pelo botão **Conectar agenda** no módulo Reservas.
- A leitura de reservas e os controles de chegada ficam restritos às regras administrativas existentes do Firestore.
- **Ponto:** registro de entrada e saída pelo celular com captura de localização, histórico individual e consulta administrativa.
- **Ponto e pagamentos:** conferência e correção do ponto, relatório por período (com planilha CSV), tela Pagar (horas × valor da hora + taxa de serviço), rateio igualitário da taxa (corrigível até alguém receber) e bônus da meta.
- **Metas coletivas:** lançamento mensal, histórico, publicação do percentual e regra de elegibilidade após seis meses, com liberação manual administrativa.
- **Sugestões e reclamações:** canal anônimo da equipe (nome e e-mail não são gravados com a mensagem), com consulta restrita à administração.
- **Painel inicial:** indicadores de equipe, captação, metas, indisponibilidades, aniversários e pendências, além do botão **Exportar dados (backup)**, que baixa um .json com todas as coleções, inclusive as da Academia e as configurações (use de vez em quando, pois cada documento conta como uma leitura).

### Avisos de novas reservas
- A lista de pedidos do site é atualizada em tempo real no painel de Reservas.
- O administrador pode ativar ou desativar os avisos push em cada aparelho no próprio painel.
- A tela **Hoje** convida a ativar os avisos enquanto o aparelho não tiver ativado. "Agora não" esconde o convite só naquele aparelho; o botão continua em Reservas.
- Quando uma nova solicitação pública é criada, a Cloud Function `novaReservaNoCelular` envia um aviso aos aparelhos registrados dos administradores. O aviso não inclui telefone nem observações do cliente.
- Para habilitar em produção, publique as Firestore Rules atualizadas e faça o deploy das Cloud Functions. A chave VAPID já é a mesma usada pelos avisos de XP.
- O navegador precisa permitir notificações. No iPhone, o push exige iOS/iPadOS compatível e o RH Città instalado na Tela de Início; no Android, use Chrome/Edge com permissão concedida.

## App no celular (PWA)
- O RH Città pode ser instalado na tela inicial (Android: Chrome › Instalar app; iPhone: Safari › Compartilhar › Adicionar à Tela de Início). Passo a passo em `docs/INSTALAR-APP.md`; detalhes técnicos em `docs/PLANO-PWA.md`.
- `sw.js` guarda só arquivos públicos (nunca Firestore, login ou APIs do Google). Ao alterar o `sw.js`, troque `SW_VERSION`.
- Ícones (`favicon.ico` e `icons/`): ilustração do logo do Città, gerados por `scripts/gerar-icones.py` (ver `docs/PLANO-PWA.md`).

## Tecnologia
- HTML, CSS e JavaScript ES modules, hospedados no GitHub Pages e, em migração, no Firebase Hosting (`rh.cittaboteco.com.br`, ver `docs/DOMINIO-PROPRIO.md`).
- Firebase Authentication (Google) e Cloud Firestore.
- Google Calendar API via OAuth do navegador.
- Firestore Rules em `firestore.rules`.

## Testes isolados da folha
- Execute `node --test payroll.test.mjs` para validar vigência de tarifas, rateio diário em centavos e fechamento mensal.

## Testes das regras do Firestore
- Todos os testes de `tests/*.emulator.mjs` rodam no emulador pelo workflow "Testes das regras do Firestore" sempre que `firestore.rules` ou `tests/` mudam (nada toca produção).
- Para rodar um deles à mão: `npx firebase emulators:exec --only firestore --project demo-rh "node tests/<arquivo>.emulator.mjs firestore.rules"` (precisa de Java 25 e de `firebase`, `@firebase/rules-unit-testing` e `firebase-tools` instalados).
- Teste novo de regra deve terminar com `process.exit(falhas ? 1 : 0)`, senão a CI não percebe a falha.

## Publicação
1. Atualize os arquivos na branch principal do GitHub.
2. Publique manualmente o conteúdo de `firestore.rules` no Firebase Console > Firestore Database > Rules.
3. Índice do ponto (uma vez): Firebase Console > Firestore Database > Índices > Criar índice composto em `time_entries` com `employeeId` (crescente) e `entryAt` (decrescente). Está descrito em `firestore.indexes.json`. Sem ele o ponto continua funcionando, só lê mais documentos.
4. Confira o projeto Firebase `rh-citta` e a região `southamerica-east1`.
5. O GitHub Pages publica o conteúdo estático após a atualização da branch configurada.
6. O workflow "Publicar RH no Firebase Hosting" publica os mesmos arquivos no Firebase Hosting (só Hosting; regras e Functions continuam manuais).

## Segurança e limites conhecidos
- A autorização administrativa é controlada por documentos `admins/{uid}` com `active: true`; não crie administradores pelo cliente.
- Dados financeiros completos e cadastros internos são restritos ao RH pelas regras.
- A localização do ponto usa GPS do navegador. Coordenadas e precisão fornecidas pelo dispositivo não constituem prova antifraude inviolável.
- O cadastro público usa validação de campos e honeypot; não há backend para rate limiting ou verificação avançada contra robôs.
- O envio de convite por e-mail não é automatizado: o freelancer acessa com a conta Google verificada correspondente ao e-mail cadastrado.
- O sistema registra valores previstos e rateios, mas não confirma transferência bancária nem pagamento efetivo.
- Importação automática de arquivo de relógio de ponto não está implementada; os lançamentos de horas continuam manuais e precisam de conferência administrativa.

## Rotinas operacionais recomendadas
- Conferir e publicar as Firestore Rules após cada alteração de segurança.
- Conferir candidatos aprovados antes da promoção; a promoção cria cadastro ativo e não envia convite por e-mail.
- Conferir valores e participantes antes de salvar o rateio de taxa de serviço.
- Conferir registros de ponto e lançamentos de horas antes do fechamento financeiro.
- Manter cópia de segurança/exportação periódica do Firestore.
