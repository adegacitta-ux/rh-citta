# Pagamentos: trava contra pagar em dobro e conta das horas

## Trava (23/12/2026)
Dois aparelhos com a tela Pagar aberta podiam marcar a mesma pessoa como paga, um sem saber do outro.
- A lista acompanha `daily_payments` ao vivo e se atualiza quando outro aparelho paga ou desfaz.
- Ao tocar em "Marcar pago", "Pagar só este" ou "Desfazer", o app confere no servidor antes de perguntar.
- A gravação é uma transação: se um dos dias já estiver pago, nada é gravado e a tela avisa.
- As regras do Firestore recusam pagar o que já está `paid` (vale também para uma aba antiga aberta). Para pagar de novo, é preciso desfazer antes.
- O bônus da meta tem a mesma conferência, transação e regra; só não se atualiza ao vivo.
- Sem internet não dá para marcar pago (antes ficava na fila do aparelho e podia gravar depois).

Limite: a trava protege o registro. Se alguém fizer o PIX e só depois tocar em "Marcar pago", o app avisa que já estava pago, mas o PIX já saiu.

## Conta das horas
Valor = minutos do ponto × valor-hora ÷ 60, arredondado só no fim. 5h20 × R$ 20,00 = R$ 106,67 (antes, R$ 106,60).
- Dia já pago mantém o valor gravado, e a diferença de centavos da conta antiga não aparece como "mudou depois do pagamento".
- Dia em aberto passa a usar a conta nova (diferença de centavos, para mais ou para menos).
- O bônus da meta continua com as horas do mês em 2 casas.
