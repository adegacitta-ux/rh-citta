# Auditoria automática de responsividade

Roda o RH Città contra o emulador do Firebase (nada toca produção) e confere todas as telas em 14 tamanhos.
Detalhes do que é verificado: `docs/RESPONSIVIDADE.md`.

```bash
mkdir ~/harness && cd ~/harness
npm i firebase-tools@14 firebase@13.4.0 esbuild puppeteer-core
# SDK do Firebase local (o gstatic pode estar bloqueado na rede)
mkdir entries && for m in app app-check auth firestore functions messaging; do echo "export * from \"firebase/$m\";" > entries/firebase-$m.js; done
npx esbuild entries/*.js --bundle --format=esm --splitting --outdir=fb
cp <repo>/scripts/auditoria-responsiva/firebase.emulador.json firebase.json && cp <repo>/firestore.rules .
mkdir scripts && cp <repo>/scripts/auditoria-responsiva/*.mjs scripts/
npx firebase emulators:start --only auth,firestore --project rh-citta &   # Java 21
node scripts/seed.mjs && node scripts/seed-emp.mjs   # admin@teste.dev e colab@teste.dev, senha senha123
# papel: admin | colab | login | publico ; o 5º argumento diz em quais tamanhos tirar print
node scripts/auditoria.mjs <repo> saida admin 320,360,375,390,430,480,600,768,820,1024,1280,1440,L740x360,L915x412 360,390,430
```

Precisa do Chrome em `/usr/bin/google-chrome` (ou ajuste `executablePath`).
O tutorial passo a passo é dado como visto durante a auditoria (só no navegador de teste).
Saída: prints `.png` e `relatorio-<papel>.json`; o resumo no terminal lista cada tela com problema.
