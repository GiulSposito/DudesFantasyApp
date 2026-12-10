---
id: S005
titulo: Mostrar erro de carga e dado ausente como tal, nunca como "nenhuma ação"
tipo: slice
jornadas: [J01]
cenarios: [SC08, SC09]
capacidades: [C07]
perfil: R1
depende_de: [S003]
dividido_de: null
issue: null
estado: {execucao: proposto, verificacao: nao_executada, integracao: isolada, exposicao: nao_liberada, resultado: nao_medido}
bloqueio: null
dod_versao: null
evidencias: []
---

# S005 — Mostrar erro de carga e dado ausente como tal, nunca como "nenhuma ação"

## Resultado pretendido

Quando o DuckDB-Wasm ou um arquivo Parquet falha, o gerente vê um erro com a opção de tentar de novo, e não uma fila vazia que parece "nada a fazer". Indicadores sem dado aparecem como indisponíveis. Fecha T09 e T14 do documento.

## Comportamento atual → mudança

- Hoje (não verificado): o `boot()` de `web/js/app.js` trata erro de carga da página, mas as visões do protótipo fazem várias consultas por conta própria (`loadLeague`, `Promise.all` em `week.js`); uma consulta rejeitada pode deixar a área em "Carregando…" ou vazia.
- Depois: toda visão do shell trata falha de consulta com o banner de erro e um botão "Tentar de novo"; a fila distingue "sem dados", "erro" e "nenhuma ação".

## Regras e exemplos

```gherkin
# language: pt
Cenário: Parquet indisponível
  Dado que o arquivo de recomendações de waiver responde 404
  Quando o gerente abre a Semana
  Então a fila mostra "Não foi possível carregar os dados" com "Tentar de novo"
  E não mostra "Nenhuma ação prioritária identificada nesta captura"
```

- Probabilidade de vitória ausente: o hero e o simulador mostram "indisponível", não 0%.
- Quantis ausentes: a faixa P10–P90 some e o número fica.

## Fora do escopo

- Retentativa automática e modo offline.

## Invariantes

- Estados "carregando", "erro", "sem dados" e "nenhuma ação" têm textos diferentes.

## Verificação exigida

- Teste de navegador de S003 estendido: bloquear um arquivo Parquet (interceptação de rede no CDP) e conferir o banner de erro na Semana, em Oportunidades e no Explorer.

## Perguntas abertas

Nenhuma.

## Escalonamento

- Parar e consultar o responsável se os critérios se mostrarem contraditórios, se a dependência necessária estiver indisponível ou se o item crescer além de um slice.

## Decisões e histórico

- 2026-12-09 — criado.
