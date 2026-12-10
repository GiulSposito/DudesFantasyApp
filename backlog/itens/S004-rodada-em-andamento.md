---
id: S004
titulo: Acompanhar uma rodada em andamento sem ver ações travadas como executáveis
tipo: slice
jornadas: [J01]
cenarios: [SC06]
capacidades: [C01, C02, C05, C07]
perfil: R1
depende_de: [S003]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S004 — Acompanhar uma rodada em andamento sem ver ações travadas como executáveis

## Resultado pretendido

Durante a rodada (capturas `posTNF` e `preMNF`), o gerente vê o realizado mais o previsto e só recebe sugestões que ainda pode executar. Fecha o cenário T02 do documento, o único estado da semana nunca exercitado com dados reais.

## Comportamento atual → mudança

- Hoje: o protótipo tem o código da fase "em andamento" (`roundPhase`, rótulo "realizado + previsto", contagem de titulares que já jogaram, itens travados fora da fila), coberto só por testes de lógica em `tests/web/ux.check.mjs`. Nunca rodou sobre uma captura real nessa fase.
- Depois: verificado numa captura real; o que estiver errado é corrigido.

## Regras e exemplos

- Hero: "realizado + previsto" e "x/y titulares já jogaram" dos dois lados.
- Duelo: jogador que já jogou mostra "pontos reais" no lugar da faixa P10–P90.
- Fila: risco, conflito de D/ST e movimentos que envolvem jogador travado não aparecem; o ajuste de escalação só sugere trocas entre jogadores não travados.
- Simulador: escolher um jogador travado mostra o aviso de travado.
- Nenhum texto diz "ao vivo".

## Fora do escopo

- Atualização em tempo real (o site mostra a última captura).

## Invariantes

- Pré-jogo e rodada encerrada continuam como em S003.

## Verificação exigida

- Passo manual aceito em R1: o gerente navega a captura posTNF ou preMNF real e registra a evidência com o `run_id`.
- A rota da captura entra no teste de S003 com as asserções acima.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado. Depende de existir uma captura posTNF ou preMNF publicada (a próxima rodada já basta).
