---
id: J02
nome: Da execução do pipeline ao site novo no ar como padrão
tipo: sistema
objetivo: G02
ator: Pipeline semanal (R/pipeline/data_pipeline.R)
participantes: [Quarto, GitHub Pages, Visitante com link antigo]
gatilho: O pipeline semanal roda com publicação ligada (.publish = TRUE) e executa quarto publish gh-pages web.
inicio: Bundle público gerado em web/data/ (manifest com privacy public).
fim_sucesso: A página inicial do site no ar é o site novo com a captura recém-publicada, e todo link antigo leva a um destino equivalente.
exclui: [Mudanças no motor R e nos marts do bundle, Outros hosts além do GitHub Pages]
passos:
- {id: J02-P1, acao: Renderizar o site com o bundle, capacidades: [C08]}
- {id: J02-P2, acao: Publicar no gh-pages, capacidades: [C08]}
- {id: J02-P3, acao: Receber o visitante pela página inicial ou por link antigo, capacidades: [C09, C06]}
- {id: J02-P4, acao: Mostrar a captura e a idade dos dados, capacidades: [C07]}
cenarios:
- {id: SC13, nome: Publicação semanal abre o site novo na página inicial com a captura nova, tipo: principal}
- {id: SC14, nome: Versão clássica acessível durante a transição, tipo: alternativo}
- {id: SC15, nome: Link antigo com parâmetros leva ao destino equivalente, tipo: alternativo}
- {id: SC16, nome: Falha no render não altera o site no ar, tipo: falha}
- {id: SC17, nome: Bundle publicado sem a captura mais recente, tipo: incerto}
- {id: SC18, nome: Links antigos redirecionam direto depois da remoção do legado, tipo: alternativo}
---

# J02 — Da execução do pipeline ao site novo no ar como padrão

## Narrativa

O pipeline gera o bundle e chama `quarto publish gh-pages web`, que renderiza o projeto inteiro e empurra `_site` para a branch `gh-pages`. Hoje a página inicial é o painel atual e o protótipo fica em `ux-v2.html`. Ao fim desta jornada, a página inicial é o site novo; em R1 as páginas atuais seguem no ar como versão clássica, com link para o destino equivalente, e em R2 os endereços antigos redirecionam direto.

## Mapa

| Passo | R1 — Site novo como padrão | R2 — Legado removido |
|---|---|---|
| J02-P1 Renderizar | index.qmd carrega o shell novo; páginas clássicas renderizam como hoje | Páginas antigas viram redirecionamentos |
| J02-P2 Publicar | Mesmo comando do pipeline | Mesmo comando |
| J02-P3 Receber o visitante | Página inicial nova; link antigo abre a clássica com aviso e destino equivalente | Link antigo redireciona com os parâmetros |
| J02-P4 Captura e idade | Pílulas de fase, captura e saúde dos dados | Idem |

## Cenários e exemplos

### SC13 — Publicação semanal abre o site novo na página inicial com a captura nova

```gherkin
# language: pt
Cenário: Publicação semanal
  Dado uma captura posWaivers recém-gerada com bundle público
  Quando o pipeline publica o site
  Então a página inicial no ar abre Semana · Meu confronto dessa captura
  E não há selo "protótipo", link "Site atual" nem noindex
```

### SC14 — Versão clássica acessível durante a transição

```gherkin
# language: pt
Cenário: Usar a versão clássica
  Dado o site novo como página inicial
  Quando o visitante segue o link "versão clássica"
  Então abre o painel atual com o menu de 4 grupos e todas as páginas atuais funcionando
```

### SC15 — Link antigo com parâmetros leva ao destino equivalente

```gherkin
# language: pt
Cenário: Link antigo de escalação
  Dado o endereço antigo lineup.html?season=2026&week=13&team=4
  Quando o visitante o abre
  Então vê a escalação clássica com um aviso e um link para Meu time · Escalação
  E o link preserva temporada, semana e time
```

### SC16 — Falha no render não altera o site no ar

```gherkin
# language: pt
Cenário: Render quebrado
  Dado uma mudança que faz o quarto render falhar
  Quando o pipeline tenta publicar
  Então nada é empurrado para gh-pages
  E o site no ar continua sendo a última versão publicada
```

### SC17 — Bundle publicado sem a captura mais recente

```gherkin
# language: pt
Cenário: Captura atrasada
  Dado que a última captura publicada tem mais de um dia
  Quando o visitante abre o site
  Então vê a etiqueta da captura e há quanto tempo ela foi feita
  E o site não apresenta esses dados como atuais
```

### SC18 — Links antigos redirecionam direto depois da remoção do legado

```gherkin
# language: pt
Cenário: Redirecionamento direto
  Dado a versão clássica removida
  Quando o visitante abre trades.html?team=4
  Então é levado a Mercado · Oportunidades do time 4 sem passo intermediário
```

## Tratamento operacional

Se uma publicação sair com defeito, o mantenedor reverte publicando de novo a partir do commit anterior (`quarto publish` sobre a árvore anterior); em R1 a versão clássica cobre o intervalo.

## Perguntas abertas

- Nome e endereço da versão clássica (por exemplo `classico.html` ou `painel.html`): decidido em S001.
