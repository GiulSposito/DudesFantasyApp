---
id: S010
titulo: Abrir a Semana em tempo comparável ao painel atual
tipo: slice
jornadas: [J01]
cenarios: [SC11]
capacidades: [C01, C07]
perfil: R1
depende_de: [S003]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S010 — Abrir a Semana em tempo comparável ao painel atual

## Resultado pretendido

A primeira abertura do site novo não fica mais lenta que o painel atual a ponto de incomodar.

## Comportamento atual → mudança

- Hoje: a Semana chama `loadLeague()`, que lê todos os elencos, os free agents e o horizonte antes de mostrar o confronto; o tempo nunca foi medido contra `index.html`.
- Depois: tempo medido nos dois; se passar de 20% acima do painel atual, o confronto aparece primeiro e o resto carrega depois.

## Fora do escopo

- Mudar o formato do bundle.

## Verificação exigida

- Medição com o navegador sem cache, mediana de 5 aberturas de cada página, registrada na evidência.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
