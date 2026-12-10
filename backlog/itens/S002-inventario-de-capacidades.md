---
id: S002
titulo: Inventariar o que cada página atual oferece e onde isso fica no site novo
tipo: spike
jornadas: [J01, J02]
cenarios: []
capacidades: [C04, C09]
perfil: R1
depende_de: []
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S002 — Inventariar o que cada página atual oferece e onde isso fica no site novo

## Resultado pretendido

Uma matriz de rastreabilidade em `docs/ux-v2-rastreabilidade.md`: para cada uma das 14 páginas atuais (`web/*.qmd` + `web/js/pages/*.js`), cada seção ou capacidade, o destino no site novo, a situação (coberta por visão nova, embutida sem mudança, lacuna) e o teste que a verifica. Atende o critério "Rastreabilidade" do §14.5 do documento de redesign. Confirma o tamanho de S007 e S008 e lista o que S013 pode remover. Timebox: 1 dia.

Lacunas já conhecidas, a confirmar:

- Waivers: "Mapa de comparação" e matriz "Dispensar → Pegar" (`pages/waivers.js`).
- Trocas: "Mapa de trocas: seu ganho x ganho do parceiro" e "Equilíbrio" (`pages/trades.js`).
- Jogadores e Painel: substituídos pelo Explorer e pela Semana; conferir colunas, perspectivas e atalhos que não foram levados.

## Fora do escopo

- Construir as lacunas encontradas (viram itens ou entram em S007 e S008).

## Verificação exigida

- Matriz cobre as 14 páginas; cada lacuna tem um item do backlog ou uma decisão de descarte registrada em `produto.md`.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
