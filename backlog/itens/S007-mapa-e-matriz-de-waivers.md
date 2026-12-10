---
id: S007
titulo: Comparar candidatos de waiver no mapa e na matriz dispensar-pegar dentro do Mercado
tipo: slice
jornadas: [J01]
cenarios: [SC05]
capacidades: [C04]
perfil: R1
depende_de: [S002, S003]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S007 — Comparar candidatos de waiver no mapa e na matriz dispensar-pegar dentro do Mercado

## Resultado pretendido

O gerente encontra no site novo as duas análises visuais que a página Waivers oferece hoje, ligadas à lista unificada de Oportunidades.

## Comportamento atual → mudança

- Hoje: o "Mapa de comparação" e a matriz "Dispensar → Pegar" só existem em `waivers.html` (`web/js/pages/waivers.js`).
- Depois: disponíveis em Mercado · Oportunidades quando o tipo é waiver (ou numa perspectiva própria), com os mesmos valores para a mesma captura.

## Fora do escopo

- Novas análises além das que já existem.

## Verificação exigida

- Mesmos números que a página Waivers atual para a captura corrente; rota coberta pelo teste de S003.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
