---
id: S006
titulo: Ordenar as trocas pelo critério decidido
tipo: slice
jornadas: [J01]
cenarios: [SC01, SC04]
capacidades: [C02, C04]
perfil: R1
depende_de: [S001]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S006 — Ordenar as trocas pelo critério decidido

## Resultado pretendido

A fila "O que fazer agora" e Oportunidades passam a escolher e ordenar as trocas pelo critério que o responsável decidir em S001, e a explicação "Como a fila é ordenada" diz qual é.

## Comportamento atual → mudança

- Hoje: `buildQueue` e `opportunitiesView` ordenam pelo ganho de pontos na semana e, sem ganho na semana, pelo ganho somado no horizonte.
- Depois: o critério decidido, com teste em `tests/web/ux.check.mjs`.

## Fora do escopo

- Probabilidade de aceite do parceiro.

## Verificação exigida

- `ux.check.mjs` cobre a nova ordem; o teste de navegador de S003 confere o primeiro item de troca na captura corrente.

## Perguntas abertas

- Qual é o critério (decisão de S001, dono: responsável pela prioridade).

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
