---
id: S009
titulo: Usar o site novo no celular e só com o teclado
tipo: slice
jornadas: [J01]
cenarios: [SC10]
capacidades: [C01, C02, C03, C05]
perfil: R1
depende_de: [S003]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S009 — Usar o site novo no celular e só com o teclado

## Resultado pretendido

O gerente decide pelo celular sem rolar meia tela de cabeçalho, e consegue usar tudo só com o teclado.

## Comportamento atual → mudança

- Hoje: no celular (390 px) a barra do site e o cabeçalho de contexto (time, semana, captura) ocupam cerca de metade da primeira tela; linhas de tabela abrem a ficha só com clique; o foco nos chips e abas não foi conferido.
- Depois: cabeçalho compacto no celular; linhas, chips, abas, gaveta e simulador acessíveis por Tab, Enter e Espaço, com foco visível; Esc fecha a gaveta.

## Fora do escopo

- Aplicativo instalável (PWA).

## Verificação exigida

- Teste de S003 em 390 px confere que o duelo e o primeiro item da fila cabem nas duas primeiras telas; percurso só com teclado registrado na evidência.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
