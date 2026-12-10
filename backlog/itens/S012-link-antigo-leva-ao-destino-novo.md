---
id: S012
titulo: Levar quem abre um link antigo ao destino equivalente no site novo, com o mesmo contexto
tipo: slice
jornadas: [J02]
cenarios: [SC15]
capacidades: [C06, C09]
perfil: R1
depende_de: [S011]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S012 — Levar quem abre um link antigo ao destino equivalente no site novo, com o mesmo contexto

## Resultado pretendido

Quem chega por um link ou favorito antigo continua vendo a página clássica, com um aviso e um link para o destino equivalente no site novo que preserva temporada, semana, time e captura.

## Comportamento atual → mudança

- Hoje: os 14 endereços antigos abrem as páginas atuais, sem relação com o site novo.
- Depois: cada página clássica mostra o aviso com o link equivalente (tabela de destinos do mapa AS-IS → TO-BE de `web/js/ux/shell.js`).

## Fora do escopo

- Redirecionamento automático (R2, S013).

## Verificação exigida

- Para cada uma das 14 páginas, o link do aviso abre a aba equivalente com os parâmetros da URL antiga.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
