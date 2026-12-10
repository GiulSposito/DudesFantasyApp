---
id: S013
titulo: Redirecionar os links antigos direto e remover a versão clássica
tipo: slice
jornadas: [J02]
cenarios: [SC18]
capacidades: [C09]
perfil: R2
depende_de: [S012]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S013 — Redirecionar os links antigos direto e remover a versão clássica

## Resultado pretendido

Uma só versão do site: os endereços antigos redirecionam direto para o destino equivalente e o código que só servia à versão clássica sai.

## Comportamento atual → mudança

- Hoje (depois de R1): duas versões convivem e podem divergir.
- Depois: páginas antigas viram redirecionamentos de uma linha; módulos sem uso (por exemplo `pages/waivers.js`, `pages/trades.js`, `pages/players.js`, se S002 confirmar) saem; `web/js/ux/ux.css` passa para `css/theme.scss`.

## Fora do escopo

- Novas visões.

## Verificação exigida

- Os 14 endereços antigos redirecionam com os parâmetros; teste de S003 passa sem as páginas removidas.

## Perguntas abertas

- Quando remover: depois de quantas semanas sem uso da versão clássica (dono: responsável pela prioridade).

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
