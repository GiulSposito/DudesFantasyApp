---
id: S011
titulo: Abrir o site novo na página inicial, com a versão clássica de reserva
tipo: slice
jornadas: [J02]
cenarios: [SC13, SC14, SC16, SC17]
capacidades: [C06, C07, C08, C09]
perfil: R1
depende_de: [S001, S002, S004, S005, S007, S008, S009, S010]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S011 — Abrir o site novo na página inicial, com a versão clássica de reserva

## Resultado pretendido

Walking skeleton da virada: a publicação semanal passa a abrir o site novo na página inicial, e as páginas atuais continuam no ar como versão clássica.

## Comportamento atual → mudança

- Hoje: `index.html` é o painel atual; o site novo está em `ux-v2.html`, escondido, com selo "protótipo", link "Site atual", `search: false`, noindex e o menu do Quarto escondido por CSS.
- Depois: `index.qmd` carrega o shell novo; o painel atual vai para o endereço decidido em S001; o menu do Quarto sai do site novo pela configuração, não por CSS; selo, link "Site atual", `search: false`, noindex e rótulos de origem saem; a aba Sobre vira documentação; `ux-v2.html` passa a redirecionar para a página inicial.

## Fora do escopo

- Redirecionar páginas antigas (S012, S013) e remover código (S013).

## Invariantes

- O pipeline R e o comando de publicação não mudam.
- Todas as páginas atuais renderizam e funcionam como hoje.

## Verificação exigida

- SC13 e SC14 no site publicado; SC16 provado com um render quebrado de propósito numa cópia local (nada empurrado); SC17 conferido com uma captura antiga.
- Documentação atualizada (CLAUDE.md, README, runbook, DEPLOY.md).

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
