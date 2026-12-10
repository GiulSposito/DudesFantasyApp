---
id: S003
titulo: Verificar automaticamente no navegador os cenários que o protótipo já atende
tipo: habilitador
jornadas: [J01]
cenarios: [SC01, SC02, SC03, SC07, SC12]
capacidades: [C01, C02, C03, C04, C05, C06]
perfil: R1
depende_de: []
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S003 — Verificar automaticamente no navegador os cenários que o protótipo já atende

## Resultado pretendido

Um teste de navegador versionado em `tests/web/` que percorre o site renderizado (`web/_site`) e falha se um cenário já atendido quebrar. Ele vira a evidência de SC01, SC02, SC03, SC07 e SC12 e protege esses cenários enquanto S004 a S012 mexem no shell e nas visões. Destrava a DoD de todos os itens seguintes.

## Comportamento atual → mudança

- Hoje: a verificação do protótipo foi feita com um script descartável fora do repositório (Chrome headless via CDP, `drive.mjs` no scratchpad da sessão), sem asserções além de "carregou sem erro".
- Depois: `node tests/web/ux.smoke.mjs` sobe um servidor estático para `web/_site`, abre cada rota no Chrome headless e confere textos e estados esperados.

## Regras e exemplos

- Rotas mínimas: Semana (confronto, jogos, destaques), Meu time (escalação, elenco, planejamento), Mercado (oportunidades, jogadores com `seg=ALT`, simulador com troca e waiver), Liga (competição, competitividade, construção), Lab (4 abas), Sobre.
- Para cada rota: carrega sem exceção nem erro de console vindo do código do site (o 401 de logo da ESPN, que já existe hoje, é tolerado e listado).
- SC01: na captura corrente a fila aparece com itens em ordem de tipo; o duelo tem 9 linhas.
- SC02: `#/mercado/jogadores?seg=ALT&slot=<slot>&out=<id>` mostra o banner de substitutos e só jogadores elegíveis.
- SC03: Oportunidades mostra ao menos uma aquisição com variantes e a marca de conflito quando os dados a produzem (asserção condicional, registrada).
- SC07: com `?season=<s>&week=<w-1>&run=<final>`, a Semana mostra "Vitória" ou "Derrota" e "O que o motor recomendava nesta captura".
- SC12: abrir a ficha de outro time e o Explorer `seg=TEAM` não muda o time no seletor.

## Fora do escopo

- Rodada em andamento (S004), erros de carga (S005), celular e teclado (S009), tempo de abertura (S010).

## Invariantes

- Nenhuma dependência nova de npm: Node 22 com WebSocket global e o Chrome instalado, como no script do protótipo.
- O teste lê o bundle real publicado; não usa dados fictícios.

## Verificação exigida

- O teste passa na árvore atual e falha quando uma rota é quebrada de propósito (registrar a prova na evidência).
- Documentado em `CLAUDE.md` › Tests e no runbook.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
