---
id: S008
titulo: Avaliar trocas no mapa meu ganho e ganho do parceiro, com o equilíbrio
tipo: slice
jornadas: [J01]
cenarios: [SC04]
capacidades: [C04, C05]
perfil: R1
depende_de: [S002, S003]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S008 — Avaliar trocas no mapa meu ganho e ganho do parceiro, com o equilíbrio

## Resultado pretendido

O gerente vê no site novo o mapa de trocas (meu ganho × ganho do parceiro) e o equilíbrio de cada proposta, hoje só na página Trocas.

## Comportamento atual → mudança

- Hoje: "Mapa de trocas", "Equilíbrio" e "Todas as propostas" só existem em `trades.html` (`web/js/pages/trades.js`); Oportunidades mostra os ganhos em colunas e o Simulador mostra o lado do parceiro de uma troca por vez.
- Depois: o mapa e o equilíbrio em Mercado · Oportunidades (tipo troca) e no Simulador, com os mesmos valores.

## Fora do escopo

- Probabilidade de aceite.

## Verificação exigida

- Mesmos números que a página Trocas atual para a captura corrente; rota coberta pelo teste de S003.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
