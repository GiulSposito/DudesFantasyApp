---
id: S001
titulo: Fechar as decisões de produto pendentes depois de uma semana de uso
tipo: spike
jornadas: [J01, J02]
cenarios: []
capacidades: [C02, C03, C04, C09]
perfil: R1
depende_de: []
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S001 — Fechar as decisões de produto pendentes depois de uma semana de uso

## Resultado pretendido

O responsável usa o protótipo durante uma semana real (da captura posWaivers à final) e decide os pontos que o protótipo deixou em aberto. Destrava S006 (ordem das trocas), S011 (endereço da versão clássica) e confirma ou corrige as hipóteses de `produto.md`. Timebox: uma semana de uso, até a captura posWaivers da semana seguinte. Não entrega funcionalidade.

Decisões a registrar:

1. **Ordem das trocas** na fila "O que fazer agora" e em Oportunidades: ganho de pontos na semana (como está no protótipo), `trade_score` do motor, ou outro critério. Hoje o protótipo põe Rome Odunze à frente do DJ Moore, que é o #1 do motor.
2. **Padrões que o protótipo escolheu:** "Meu elenco" ligado por padrão no Explorer; ordem dos slots no duelo (QB, RB, WR, TE, FLEX, D/ST, K); pareamento melhor contra melhor dentro da posição.
3. **Versão clássica:** endereço (`classico.html`, `painel.html` ou outro) e onde fica o link para ela no site novo.
4. **Rótulo "atual"** nas abas que embutem páginas de hoje: sai na virada ou fica.
5. **Hipóteses de `produto.md`:** links antigos abrem a clássica em R1; pipeline R não muda; Liga e Lab sem visão nova em R1.

## Fora do escopo

- Implementar qualquer mudança decidida (cada uma vira item ou entra no item afetado).

## Verificação exigida

- Decisões registradas em `produto.md` › Decisões e em "Decisões e histórico" deste item, com data.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado a partir da lista de pendências da validação do protótipo.
