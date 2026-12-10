# Dudes Fantasy App — Redesign de produto, experiência e arquitetura de informação

> **Especificação funcional e conceitual para implementação assistida por Claude Code**  
> Versão 1.0 · 09/12/2026  
> Status: proposta de evolução, não implementação validada.

**Aplicação atual:** [Dudes Fantasy App](https://giulsposito.github.io/DudesFantasyApp/)  
**Repositório:** [GiulSposito/DudesFantasyApp](https://github.com/GiulSposito/DudesFantasyApp)

---

## Como utilizar este documento

Este documento consolida a avaliação de produto e a proposta de reorganização do Dudes Fantasy App. Ele preserva as decisões de experiência, a arquitetura de informação, os wireframes dos painéis, os fluxos, as oportunidades de deduplicação e o roadmap discutidos na análise original.

Os wireframes em blocos de texto especificam a **hierarquia, o agrupamento e a disposição relativa dos elementos**, não dimensões fixas, identidade visual nova ou valores reais da liga. Os diagramas Mermaid complementam os wireframes. Os exemplos de jogadores, semanas, pontos e probabilidades são fictícios e não devem ser inseridos como dados de produção.

A seção 14 contém instruções complementares de implementação e validação para Claude Code. Ela operacionaliza a proposta, sem alterar seu escopo funcional original.

### Índice

1. [Entendimento do produto atual](#1-entendimento-do-produto-atual)
2. [Diagnóstico e oportunidades de deduplicação](#2-diagnóstico-e-oportunidades-de-deduplicação)
3. [Pivot de produto](#3-pivot-de-produto)
4. [Nova arquitetura de informação](#4-nova-arquitetura-de-informação)
5. [Experiência e wireframes por área](#5-experiência-e-wireframes-por-área)
6. [Experiência orientada ao ciclo semanal](#6-experiência-orientada-ao-ciclo-semanal)
7. [Padronização das perspectivas analíticas](#7-padronização-das-perspectivas-analíticas)
8. [Entidades e pivots contextuais](#8-entidades-e-pivots-contextuais)
9. [Mapa de migração funcional](#9-mapa-de-migração-funcional)
10. [Arquitetura técnica proposta](#10-arquitetura-técnica-proposta)
11. [Roadmap de implementação](#11-roadmap-de-implementação)
12. [Indicadores de sucesso](#12-indicadores-de-sucesso)
13. [Avaliação final e princípios de produto](#13-avaliação-final-e-princípios-de-produto)
14. [Instruções para implementação com Claude Code](#14-instruções-para-implementação-com-claude-code)

---

# 1. Entendimento do produto atual

## 1.1. Visão geral

O Dudes Fantasy App tem capacidade analítica para ser muito mais do que um dashboard de Fantasy Football. Ele pode funcionar como um verdadeiro **Decision Support System (DSS)** para o gestor de um time.

O produto utiliza dados da liga ESPN, projeções de múltiplas fontes obtidas com `ffanalytics`, histórico, simulações Monte Carlo e otimização de escalação. A publicação utiliza site estático Quarto, Parquet e DuckDB-Wasm para exploração no navegador. O motor de decisão está implementado em R.

A principal oportunidade não é adicionar funcionalidades, mas reorganizar as existentes em torno de:

- Decisões que o jogador precisa tomar.
- Objetivos competitivos de curto e longo prazo.
- Momento da temporada e ciclo de cada rodada.
- Entidades de negócio compartilhadas.
- Acesso progressivo à profundidade analítica.

**Hipótese central:** simplificar a experiência sem perder capacidade analítica.

## 1.2. Quatro propósitos coexistentes

| Área conceitual | Propósito | Frequência de uso esperada |
|---|---|---|
| Decision Engine | Decidir escalação, aquisição, dispensa e troca de jogadores. | Diária/semanal |
| Matchup Analytics | Acompanhar o confronto, probabilidades, desempenho e cenários. | Antes e durante os jogos |
| League Intelligence | Classificação, força, retrospectivas, Survival, troféus e avaliação do draft. | Semanal e sazonal |
| Analytics Lab | Acurácia, fontes, backtesting, cobertura e saúde dos dados. | Eventual/técnica |

Os quatro propósitos são legítimos e complementares. Eles não precisam ter o mesmo peso na navegação primária.

## 1.3. Organização atual (AS-IS)

A navegação identificada na análise original possui 14 páginas em quatro grupos. O simulador de trocas é uma capacidade interna, não uma décima quinta página independente.

```text
DUDES FANTASY — AS-IS
│
├── Minha semana
│   ├── Painel
│   ├── Confronto
│   └── Escalação
│
├── Mercado
│   ├── Waivers
│   └── Trocas
│
├── Liga
│   ├── Placar da rodada
│   ├── Resumo da rodada
│   ├── Classificação e força
│   ├── Rank
│   └── Draft
│
└── Dados
    ├── Jogadores
    ├── Projeções e fontes
    ├── Acerto do modelo
    └── Saúde dos dados
```

Essa estrutura é coerente com uma evolução incremental: cada capacidade analítica acabou ganhando seu espaço. No entanto, a navegação reflete mais as funcionalidades implementadas do que o processo mental de quem gerencia um time de Fantasy Football.

---

# 2. Diagnóstico e oportunidades de deduplicação

## 2.1. Tipos de sobreposição

| Tipo | Descrição | Consequência |
|---|---|---|
| Funcional | Páginas diferentes permitem realizar análises essencialmente iguais. | Mais destinos e caminhos de navegação. |
| Informacional | Indicadores e dados reaparecem em diversas telas. | Redundância visual e risco de inconsistência. |
| Cognitiva | Formas diferentes de comparar os mesmos jogadores, times ou oportunidades. | O usuário precisa reaprender a interpretar informações equivalentes. |

A redundância cognitiva é especialmente relevante: não basta compartilhar componentes de código se a linguagem de interação continua fragmentada.

## 2.2. Matriz de deduplicação

| Funcionalidades atuais | Sobreposição estimada | Proposta |
|---|---|---|
| Painel + Confronto + Placar | Alta | Consolidar a experiência da rodada. |
| Placar + Resumo da rodada | Alta | Uma visão que evolui com o estado da rodada. |
| Classificação e força + Rank | Alta | Unificar as perspectivas da temporada. |
| Jogadores + Free agents | Muito alta | Catálogo único com filtros contextuais. |
| Escalação + Mapa de comparação dos waivers | Alta | Comparador universal de jogadores. |
| Waivers + Trocas | Parcial | Unificar descoberta e avaliação de oportunidades, preservando restrições específicas. |
| Simulador de troca + Recomendações de troca | Alta | Recomendações como cenários pré-configurados do simulador. |
| Draft + Análise de desempenho da liga | Parcial | Agrupar na inteligência da temporada. |
| Projeções e fontes + Acerto do modelo + Saúde dos dados | Parcial | Consolidar no Analytics Lab. |

As classificações são avaliações heurísticas, não medidas quantitativas de duplicação de código.

## 2.3. Painel, Confronto e Placar da rodada

O Painel já apresenta confronto, probabilidade de vitória, titulares, melhores ações e demais confrontos. Confronto aprofunda a comparação posição a posição e a evolução da probabilidade de vitória. Placar apresenta novamente os confrontos da liga.

São representações diferentes do mesmo objeto de negócio: **Rodada**.

### Solução

Uma única área de rodada com diferentes perspectivas e estados.

```text
┌──────────────────────────────────────────────────────────────────┐
│ RODADA                                              Semana [14 ▾]│
├──────────────────────────────────────────────────────────────────┤
│ [ Meu confronto ]        [ Todos os jogos ]        [ Destaques ]  │
├──────────────────────────────────────────────────────────────────┤
│ O conteúdo se adapta ao estado da rodada:                         │
│                                                                  │
│ PRÉ-JOGO             EM ANDAMENTO           ENCERRADO             │
│ Projeção             Realizado + previsto   Resultado final      │
│ Preparação           Cenários de desfecho   Retrospectiva         │
│ Ações disponíveis    Ações ainda possíveis  Aprendizado           │
└──────────────────────────────────────────────────────────────────┘
```

```mermaid
stateDiagram-v2
    [*] --> PreJogo
    PreJogo --> EmAndamento: Jogos iniciados
    EmAndamento --> Encerrado: Resultados finalizados
    Encerrado --> [*]
    state "Pré-jogo: preparar" as PreJogo
    state "Em andamento: acompanhar" as EmAndamento
    state "Encerrado: aprender" as Encerrado
```

O usuário não precisa alternar entre páginas diferentes para acompanhar a transformação do mesmo confronto ao longo da semana.

## 2.4. Classificação, força e Rank

Classificação e força já oferecem ranking de força, comparação campanha × potencial e heatmap posicional. Rank acrescenta evolução histórica, pontos acumulados e Survival.

Todos são perspectivas da mesma entidade: **competição/temporada**.

| Perspectiva | Pergunta respondida |
|---|---|
| Classificação | Quem está ganhando? |
| Power Ranking | Quem possui o melhor elenco? |
| Evolução | Quem melhora ou piora? |
| Força por posição | Onde cada time é forte ou fraco? |
| Performance × potencial | Quem entrega abaixo ou acima do potencial? |
| Survival | Quem continua vivo? |
| Draft | Quem construiu melhor seu elenco? |

Não eliminar nenhuma dessas capacidades. Consolidar a navegação, preservar as diferenças metodológicas e permitir pivot entre perspectivas.

## 2.5. Jogadores, free agents e elenco

A página Jogadores já contém filtros por posição, proprietário e cobertura das projeções. Waivers possui sua própria tabela de free agents. Escalação lista jogadores do próprio time.

O jogador deve ser tratado como uma entidade única, com diferentes recortes.

```mermaid
flowchart TB
    R[Meu elenco] --> E[Player Explorer]
    F[Free agents] --> E
    O[Outros times] --> E
    E --> D[Ficha individual]
    E --> C[Comparador universal]
    E --> S[Simulador de movimentos]
```

O `Player Explorer` será a implementação canônica de busca, filtro, ordenação e seleção de jogadores. Pode ser incorporado a diferentes contextos, sem criar catálogos independentes.

| Situação do jogador | Ações contextuais |
|---|---|
| Meu titular | Colocar no banco, comparar. |
| Meu reserva | Escalar, dispensar, comparar. |
| Free agent | Simular aquisição, comparar. |
| Em waivers | Avaliar aquisição, prioridade e restrições. |
| Pertence a outro time | Simular proposta de troca. |
| Lesionado | Avaliar substitutos. |
| Em bye week | Encontrar substituto temporário. |

Lesão e bye são condições que podem coexistir com a propriedade do jogador; não são classes de propriedade mutuamente exclusivas.

As ações no Dudes são simulações ou recomendações. A execução oficial permanece na ESPN.

## 2.6. Comparação de jogadores

Já existe um componente compartilhado de mapa de comparação utilizado em Escalação e Waivers, além de um drawer de jogador com projeções, quantis, histórico, fontes e alternativas elegíveis.

Evoluir esses componentes para um **comparador universal**, acessível de qualquer área.

O usuário seleciona jogadores e muda a perspectiva analítica:

- Semana atual.
- Próximas semanas.
- Horizonte completo.
- Restante da temporada, quando disponível.
- Desempenho realizado e recente.
- Média, consistência, piso, teto e valor sobre reposição (quando suportado).

Perguntas atendidas pelo mesmo componente:

- Devo escalar A ou B?
- Devo dispensar A para adquirir B?
- Devo trocar A por B?
- Qual é a melhor opção de FLEX?
- Quem tem maior potencial apesar da média projetada inferior?

### Wireframe de componente compartilhado

```text
┌──────────────────────────────────────────────────────────────────┐
│ COMPARAR JOGADORES                                    [ Fechar ] │
├──────────────────────────────────────────────────────────────────┤
│ Perspectiva [ Esta semana ▾ ]         [ + Adicionar jogador ]    │
├─────────────────────────────┬────────────────────────────────────┤
│ JOGADOR A                   │ JOGADOR B                          │
│ Meu elenco · RB             │ Free agent · RB                    │
├─────────────────────────────┴────────────────────────────────────┤
│ Métrica                 A                 B                      │
│ Média                   ...               ...                    │
│ Piso (P10)              ...               ...                    │
│ Mediana (P50)           ...               ...                    │
│ Teto (P90)              ...               ...                    │
│ Disponibilidade        ...               ...                    │
│ Histórico / gráfico de distribuição comparável                  │
├──────────────────────────────────────────────────────────────────┤
│ [ Ver ficha A ]  [ Ver ficha B ]       [ Simular movimento ]    │
└──────────────────────────────────────────────────────────────────┘
```

O wireframe acima explicita o componente proposto; não determina métricas que ainda não existam nos dados.

---

# 3. Pivot de produto

## 3.1. De Analytics Dashboard para Fantasy Football Decision Cockpit

**O usuário deveria entrar no aplicativo e imediatamente saber se existe algo que ele pode fazer para aumentar suas chances de vitória ou melhorar seu time.**

```mermaid
flowchart LR
    subgraph ASIS[Paradigma atual]
        direction TB
        A1[Consultar informações] --> A2[Explorar relatórios]
        A2 --> A3[Interpretar dados]
        A3 --> A4[Tomar decisão]
    end
    subgraph TOBE[Paradigma proposto]
        direction TB
        B1[Identificar oportunidades] --> B2[Priorizar decisões]
        B2 --> B3[Validar com dados]
        B3 --> B4[Executar na ESPN]
    end
```

Os dados passam a ser instrumentos de investigação e validação de uma decisão, e não um conjunto de relatórios que o usuário precisa percorrer antes de decidir.

## 3.2. Jobs to be Done

| Job to be Done | Frequência estimada | Importância |
|---|---|---|
| Saber o que preciso fazer agora | Diária | Crítica |
| Maximizar minhas chances de vitória | Semanal | Crítica |
| Definir minha escalação | Semanal | Crítica |
| Melhorar meu elenco | Semanal | Alta |
| Antecipar lesões, byes e fraquezas | Semanal | Alta |
| Acompanhar meu confronto | Dias de jogos | Alta |
| Avaliar meu desempenho | Pós-rodada | Alta |
| Acompanhar a competição e os amigos | Semanal | Alta |
| Entender se o modelo é confiável | Eventual | Média |
| Investigar a qualidade dos dados | Eventual | Técnica |

A dimensão de entretenimento e competitividade entre os participantes deve permanecer. O pivot não transforma todos os relatórios em recomendações nem exclui funcionalidades sociais.

---

# 4. Nova arquitetura de informação

## 4.1. Sitemap TO-BE

Substituir os quatro grupos atuais com 14 páginas por **quatro áreas principais orientadas a objetivos**, mais uma área analítica auxiliar.

```text
DUDES FANTASY — TO-BE
│
├── 01. SEMANA (Home / Command Center)
│   ├── Meu confronto
│   ├── Todos os jogos
│   └── Resumo e destaques
│
├── 02. MEU TIME
│   ├── Escalação
│   ├── Elenco
│   └── Força e planejamento
│
├── 03. MERCADO
│   ├── Oportunidades (waivers + trocas)
│   ├── Explorar jogadores (Player Explorer)
│   └── Simulador universal
│
├── 04. LIGA
│   ├── Competição (classificação, evolução, Survival)
│   ├── Competitividade (power ranking, força, potencial)
│   └── Construção do elenco (draft e retrospectiva)
│
└── AUXILIAR. ANALYTICS LAB
    ├── Modelo e backtesting
    ├── Fontes
    ├── Incerteza
    ├── Data Quality
    ├── Metodologia
    └── Snapshots
```

```mermaid
flowchart TB
    H[Dudes Fantasy] --> W[Semana]
    H --> T[Meu time]
    H --> M[Mercado]
    H --> L[Liga]
    H -. acesso auxiliar .-> A[Analytics Lab]
    W --> W1[Meu confronto]
    W --> W2[Todos os jogos]
    W --> W3[Destaques]
    T --> T1[Escalação]
    T --> T2[Elenco]
    T --> T3[Planejamento]
    M --> M1[Oportunidades]
    M --> M2[Player Explorer]
    M --> M3[Simulador]
    L --> L1[Competição]
    L --> L2[Competitividade]
    L --> L3[Construção de elenco]
```

O Player Explorer, o comparador, as fichas de jogador/time e o simulador são capacidades transversais, mesmo que tenham um destino de referência no Mercado.

## 4.2. Shell global e disposição dos painéis

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ DUDES FANTASY                             [ Buscar jogador ] [ Lab ] [ ... ]│
├──────────────────────────────────────────────────────────────────────────────┤
│   SEMANA           MEU TIME           MERCADO           LIGA                │
├──────────────────────────────────────────────────────────────────────────────┤
│ Temporada [ ▾ ]   Semana [ ▾ ]   Meu time [ ▾ ]   Captura [ ▾ ]  Dados: ... │
├──────────────────────────────────────────────────────────────────────────────┤
│ TÍTULO DA ÁREA                                      Ações contextuais       │
│ [ Perspectiva 1 ] [ Perspectiva 2 ] [ Perspectiva 3 ]                         │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│ Conteúdo principal da área                                                   │
│                                                                              │
│ Detalhamento progressivo / drawers / comparações / simulações               │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Princípios de layout

- Quatro destinos de primeiro nível, persistentes e facilmente acessíveis.
- Analytics Lab como destino auxiliar, sem competir visualmente com as tarefas principais.
- Contexto global de temporada, semana, time gerenciado e snapshot/captura.
- Busca de jogador acessível sem navegar até uma tabela específica.
- Identificação da atualização dos dados no shell, com link para aprofundamento no Lab.
- Perspectivas de segundo nível organizadas por tabs, segmented controls ou mecanismo equivalente.
- Ações secundárias e detalhes profundos acessíveis por drawer, expansão ou navegação contextual.
- Manter a identidade visual existente como ponto de partida; esta proposta não especifica uma nova marca.

### Adaptação responsiva (diretriz de implementação)

```text
DESKTOP                                  MOBILE
┌──────────────────────────────────┐    ┌──────────────────────┐
│ Marca · Busca · Lab              │    │ Marca · Busca · Lab  │
│ Semana | Meu time | Mercado | Liga│   │ Contexto compacto ▾ │
│ Contexto global                  │    │ Título / perspectivas│
├──────────────────────────────────┤    ├──────────────────────┤
│ Painel principal                 │    │ Painel principal     │
├──────────────────┬───────────────┤    │ Ações prioritárias   │
│ Conteúdo primário│ Contextual    │    │ Conteúdo secundário  │
│                  │ / detalhes    │    │ Detalhes expansíveis │
└──────────────────┴───────────────┘    ├──────────────────────┤
                                        │ Semana Time Mercado Liga│
                                        └──────────────────────┘
```

A disposição mobile é conceitual: usar a solução que melhor se integre ao shell Quarto atual, preservando acesso às ações principais, legibilidade e navegação por teclado. Evitar simplesmente comprimir tabelas desktop.

---

# 5. Experiência e wireframes por área

> Todos os valores dos wireframes são exemplos fictícios para demonstrar a hierarquia de informação. A implementação deve consumir os dados reais, tratando ausência de métricas e disponibilidade temporal.

## 5.1. Semana — Command Center

### Propósito

Permitir que o usuário entenda a situação competitiva e identifique rapidamente se há algo a fazer.

A página inicial não deve mostrar tudo; deve apresentar o essencial e recomendar os próximos movimentos.

### Perspectivas

- Meu confronto (default para o time gerenciado).
- Todos os jogos (placar completo e detalhes de qualquer confronto).
- Resumo e destaques (principalmente após o encerramento).

### Wireframe principal — meu confronto / pré-jogo

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ SEMANA 14                                       Captura há 2h  ·  Pré-jogo  │
│ [ Meu confronto ]       [ Todos os jogos ]       [ Destaques ]               │
├──────────────────────────────────────────────────────────────────────────────┤
│                        SITUAÇÃO DO CONFRONTO                                │
│                                                                              │
│     MEU TIME               CHANCE DE VITÓRIA              ADVERSÁRIO         │
│       124,8                       63%                        112,3           │
│   Pontos esperados                                     Pontos esperados     │
│                                                                              │
│   [██████████████████████████████████░░░░░░░░░░░░░░░░░░░░]                  │
│                  Vantagem esperada de 12,5 pontos                           │
│                                                [ Detalhar confronto → ]     │
├─────────────────────────────────────────────────┬────────────────────────────┤
│ O QUE FAZER AGORA                 3 oportunidades│ SITUAÇÃO DA ESCALAÇÃO      │
│                                                 │                            │
│ ! Verificar titular questionável                │ QB   OK   RB1  OK          │
│   RB2 · joga no domingo às 15h                   │ RB2  !    WR1  OK          │
│   Risco de ficar com slot sem pontuar.          │ WR2  OK   TE   OK          │
│   [ Avaliar alternativas → ]                   │ FLEX ↑    K    OK          │
│ ─────────────────────────────────────────────── │ DST  OK                    │
│ ↑ Alterar titular do FLEX                      │                            │
│   Escalar jogador B no lugar de A               │ OK = sem ação prioritária  │
│   +4,2 pts · +6 p.p. de vitória                 │ !  = atenção               │
│   [ Validar movimento → ]                      │ ↑  = melhoria possível     │
│ ─────────────────────────────────────────────── │                            │
│ + Avaliar oportunidade de waiver               │ [ Abrir meu time → ]       │
│   Melhoria do elenco nas próximas semanas       │                            │
│   +11,8 pts no horizonte de 4 semanas           │                            │
│   [ Simular aquisição → ]                      │                            │
├─────────────────────────────────────────────────┴────────────────────────────┤
│ Outros confrontos / destaques relevantes    [ Ver todos os jogos → ]         │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Prioridade visual e funcional

1. Contexto e estado da rodada.
2. Situação do confronto.
3. Fila de decisões prioritárias.
4. Saúde e oportunidade de melhoria da escalação.
5. Acesso secundário a detalhes e demais confrontos.

No mobile, os blocos devem aparecer nesta ordem. A fila de ações deve ser acessível sem atravessar longas listas ou tabelas.

### Evolução da fila de decisões

O Painel atual já seleciona a primeira recomendação de escalação, melhor waiver e melhor troca da semana. A proposta substitui essa seleção fixa por uma fila priorizada que considere:

| Fator | Papel na priorização |
|---|---|
| Risco | Situações que podem comprometer a escalação ou pontuação. |
| Urgência e prazo | Waiver iminente, jogo prestes a começar, bloqueio de slot. |
| Impacto | Ganho em pontos, chance de vitória ou força futura, quando disponível. |
| Elegibilidade | Jogadores e slots efetivamente disponíveis e movimentos permitidos. |
| Horizonte | Objetivo da semana, próximas semanas ou restante da temporada. |
| Viabilidade | Execução direta, waiver condicionado ou troca dependente de parceiro. |

A implementação inicial pode usar regras explícitas e explicáveis, evitando uma fórmula opaca de ranking que misture unidades incompatíveis. Não atribuir probabilidade de execução a waiver ou troca sem modelo específico.

Cada recomendação deve apresentar o motivo, a consequência estimada, a ação contextual e, quando conhecido, o prazo. Recomendações duplicadas ou mutuamente excludentes devem ser agrupadas ou sinalizadas.

Se não houver ação relevante, mostrar um estado claro, por exemplo: "Nenhuma ação prioritária identificada nesta captura", sem confundir falta de dados com ausência de oportunidades.

### Detalhe do confronto e outras perspectivas

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ SEMANA 14 / DETALHE DO CONFRONTO                   [ Voltar à Semana ]       │
├──────────────────────────────────────────────────────────────────────────────┤
│ Placar / projeção / chance de vitória                                          │
├──────────────────────────────────────┬───────────────────────────────────────┤
│ Comparação posição a posição         │ Evolução da chance de vitória         │
│                                      │                                       │
│ Slot | Meu time | Adversário | Delta │ Gráfico por snapshot                  │
│ QB   | ...      | ...        | ...   │ Marcadores de eventos, se disponíveis│
│ RB1  | ...      | ...        | ...   │                                       │
│ ...                                  │ Cenários / pontos necessários         │
├──────────────────────────────────────┴───────────────────────────────────────┤
│ Jogadores ainda em disputa / ações possíveis / análise após encerramento     │
└──────────────────────────────────────────────────────────────────────────────┘
```

```text
TODOS OS JOGOS                         DESTAQUES / RESUMO
┌──────────────────────────────────┐   ┌───────────────────────────────────┐
│ Todos os confrontos da rodada    │   │ Resultado e destaques da rodada   │
│ Time A  ...  x  ...  Time B      │   │ Eficiência de escalação          │
│ Time C  ...  x  ...  Time D      │   │ Desempenho vs. projeção           │
│ ...                              │   │ Troféus / destaques existentes    │
│ Clique para detalhar confronto   │   │ Ações e aprendizados pós-rodada   │
└──────────────────────────────────┘   └───────────────────────────────────┘
```

Manter a capacidade analítica existente de Confronto, Placar e Resumo. O placar canônico deve ser reutilizado nas três perspectivas. Diferenciar valores realizados, projetados e finais.

### Objetivo de usabilidade

O usuário deve conseguir identificar em até 30 segundos se há algo relevante a fazer, sem precisar visitar todas as áreas.

---

## 5.2. Meu time — Team Management

### Propósito

Ser a visão canônica do próprio elenco, permitindo entender a situação atual, otimizar a escalação e antecipar necessidades.

### Perspectivas

- Escalação.
- Elenco.
- Planejamento.

### Wireframe — Escalação

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ MEU TIME                                                                      │
│ [ Escalação ]              [ Elenco ]                [ Planejamento ]        │
├──────────────────────────────────────────────────────────────────────────────┤
│ ESCALAÇÃO ATUAL           ESCALAÇÃO ÓTIMA           GANHO POTENCIAL          │
│      124,8                     131,2                     +6,4                │
├──────────────────────────────────────────────────────────────────────────────┤
│ Slot       Atual                  Recomendado              Ganho    Ação    │
│ QB         Jogador A              Manter                     —      [ ... ] │
│ RB1        Jogador B              Manter                     —      [ ... ] │
│ RB2        Jogador C              Jogador D                +2,2     [ → ]   │
│ WR1        Jogador E              Manter                     —      [ ... ] │
│ WR2        Jogador F              Manter                     —      [ ... ] │
│ TE         ...                    ...                        ...    [ ... ] │
│ FLEX       Jogador G              Jogador H                +4,2     [ → ]   │
│ K          ...                    ...                        ...    [ ... ] │
│ DST        ...                    ...                        ...    [ ... ] │
├──────────────────────────────────────────────────────────────────────────────┤
│ [ Ver banco e alternativas ]        [ Comparar ]       [ Simular mudanças ] │
└──────────────────────────────────────────────────────────────────────────────┘
```

Em vez de repetir titulares, mudanças recomendadas, escalação ótima e banco em blocos sucessivos, mostrar uma única escalação comparativa por slot. Os detalhes das alternativas permanecem acessíveis de forma contextual.

A comparação precisa preservar a lógica de otimização global da escalação, sobretudo em FLEX e posições com múltiplos slots. Não tratar ganhos isolados por slot como aditivos se houver dependências.

O esquema acima demonstra os slots usuais; a implementação deve derivar a estrutura efetiva das regras da liga, não fixá-la em HTML.

### Wireframe — Elenco

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ MEU TIME / ELENCO                                                            │
├──────────────────────────────────────────────────────────────────────────────┤
│ Força por posição · disponibilidade · composição                              │
│ Posição [Todas ▾]   Status [Todos ▾]   Perspectiva [Esta semana ▾]           │
├──────────────────────────────────────────────────────────────────────────────┤
│ Player Explorer (pré-filtrado para o time gerenciado)                        │
│ Jogador | Posição | Slot | Status | Projeção | Risco | Ações                 │
│ ...                                                                          │
├──────────────────────────────────────────────────────────────────────────────┤
│ [ Comparar selecionados ]     [ Encontrar substitutos ]     [ Simular ]       │
└──────────────────────────────────────────────────────────────────────────────┘
```

Não implementar uma terceira tabela independente. O elenco é uma visão contextual do catálogo canônico de jogadores.

### Wireframe — Planejamento

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ MEU TIME / PLANEJAMENTO                                                       │
│ Horizonte: próximas quatro semanas                                           │
├──────────────────────────────────────────────────────────────────────────────┤
│ FORÇA PROJETADA POR POSIÇÃO — diferença em relação à média da liga           │
│                                                                              │
│ Posição          S14             S15             S16             S17        │
│ QB               +3,0            +4,0            +1,0            +2,0       │
│ RB               -3,0            -5,0            +2,0            +3,0       │
│ WR               +5,0            +6,0            +4,0            +6,0       │
│ TE               -2,0            -1,0            -3,0            -1,0       │
│ K                +1,0             0,0            +1,0            +2,0       │
│ DST              +2,0            -4,0            -2,0            +3,0       │
│                                                                              │
│ Legenda: negativo = abaixo da média · positivo = acima da média              │
├──────────────────────────────────────────────────────────────────────────────┤
│ NECESSIDADES IDENTIFICADAS                                                   │
│ RB na S15: déficit projetado de 5,0 pts             [ Buscar soluções → ]    │
│ TE na S16: déficit projetado de 3,0 pts             [ Buscar soluções → ]    │
│ DST na S15/S16: avaliar streaming                  [ Explorar mercado → ]   │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Pivot funcional:** clicar numa fraqueza do heatmap deve abrir o Mercado ou o Player Explorer com posição, horizonte, objetivo e time já preenchidos.

A visão de planejamento é uma evolução proposta; confirmar no motor e nos marts de dados se existe granularidade suficiente para cada posição e semana. Se não houver, implementar de modo incremental e sinalizar a cobertura real.

---

## 5.3. Mercado — principal pivot funcional

### Propósito

Ajudar o gestor a resolver fraquezas competitivas ou melhorar a composição do elenco, independentemente do mecanismo de aquisição.

**Waiver e troca são mecanismos de resolução, não necessariamente pontos de partida da jornada.**

### Perspectivas

| Perspectiva | Finalidade |
|---|---|
| Oportunidades | Descobrir os melhores movimentos para o objetivo atual. |
| Jogadores | Explorar o catálogo único e realizar buscas livres. |
| Simulador | Avaliar movimentos recomendados ou criados manualmente. |

### Wireframe — Oportunidades

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ MERCADO                                                                      │
│ [ Oportunidades ]            [ Jogadores ]              [ Simulador ]        │
├──────────────────────────────────────────────────────────────────────────────┤
│ QUAL É SEU OBJETIVO?                                                         │
│ ┌─────────────────────────────────┐ ┌──────────────────────────────────────┐ │
│ │ > Vencer esta semana            │ │   Melhorar meu elenco               │ │
│ └─────────────────────────────────┘ └──────────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ ┌──────────────────────────────────────┐ │
│ │   Cobrir lesão ou bye            │ │   Preparar playoffs                 │ │
│ └─────────────────────────────────┘ └──────────────────────────────────────┘ │
│ Tipo [Todos ▾] Posição [Todas ▾] Horizonte [W0 ▾] Ordem [Impacto ▾]          │
├──────────────────────────────────────────────────────────────────────────────┤
│ MELHORES OPORTUNIDADES PARA MEU TIME                                         │
│                                                                              │
│ Tipo      Movimento                           Δ Semana   Δ 4 sem.   Ação    │
│ Waiver    Adicionar A / Dispensar B              +5,2       +16,8    [ → ]   │
│ Troca     Receber C / Ceder D                    +4,5       +22,1    [ → ]   │
│ Waiver    Adicionar E / Dispensar B              +3,8       +11,6    [ → ]   │
│ Troca     Receber F / Ceder G                    -1,2       +28,4    [ → ]   │
│                                                                              │
│ Ações: abrir detalhes · ver alternativas · simular · comparar                │
├──────────────────────────────────────────────────────────────────────────────┤
│ Restrições e dependências: prazo, disponibilidade, aprovação, conflitos      │
└──────────────────────────────────────────────────────────────────────────────┘
```

Os objetivos da interface são presets de investigação. Eles devem traduzir filtros, horizontes e critérios suportados por dados reais; não significam que exista previamente um modelo específico para cada objetivo.

### Regras para oportunidades unificadas

O motor já avalia movimentos pelo impacto na escalação ótima e utiliza múltiplos escopos temporais para waivers e trocas. Aproveitar essa convergência, mas não misturar rankings que utilizem baselines ou critérios incompatíveis.

| Mecanismo | Particularidades a manter visíveis |
|---|---|
| Mudança de escalação | Depende de elegibilidade do slot e bloqueio de jogo. |
| Waiver / add-drop | Pode depender de disponibilidade, prioridade ou FAAB conforme a liga. |
| Troca | Depende da aceitação do parceiro, regras, prazo e avaliação bilateral. |

- Ordenar por uma métrica com unidade e baseline comparáveis.
- Não apresentar probabilidades de sucesso da execução sem modelo validado.
- Mostrar separadamente benefício da semana, benefício futuro e restrições.
- Disponibilizar apenas tipos de movimento permitidos no contexto atual; snapshots históricos são analíticos.

### Deduplicação de oportunidades equivalentes

Quando o motor recomenda adquirir o mesmo atleta dispensando diferentes jogadores, agrupar as variantes em uma oportunidade primária.

```text
┌─────────────────────────────────────────────────────────────────┐
│ + ADQUIRIR JOGADOR A                           Melhor: +5,2 pts │
│ RB · Free agent                                                 │
│ Objetivo: melhorar RB2 nesta semana                              │
├─────────────────────────────────────────────────────────────────┤
│ ALTERNATIVAS DE DISPENSA                                         │
│                                                                 │
│ (•) Jogador B      Melhor alternativa                     +5,2 │
│ ( ) Jogador C                                             +4,8 │
│ ( ) Jogador D                                             +4,3 │
│                                                                 │
│ [ Comparar variantes ]                   [ Simular movimento ] │
└─────────────────────────────────────────────────────────────────┘
```

A unidade de apresentação é o objetivo do movimento, e não cada combinação gerada pelo algoritmo. Preservar todas as variantes relevantes e permitir que o usuário escolha uma delas.

A deduplicação visual não deve excluir registros do motor nem colapsar alternativas com impactos ou restrições significativamente diferentes sem permitir recuperá-las.

### Movimentos conflitantes

- Duas aquisições que dependem da dispensa do mesmo atleta não são necessariamente executáveis em conjunto.
- Duas mudanças que disputam o mesmo slot precisam ser avaliadas considerando a escalação completa.
- Trocas e aquisições podem alterar a disponibilidade ou a viabilidade de outros movimentos.
- Uma nova captura ou cenário deve recalcular o benefício marginal com o estado atualizado, se suportado.
- Nunca somar automaticamente benefícios isolados como se fossem independentes.

### Wireframe — Player Explorer

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ MERCADO / JOGADORES                                      Buscar [________]  │
├──────────────────────────────────────────────────────────────────────────────┤
│ [ Todos ]  [ Meu elenco ]  [ Free agents ]  [ Outros times ]                 │
│ Posição [ ▾ ]  Time [ ▾ ]  Disponibilidade [ ▾ ]  Perspectiva [ ▾ ]          │
├──────────────────────────────────────────────────────────────────────────────┤
│ Sel  Jogador   Pos  Proprietário  Média  P10  P90  Status   Ação contextual │
│ [ ]  A         RB   Meu time        ...  ...  ...  ...      [ Escalar ]      │
│ [ ]  B         RB   Free agent      ...  ...  ...  ...      [ Adquirir ]     │
│ [ ]  C         RB   Outro time      ...  ...  ...  ...      [ Troca ]        │
│ ...                                                                          │
├──────────────────────────────────────────────────────────────────────────────┤
│ Selecionados: ...                 [ Comparar ]            [ Simular ]       │
└──────────────────────────────────────────────────────────────────────────────┘
```

O clique na linha ou nome do jogador abre a ficha canônica. Os filtros e a tabela devem ser reutilizáveis em Meu time, Mercado e pivots contextuais.

---

## 5.4. Simulador universal de movimentos — What-if Analysis

### Propósito

Generalizar a arquitetura do simulador de trocas existente, que possui diferentes perspectivas, pesos ajustáveis, avaliação bilateral e valor marginal.

Uma recomendação passa a ser um **cenário de simulação pré-configurado**. O mesmo simulador recebe movimentos iniciados manualmente.

### Tipos de movimento

| Tipo | Entrada | Saída |
|---|---|---|
| START_SIT | Jogador escalado | Jogador movido para banco, quando aplicável. |
| ADD_DROP | Jogador adquirido | Jogador dispensado, quando necessário. |
| TRADE | Jogadores recebidos | Jogadores cedidos; considerar o parceiro. |

### Wireframe — simulador

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ SIMULADOR DE MOVIMENTOS                                          [ Fechar ]  │
│ [ Escalação ]              [ Waiver ]                [ Troca ]              │
├──────────────────────────────────────┬───────────────────────────────────────┤
│ DISPENSAR / CEDER / BANCO           │ ADICIONAR / RECEBER / ESCALAR         │
│                                      │                                       │
│ Jogador A                            │ Jogador B                             │
│ [ Alterar seleção ▾ ]                │ [ Alterar seleção ▾ ]                 │
├──────────────────────────────────────┴───────────────────────────────────────┤
│ Perspectiva: [ Esta semana ] [ Próximas semanas ] [ Horizonte ] [ ROS ]      │
├──────────────────────────────────────────────────────────────────────────────┤
│ ANTES                      DEPOIS                       GANHO                │
│ 124,8                      130,0                        +5,2 pts             │
├──────────────────────────────────────────────────────────────────────────────┤
│ IMPACTO NA CHANCE DE VITÓRIA                                                  │
│ Antes    [███████████████████████████████░░░░░░░░░░░░░░░░░░]    63%           │
│ Depois   [███████████████████████████████████░░░░░░░░░░░░░░]    70%           │
│ Variação: +7 pontos percentuais                                              │
├──────────────────────────────────────────────────────────────────────────────┤
│ Efeito na escalação / elenco · restrições · explicação do cálculo             │
│ Se troca: benefício do parceiro e detalhes bilaterais                        │
│ Se horizonte futuro: ganho acumulado, quando suportado                       │
├──────────────────────────────────────────────────────────────────────────────┤
│ [ Comparar alternativas ]              [ Revisar movimento na ESPN ]        │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Estados ilustrativos para os tipos de movimento

| Tipo | Antes (W0) | Depois (W0) | Δ W0 | P vitória depois | Δ 4 semanas |
|---|---:|---:|---:|---:|---:|
| Escalação | 124,8 | 129,0 | +4,2 | 69% | Não aplicável ao elenco futuro |
| Waiver | 124,8 | 130,0 | +5,2 | 70% | +16,8 |
| Troca | 124,8 | 129,3 | +4,5 | 68% | +22,1 |

Probabilidade antes: 63%. Exemplo de benefício esperado do parceiro de troca: +2,1 pts na semana. Estes números apenas reproduzem a lógica do wireframe, não constituem um cenário real da liga.

### Comportamento

- Alterar o tipo de movimento muda campos de entrada, elegibilidade e painel de restrições, mantendo a estrutura comum.
- Trocas preservam avaliação das duas partes e controles analíticos específicos que já existem.
- Alterar a perspectiva muda os indicadores disponíveis e sua unidade, sem mascarar valores ausentes.
- Uma alteração de titulares nesta rodada não modifica permanentemente o elenco futuro; não inventar ganho acumulado para esse tipo de movimento.
- Se não houver cálculo de chance de vitória para um cenário, informar a indisponibilidade; não inferir a partir de Δ pontos.
- A recomendação abre o simulador com jogadores, tipo, horizonte, snapshot e time já preenchidos.
- O usuário pode alterar a variante, sem necessidade de reconstruir o cenário.
- Execução oficial permanece na ESPN. Não adicionar automação de alteração de escalação, waiver ou troca como parte deste redesign.

### Evolução futura — cenários combinados

```mermaid
flowchart LR
    B[Elenco baseline] --> M1[Movimento 1]
    M1 --> O1[Reotimizar e avaliar]
    O1 --> M2[Movimento 2]
    M2 --> O2[Reotimizar e avaliar]
    O2 --> R[Cenário final]
```

O simulador pode evoluir para múltiplos movimentos em sequência. Reavaliar restrições e recalcular impacto marginal em cada etapa. A capacidade depende dos dados e da implementação do motor; não é um pré-requisito da primeira consolidação de UX.

---

## 5.5. Liga — inteligência competitiva e entretenimento

### Propósito

Acompanhar a competição, comparar participantes, analisar a construção dos elencos e manter o caráter social da liga.

### Organização em três perspectivas

| Perspectiva | Conteúdo |
|---|---|
| Competição | Classificação, pontos marcados, evolução, Survival. |
| Competitividade | Power Ranking, força por posição, campanha versus potencial. |
| Construção do elenco | Draft, steals, busts, VOR, decisão versus sorte e achados do waiver. |

A funcionalidade Draft atual é retrospectiva, não necessariamente uma ferramenta de preparação para um draft futuro. Durante a temporada, faz sentido agrupá-la na análise da construção de elenco.

### Wireframe — Liga

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ LIGA                                                                         │
│ [ Competição ]            [ Competitividade ]       [ Construção do elenco ] │
├──────────────────────────────────────────────────────────────────────────────┤
│ Perspectivas da temporada               Temporada [ ▾ ]  Semana [ ▾ ]        │
├───────────────────────────────────────────┬──────────────────────────────────┤
│ CLASSIFICAÇÃO / RANKING                    │ EVOLUÇÃO / ANÁLISE               │
│ #  Time   Campanha   PF  Power Rank        │ Gráfico, heatmap ou análise      │
│ 1  ...    ...        ... ...               │ contextual da perspectiva atual  │
│ 2  ...    ...        ... ...               │                                  │
│ 3  ...    ...        ... ...               │                                  │
│ Clique em um time para abrir detalhes      │                                  │
├───────────────────────────────────────────┴──────────────────────────────────┤
│ Relatórios e detalhamentos específicos (Survival, Draft, VOR, etc.)           │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Ficha canônica de time

Qualquer nome de time relevante pode abrir um drawer ou detalhe contextual. A consulta de outro elenco não deve alterar o time gerenciado.

```text
┌───────────────────────────────────────────────────────────┐
│ TIME ADVERSÁRIO                                [ Fechar ]│
│ 3º colocado · 8V–5D                                      │
├───────────────────────────────────────────────────────────┤
│ CLASSIFICAÇÃO          POWER RANK          FORÇA          │
│       3º                   6º              118,5          │
├───────────────────────────────────────────────────────────┤
│ PERFIL POR POSIÇÃO                                        │
│ QB   [████████████████████░░░░░]                  +4,2    │
│ RB   [████████░░░░░░░░░░░░░░░░░]                  -3,8    │
│ WR   [██████████████████████░░░]                  +6,1    │
│ TE   [██████████░░░░░░░░░░░░░░░]                  -2,1    │
├───────────────────────────────────────────────────────────┤
│ [ Explorar elenco ]    [ Avaliar complementaridades ]    │
│ [ Encontrar oportunidades de troca ]                     │
└───────────────────────────────────────────────────────────┘
```

### Pivot Liga → Mercado

Ao investigar um time, o usuário pode identificar complementaridade entre posições, explorar o elenco adversário e encontrar potenciais trocas. A página da Liga alimenta decisões de Mercado sem duplicar as ferramentas de comparação e simulação.

---

## 5.6. Analytics Lab

### Propósito

Preservar a profundidade analítica e possibilitar investigação da confiabilidade do sistema, sem sobrecarregar a navegação primária.

Consolidar Projeções e fontes, Acerto do modelo e Saúde dos dados.

| Seção | Conteúdo |
|---|---|
| Modelo | Acurácia, backtest, calibração e evolução dos erros. |
| Fontes | MAE, RMSE, viés e precisão por posição. |
| Incerteza | Distribuições, quantis, cobertura e dispersão. |
| Data Quality | Atualização, mapeamento de jogadores e completude. |
| Metodologia | Explicação dos modelos, métricas e limitações. |
| Snapshots | Histórico de capturas e versões do modelo. |

Preservar as análises que existam; itens como calibração ou versionamento só devem aparecer como dados calculados se forem efetivamente suportados.

### Wireframe

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ ANALYTICS LAB                                                               │
│ Dados / qualidade / metodologia                                             │
├──────────────────────────────────────────────────────────────────────────────┤
│ [ Modelo ] [ Fontes ] [ Incerteza ] [ Data Quality ] [ Metodologia ] [ Hist.]│
├──────────────────────────────────────────────────────────────────────────────┤
│ Contexto: temporada · semana · captura · versão (quando disponível)          │
├──────────────────────────────────────┬───────────────────────────────────────┤
│ Indicadores principais               │ Visualização analítica                │
│ da perspectiva atual                 │ da perspectiva atual                  │
├──────────────────────────────────────┴───────────────────────────────────────┤
│ Tabelas de detalhes, fontes, cobertura e explicação metodológica             │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Status transversal de dados

O shell de todas as páginas deve sinalizar a data/hora da captura e a condição de atualização/cobertura, quando conhecida. O clique abre o diagnóstico detalhado no Lab.

Não exibir "dados saudáveis" quando não houver informação suficiente para aferir saúde. Em snapshots históricos, não confundir uma captura antiga intencional com dados correntes desatualizados.

---
# 6. Experiência orientada ao ciclo semanal

O aplicativo possui capturas realizadas em diferentes momentos da rodada, como antes/depois dos waivers, antes/depois do Thursday Night Football e após o encerramento. A interface pode aproveitar esses estados para dar prioridade ao conteúdo mais relevante no momento.

A organização abaixo descreve um ciclo representativo, não uma agenda fixa. A fase deve ser determinada pelas regras reais da liga, situação dos jogos, calendário NFL, prazos de waiver e contexto da captura.

| Fase representativa | Objetivo dominante | Conteúdo e ação em destaque |
|---|---|---|
| Segunda — pós-rodada | Aprender com o resultado da rodada concluída. | Resumo, eficiência da escalação, pontos no banco, realizado × projetado e destaques. |
| Terça — preparação | Melhorar o elenco. | Waivers, aquisições, dispensas, necessidades futuras e trocas. |
| Quarta — pós-waiver | Reavaliar após os movimentos. | Mudanças realizadas, novas disponibilidades e recomendações atualizadas. |
| Quinta a sábado — pré-jogos | Preparar a escalação. | Start/sit, lesões, slots vazios, FLEX, jogos e bloqueios iminentes. |
| Domingo — game day | Acompanhar a disputa. | Placar, realizado × previsto, probabilidade de vitória e ações ainda elegíveis. |
| Segunda — MNF | Entender o que falta para o desfecho. | Pontos necessários, cenários de vitória e jogadores ainda ativos. |

A fase pós-rodada da segunda-feira só se aplica à rodada que de fato terminou; o Monday Night Football pode ocorrer antes do encerramento da rodada corrente.

```mermaid
flowchart LR
    A[Rodada encerrada] --> B[Preparar elenco]
    B --> C[Waivers processados]
    C --> D[Preparar escalação]
    D --> E[Jogos em andamento]
    E --> F[Últimos confrontos]
    F --> A
```

## 6.1. Comportamento adaptativo da Home

```text
┌────────────────────────┬───────────────────────┬────────────────────────┐
│ ANTES DOS JOGOS        │ DURANTE OS JOGOS     │ DEPOIS DOS JOGOS        │
├────────────────────────┼───────────────────────┼────────────────────────┤
│ Pontos projetados      │ Realizado + restante │ Pontos finais           │
│ Chance de vitória      │ Chance atualizada    │ Resultado da rodada     │
│ Ações prioritárias     │ Ações ainda elegíveis│ Retrospectiva           │
│ Escalação / mercado    │ Jogadores não travados│ Eficiência / aprendizado│
│ Necessidades futuras   │ Cenários de desfecho │ Preparar próxima semana │
└────────────────────────┴───────────────────────┴────────────────────────┘
```

O estado da interface deve respeitar a captura selecionada. Não apresentar ações históricas como oportunidades atuais. Distinguir uma atualização baseada no último snapshot de um acompanhamento ao vivo: se o site não dispõe de dados em tempo real, não usar a expressão "ao vivo".

---

# 7. Padronização das perspectivas analíticas

Atualmente, diferentes funcionalidades utilizam escopos temporais e analíticos distintos. O simulador de trocas possui perspectivas de semana, horizonte, temporada e desempenho; outros componentes trabalham com semana atual, futuro ou ambos.

Criar uma linguagem comum para o produto.

## 7.1. Seletor canônico de perspectiva

```text
┌───────────────────────────────────────────────────────────────┐
│ PERSPECTIVA DE ANÁLISE                                        │
├───────────────────────────────────────────────────────────────┤
│ (•) Esta semana                     W0                       │
│ ( ) Próximas 3 semanas              W1–W3                    │
│ ( ) Horizonte de 4 semanas          W0–W3                    │
│ ( ) Restante da temporada           ROS                      │
│ ( ) Desempenho realizado                                      │
├───────────────────────────────────────────────────────────────┤
│ Esta semana: ganhar o próximo confronto.                     │
│ Projeção por consenso e distribuição Monte Carlo, se disponível│
└───────────────────────────────────────────────────────────────┘
```

| Identificador conceitual | Rótulo | Pergunta de negócio | Informação esperada |
|---|---|---|---|
| `W0` | Esta semana | Como ganhar o próximo confronto? | Consenso da semana e distribuição Monte Carlo, quando disponível. |
| `W1_W3` | Próximas 3 semanas | Como preparar as rodadas seguintes? | Projeções futuras, considerando disponibilidade. |
| `W0_W3` | Horizonte de 4 semanas | Como equilibrar curto e médio prazo? | Projeção de W0 combinada com semanas futuras, segundo metodologia existente. |
| `ROS` | Restante da temporada | Como maximizar valor até o fim da temporada? | Projeções ROS, quando disponíveis. |
| `ACTUAL` | Desempenho realizado | O que aconteceu de fato? | Histórico de pontuação e desempenho observado. |

Na análise original, as projeções de semanas futuras foram associadas às projeções ESPN. O Claude Code deve confirmar os contratos e a fonte exata para cada horizonte antes de implementar os rótulos.

Nem toda perspectiva precisa existir em todo componente. O nome, significado e unidade de uma perspectiva devem ser consistentes onde ela estiver disponível. Ao final da temporada, explicitar semanas cobertas em vez de fingir que sempre existem quatro semanas restantes.

## 7.2. Hierarquia de indicadores

| Nível | Indicadores | Onde aparecem |
|---|---|---|
| 1 — Decisão | Δ pontos, Δ chance de vitória, risco e disponibilidade. | Cards, fila de decisões e tabela de oportunidades. |
| 2 — Investigação | Média, piso P10, mediana P50, teto P90, desempenho recente. | Comparador, ficha, simulador e tabelas. |
| 3 — Explicação | Desvio, outros quantis, cobertura, fontes, erro histórico e metodologia. | Detalhes expansíveis e Analytics Lab. |

### Cuidados metodológicos obrigatórios

1. Pontuação acumulada de quatro semanas não é média semanal. Informar unidade e semanas abrangidas.
2. Maximizar pontos esperados não significa necessariamente maximizar probabilidade de vitória.
3. Desempenho passado é evidência observada, não projeção.
4. Número de fontes mede cobertura, não confiança estatística calibrada.
5. Benefício para o parceiro de troca não é probabilidade de aceitação.
6. Variação de probabilidade deve ser exibida em pontos percentuais (p.p.), não como variação relativa em porcentagem.
7. Não comparar métricas de baselines, snapshots ou métodos distintos sem identificar a diferença.
8. Ausência de dados deve ser exibida como indisponível ou não aplicável, nunca substituída silenciosamente por zero.

---

# 8. Entidades e pivots contextuais

## 8.1. Arquitetura orientada a entidades

Deixar de pensar exclusivamente em páginas e passar a pensar nas entidades de negócio que atravessam o produto.

```mermaid
flowchart TB
    C["Contexto compartilhado<br/>Time · Semana · Snapshot"]
    R[Rodada / confrontos]
    T[Time / elenco e força]
    P[Jogador / perfil e valor]
    M[Movimento / antes e depois]
    D[Projeção / risco e resultado]
    C --- R
    C --- T
    C --- P
    C --- M
    C --- D
    R --- T
    T --- P
    P --- M
    M --- D
    D --- R
```

| Entidade | Representação canônica | Pivots principais |
|---|---|---|
| Rodada | Placar, confronto e estado temporal. | Time, jogador, cenário, retrospectiva. |
| Time | Ficha de time, elenco e perfil de força. | Jogadores, confronto, oportunidades de troca. |
| Jogador | Player Explorer e ficha individual. | Comparador, encontrar substitutos, simulador. |
| Movimento | Oportunidade, variantes e cenário. | Jogadores envolvidos, restrições, impacto. |
| Projeção | Indicadores, distribuição, horizonte e fonte. | Jogador, modelo, confronto, Lab. |

Uma entidade deve ter uma representação comum, com níveis de detalhamento conforme o contexto, e não uma implementação independente para cada página.

## 8.2. Jornada integrada de substituição de jogador

```mermaid
flowchart TD
    A[Semana: identificar RB titular questionável] --> B[Ficha do RB: risco, projeção e alternativas]
    B --> C[Encontrar substitutos]
    C --> D[Player Explorer pré-filtrado por elegibilidade]
    D --> E[Comparar reservas, free agents e outros times]
    E --> F[Selecionar oportunidade]
    F --> G[Simulador pré-configurado]
    G --> H[Avaliar semana, futuro, restrições e elenco]
    H --> I[Decidir e executar na ESPN]
    I --> J[Próxima captura: reconhecer mudança e atualizar ações]
```

A identificação de movimento realizado na próxima captura depende da disponibilidade dos dados necessários. Inicialmente, reavaliar a recomendação à luz do novo estado do elenco; não exigir rastreamento transacional inexistente.

### Fluxo de uso em detalhe

| Passo | Interface | Contexto transferido |
|---|---|---|
| 1 | Semana / fila de ações | Time gerenciado, semana, snapshot e oportunidade. |
| 2 | Ficha do jogador | Player ID, posição, status, risco. |
| 3 | Encontrar substitutos | Slot elegível, objetivo, horizonte e restrições. |
| 4 | Player Explorer | Filtros preenchidos, jogadores comparáveis. |
| 5 | Comparador | IDs selecionados, horizonte, método. |
| 6 | Simulador | Jogadores, tipo de movimento, baseline e variante. |
| 7 | ESPN | Revisão/execução manual pelo usuário. |
| 8 | Atualização dos dados | Novo estado real e recomendações reavaliadas. |

O usuário não deveria pesquisar novamente o mesmo nome de jogador, selecionar outra vez a semana ou reaplicar os filtros que fazem parte dessa jornada.

## 8.3. Mapa de pivots contextuais

| Origem | Ação | Destino pré-configurado |
|---|---|---|
| Semana: titular questionável | Avaliar alternativas | Ficha do jogador e Explorer de substitutos. |
| Semana: start/sit | Validar alteração | Simulador de escalação com recomendação. |
| Semana: waiver ou troca | Simular | Simulador com movimento e variante escolhidos. |
| Meu time: slot | Comparar opções | Comparador de jogadores elegíveis. |
| Meu time: déficit por posição | Buscar soluções | Mercado com posição e horizonte filtrados. |
| Player Explorer: free agent | Simular aquisição | Simulador add/drop. |
| Player Explorer: jogador adversário | Avaliar troca | Simulador trade com time parceiro identificado. |
| Liga: classificação ou força | Explorar time | Ficha contextual do time. |
| Ficha de time | Encontrar complementaridade | Mercado/Troca com parceiro selecionado. |
| Indicador de dados | Investigar qualidade | Analytics Lab na seção pertinente. |
| Ficha de jogador | Ver metodologia | Explicação da métrica ou fonte no Lab. |

## 8.4. Estado compartilhado e preservação de contexto

O código atual já possui mecanismo de estado compartilhado baseado em URL e `localStorage`, para temporada, semana, snapshot, time e posição.

Evoluir esse mecanismo em vez de reconstruí-lo sem necessidade. Separar explicitamente:

- **Time gerenciado:** define as recomendações pessoais, baseline e objetivos do usuário.
- **Time investigado:** define o elenco ou confronto que está sendo consultado, sem modificar o time gerenciado.
- **Contexto analítico:** temporada, rodada, snapshot, horizonte e perspectiva.
- **Contexto de tarefa:** posição/slot, objetivo, filtros, IDs de jogadores e movimento selecionado.

### Contrato conceitual de contexto (complemento de implementação)

```typescript
type AnalysisContext = {
  season: number;
  week: number;
  snapshotId: string | null;
  managedTeamId: string | null;
  inspectedTeamId?: string | null;
  horizon?: "W0" | "W1_W3" | "W0_W3" | "ROS" | "ACTUAL";
  position?: string | null;
  slotId?: string | null;
  objective?: string | null;
};
```

Os nomes acima são conceituais: adaptar ao contrato existente e aos identificadores reais do pipeline. Definir claramente a precedência entre URL, estado de sessão, preferências persistidas e defaults. A navegação de retorno e links compartilháveis devem preservar o contexto pertinente.

---

# 9. Mapa de migração funcional

## 9.1. Manter, fundir, transformar e eliminar

| Página/capacidade atual | Tratamento | Destino TO-BE |
|---|---|---|
| Painel | Evoluir | Semana / Command Center. |
| Confronto | Fundir | Semana / Detalhe do confronto. |
| Placar da rodada | Fundir | Semana / Todos os jogos. |
| Resumo da rodada | Fundir | Semana / Destaques e rodada encerrada. |
| Escalação | Evoluir | Meu time / Escalação. |
| Waivers | Fundir | Mercado / Oportunidades / tipo waiver. |
| Trocas | Fundir | Mercado / Oportunidades / tipo troca. |
| Simulador de trocas (capacidade interna) | Generalizar | Simulador universal / tipo troca. |
| Jogadores | Generalizar | Player Explorer. |
| Classificação e força | Fundir | Liga / Competição e Competitividade. |
| Rank | Fundir | Liga / Evolução, classificação e Survival. |
| Draft | Reposicionar | Liga / Construção do elenco. |
| Projeções e fontes | Fundir | Analytics Lab / Fontes e Incerteza. |
| Acerto do modelo | Fundir | Analytics Lab / Modelo. |
| Saúde dos dados | Fundir | Analytics Lab / Data Quality + status global. |

**Não eliminar capacidades analíticas relevantes.** Eliminar destinos redundantes, representações inconsistentes e etapas de navegação desnecessárias.

## 9.2. Componentes canônicos e reutilização

| Componente | Responsabilidade | Consumidores |
|---|---|---|
| Matchup Detail / Scorecard | Exibir confronto em estado pré, em andamento ou final. | Semana, lista de jogos, ficha de time. |
| Roster View | Exibir escalação atual/ótima, slots e alternativas. | Meu time, Semana, simulador. |
| Player Explorer | Busca, filtros, ordenação e seleção de jogadores. | Mercado, Meu time, ficha de time, substitutos. |
| Player Drawer | Ficha de jogador, histórico, projeções e ações. | Todas as áreas. |
| Player Comparator | Comparação de múltiplos jogadores com perspectiva comum. | Escalação, Mercado, fichas e simulador. |
| Team Drawer | Perfil, força e elenco contextual de time. | Liga, Semana, Mercado. |
| Opportunity List | Apresentação normalizada e agrupada de recomendações. | Semana, Mercado, Meu time. |
| Move Simulator | Avaliar movimentos manuais ou recomendados. | Semana, Meu time, Mercado, fichas. |
| Horizon Selector | Perspectivas temporais e analíticas consistentes. | Componentes analíticos pertinentes. |
| Data Status | Atualização, cobertura e acesso ao Lab. | Shell e detalhes pertinentes. |

A tabela estabelece responsabilidades, não uma obrigação de usar exatamente esses nomes de arquivos ou classes.

---

# 10. Arquitetura técnica proposta

## 10.1. Diretriz arquitetural

Não há necessidade identificada de substituir a stack atual. A arquitetura R + Quarto + Parquet + DuckDB-Wasm é compatível com a experiência proposta.

- R permanece responsável pelo motor de decisão, otimização, simulações e geração de resultados/marts.
- O site estático continua consumindo os dados publicados.
- DuckDB-Wasm continua apoiando consultas, filtros e exploração no navegador.
- Simulações interativas usam os mecanismos e dados efetivamente disponíveis, com distinção explícita entre cálculo completo e aproximação.
- Não introduzir servidor, autenticação nova, SPA framework ou integração transacional com ESPN sem uma justificativa e uma decisão arquitetural específica.

```mermaid
flowchart LR
    ESPN[Dados ESPN] --> R[Motor analítico em R]
    FF[Projeções e histórico] --> R
    R --> P[Marts / Parquet]
    P --> Q[DuckDB-Wasm / camada de acesso]
    Q --> D[Objetos de domínio e estado compartilhado]
    D --> C[Componentes canônicos]
    C --> W[Semana]
    C --> T[Meu time]
    C --> M[Mercado]
    C --> L[Liga]
    C --> A[Analytics Lab]
    M -. decisão e execução manual .-> ESPN
```

## 10.2. Organização conceitual da camada web

```text
web/
├── index.qmd                  # Semana / Command Center
├── team.qmd                   # Meu time
├── market.qmd                 # Mercado
├── league.qmd                 # Liga
├── lab.qmd                    # Analytics Lab
│
├── js/
│   ├── pages/
│   │   ├── week.js
│   │   ├── team.js
│   │   ├── market.js
│   │   ├── league.js
│   │   └── lab.js
│   │
│   ├── domain/
│   │   ├── player.js
│   │   ├── team.js
│   │   ├── matchup.js
│   │   ├── opportunity.js
│   │   └── scenario.js
│   │
│   ├── components/
│   │   ├── player-explorer.js
│   │   ├── player-drawer.js
│   │   ├── player-comparator.js
│   │   ├── team-drawer.js
│   │   ├── matchup-detail.js
│   │   ├── roster-view.js
│   │   ├── opportunity-list.js
│   │   ├── move-simulator.js
│   │   ├── horizon-selector.js
│   │   └── data-status.js
│   │
│   ├── state.js
│   ├── data.js
│   └── app.js
│
└── data/
```

Estrutura-alvo conceitual, não descrição da árvore atual. Antes de mudar arquivos, conferir a estrutura real do repositório, scripts de build/publicação e convenções existentes. Evitar reorganização física desnecessária se os mesmos objetivos puderem ser atingidos preservando a organização atual.

## 10.3. Deduplicação na camada de domínio — Opportunity

Introduzir uma entidade canônica `Opportunity` que normaliza as recomendações de escalação, waiver e troca.

```typescript
type Opportunity = {
  id: string;
  type: "START_SIT" | "ADD_DROP" | "TRADE";

  teamId: string;
  runId: string;

  playersIn: string[];
  playersOut: string[];

  objective: string;
  affectedSlots: string[];

  impact: {
    weekPointsDelta: number;
    winProbabilityDelta: number | null;
    futurePointsDelta: number | null;
    horizonPointsDelta: number | null;
    partnerPointsDelta: number | null;
  };

  constraints: {
    deadline: string | null;
    locked: boolean;
    requiresWaiver: boolean;
    requiresPartnerApproval: boolean;
  };

  confidence: string | null;
  status: string;
};
```

Este é o contrato conceitual proposto na análise original. Não obriga a introdução de TypeScript em um projeto JavaScript. Implementar como contrato de dados, JSDoc, schema validável ou equivalente conforme a stack real.

O Painel, Mercado, Meu time e simulador devem consumir a mesma representação normalizada, preservando os dados de origem.

### Extensões necessárias à implementação do contrato

Ao validar esse modelo contra os dados disponíveis, avaliar explicitamente:

- Identificador de temporada, semana, snapshot e baseline analítico, caso não possam ser derivados inequivocamente de `runId`.
- Origem da recomendação, metodologia e unidade de cada métrica.
- Identificador do time parceiro para trocas.
- Chave de agrupamento e variantes do mesmo objetivo, sem perder os IDs de origem.
- Representação de estado desconhecido/indisponível para restrições e indicadores não calculados. Tornar `weekPointsDelta` anulável se a fonte não suportar todos os movimentos.
- Diferença entre recomendação atual, histórica, bloqueada, conflitante ou não mais aplicável.
- Significado de `confidence`: não tratar cobertura como confiança calibrada; omitir o campo na UI se não houver definição e dado real.

Essas extensões são orientações para compatibilizar o contrato conceitual com o motor real. Não fabricar valores para preenchê-lo.

## 10.4. Reutilização de componentes atuais

A análise original identificou capacidades compartilhadas como `player-drawer.js`, `compare-map.js` e estado comum. Priorizar a evolução desses recursos. O simulador de trocas atual também é um ativo a preservar.

O Claude Code deverá confirmar os caminhos e interfaces exatos dos componentes na versão do repositório em que estiver trabalhando.

## 10.5. Consistência analítica e limites do navegador

A camada de frontend não deve aparentar reproduzir o cálculo completo do motor se utilizar aproximações diferentes. Manter distinção entre:

| Origem | Papel |
|---|---|
| Motor R / execução oficial | Recomendações e resultados analíticos pré-calculados pelo pipeline. |
| Navegador / análise interativa | Exploração, filtragem, composição de cenários e cálculos suportados localmente. |
| ESPN | Estado oficial e execução transacional do Fantasy Football. |

Ao simular cenários, indicar baseline, horizonte, origem do cálculo e limitações pertinentes. Se uma capacidade depende de novos marts ou algoritmos, registrá-la como dependência do incremento apropriado.

---

# 11. Roadmap de implementação

Implementar em cinco incrementos. Cada incremento deve preservar as jornadas funcionais do aplicativo e permitir uma validação independente antes do próximo.

| Incremento | Impacto qualitativo | Esforço qualitativo | Dependência |
|---|---|---|---|
| 1 — Consolidar navegação | Alto | Baixo | Componentes e páginas atuais. |
| 2 — Player Explorer e comparador | Alto | Médio | Estado comum e contratos de jogador. |
| 3 — Mercado unificado | Muito alto | Médio | Contrato Opportunity, componentes de jogador e regras comparáveis. |
| 4 — Command Center | Muito alto | Médio | Oportunidades normalizadas, estado da rodada e navegação contextual. |
| 5 — Simulador universal | Estratégico/muito alto | Alto | Simulador existente, dados e capacidades do motor. |

## 11.1. Incremento 1 — Consolidação da navegação

**Objetivo:** obter simplificação imediatamente, sem alterar o motor de decisão.

- Criar shell com Semana, Meu time, Mercado e Liga, mais Analytics Lab auxiliar.
- Unificar Confronto, Placar e Resumo em perspectivas de Semana.
- Agrupar Classificação e Rank na Liga.
- Reposicionar Draft.
- Consolidar as páginas de dados no Lab.
- Preservar o acesso por URLs antigas, mantendo parâmetros ou oferecendo navegação equivalente.
- Preservar relatórios e métricas existentes.

**Saída:** nova navegação, páginas ou perspectivas consolidadas e matriz de regressão funcional.

## 11.2. Incremento 2 — Player Explorer e comparador universal

**Objetivo:** eliminar duplicação de busca, tabelas, filtros e comparação.

- Reutilizar e generalizar a ficha de jogador e o mapa de comparação.
- Unificar visualizações de elenco, free agents e jogadores de outros times.
- Criar ações contextuais e pivots para substitutos.
- Padronizar horizontes e métricas onde for possível.
- Preservar filtros e jogadores selecionados entre etapas.

**Saída:** componente canônico de exploração, ficha e comparador acessíveis nas jornadas relevantes.

## 11.3. Incremento 3 — Mercado unificado

**Objetivo:** organizar descoberta por problema competitivo, não por mecanismo de aquisição.

- Normalizar recomendações de waiver e troca.
- Criar visão única com filtros por objetivo, posição, tipo e horizonte.
- Agrupar variantes de aquisição do mesmo jogador e outros movimentos equivalentes.
- Expor restrições e conflitos de movimentos.
- Reutilizar o Player Explorer.
- Abrir o simulador existente ou o detalhe equivalente pré-configurado enquanto o simulador universal não estiver pronto.

**Saída:** experiência integrada de descoberta e avaliação de movimentos de mercado.

## 11.4. Incremento 4 — Command Center orientado a decisões

**Objetivo:** transformar o Painel em um assistente de gestão semanal.

- Criar fila de ações priorizadas e explicáveis.
- Adaptar a Home ao estado da rodada e à captura selecionada.
- Incorporar alertas e visão de saúde da escalação.
- Implementar a visão de planejamento por posição e semana, conforme cobertura dos dados.
- Viabilizar pivots para comparador, Mercado e simulador.
- Destacar alterações elegíveis e prazos reais, quando disponíveis.

**Saída:** página inicial que informa rapidamente o que merece atenção e oferece caminhos de ação.

## 11.5. Incremento 5 — Simulador universal e cenários

**Objetivo:** unificar o processo de análise antes/depois para os movimentos suportados.

- Generalizar o simulador de trocas existente.
- Adicionar cenários de escalação e add/drop com cálculo real suportado.
- Manter avaliação bilateral e parâmetros analíticos das trocas.
- Transformar recomendações em cenários pré-configurados.
- Evoluir para sequências de movimentos com reotimização e benefício marginal, quando houver dados e capacidade de cálculo.

**Saída:** experiência única de simulação, sem perda das funcionalidades analíticas anteriores. Cenários combinados podem ser uma entrega posterior dentro deste incremento.

## 11.6. Matriz impacto × esforço

```text
IMPACTO
  ALTO  ┌─────────────────────────────────┬─────────────────────────────────┐
        │ GANHOS RÁPIDOS                  │ ESTRATÉGICOS                    │
        │ 1. Consolidar navegação         │ 3. Mercado unificado           │
        │ 2. Player Explorer              │ 5. Simulador universal        │
        │ 4. Command Center (*)           │                                 │
        ├─────────────────────────────────┼─────────────────────────────────┤
        │ 6. Consolidação do Lab          │ 7. Novos modelos preditivos    │
        │                                 │    (não priorizar agora)        │
  BAIXO └─────────────────────────────────┴─────────────────────────────────┘
                  BAIXO / MÉDIO                     MÉDIO / ALTO    ESFORÇO
```

(*) Command Center tem esforço intermediário e depende da normalização das oportunidades; sua prioridade alta não elimina essa dependência.

A consolidação do Lab é parte do incremento 1; aparece separada apenas para ilustrar seu impacto direto menor sobre o processo diário de decisão. A matriz é qualitativa e não constitui estimativa de horas, custo ou tamanho de sprint.

**Não priorizar novos modelos preditivos ou novas visualizações estatísticas antes de explorar melhor o valor já disponível.**

---

# 12. Indicadores de sucesso

## 12.1. Metas propostas de experiência

| Indicador | Meta proposta | Como verificar |
|---|---|---|
| Tempo para identificar ação prioritária | Até 30 segundos | Teste de tarefa iniciando na Home. |
| Interações para acessar melhor escalação | Até 2 | Contagem de interações a partir da Home em estado válido. |
| Interações para simular waiver recomendado | Até 2 | Contagem até abertura de cenário pré-configurado. |
| Tempo para comparar dois jogadores | Até 15 segundos | Teste de tarefa com jogadores conhecidos. |
| Áreas principais de navegação | 4 | Inspeção do shell. |
| Catálogos independentes de jogadores | 1 | Inspeção das responsabilidades e reutilização. |
| Componentes canônicos de comparação | 1 | Inspeção funcional/técnica. |
| Experiências de simulação de movimentos | 1 | Teste dos três tipos após incremento 5. |
| Reaplicação manual de filtros em fluxos relacionados | Zero | Teste das jornadas de pivot. |
| Capacidades analíticas relevantes preservadas | 100% | Matriz de rastreabilidade AS-IS → TO-BE. |

As metas são objetivos de design, não resultados já medidos. Para comparar antes/depois, registrar baseline com tarefas equivalentes e os mesmos critérios de contagem.

## 12.2. Indicadores de efetividade do produto

Acompanhar, conforme a disponibilidade dos dados:

- Eficiência da escalação.
- Evolução da força do elenco.
- Aproveitamento das oportunidades sugeridas.
- Qualidade das decisões em retrospectiva.
- Benefício estimado e observado dos movimentos.

Separar qualidade da decisão de variabilidade do resultado. Uma decisão coerente com a informação disponível pode resultar em derrota ou baixa pontuação.

---

# 13. Avaliação final e princípios de produto

## 13.1. Diagnóstico qualitativo

| Dimensão | Avaliação heurística (0–10) |
|---|---:|
| Profundidade analítica | 9,0 |
| Capacidade de suportar decisões | 8,0 |
| Arquitetura e potencial de evolução | 8,5 |
| Organização funcional | 6,5 |
| Integração das jornadas de uso | 6,0 |
| Simplicidade cognitiva | 5,5 |

Essas notas sintetizam a avaliação original. Não são resultados de testes de usabilidade nem medições de arquitetura ou performance.

## 13.2. Posicionamento complementar à ESPN

| ESPN Fantasy — System of Record | Dudes Fantasy — System of Intelligence & Decision |
|---|---|
| Registrar escalação. | Identificar oportunidades. |
| Executar waivers. | Antecipar problemas. |
| Realizar trocas. | Comparar alternativas. |
| Registrar resultados. | Simular decisões. |
| Administrar a competição. | Maximizar competitividade. |

Não reproduzir o aplicativo ESPN. Complementá-lo com inteligência que ajude o usuário a tomar melhores decisões.

## 13.3. Cinco princípios que orientam o redesign

1. **Uma rodada, várias perspectivas.** Unificar previsão, acompanhamento e retrospectiva.
2. **Um jogador, uma ficha, um comparador.** Eliminar buscas e representações redundantes.
3. **Um mercado de oportunidades, vários mecanismos de aquisição.** Organizar por problemas a resolver, não por waivers e trocas.
4. **Um simulador, vários tipos de decisão.** Transformar recomendações em cenários exploráveis.
5. **Uma fila de decisões prioritárias.** Informar ao usuário o que merece atenção antes de ele precisar procurar.

## 13.4. Limitações e natureza da proposta

A avaliação original foi fundamentada nas páginas publicadas, na implementação JavaScript das interfaces e na documentação técnica do repositório. Nem todas as interações JavaScript foram executadas visualmente com os dados reais da liga. Portanto, trata-se de uma avaliação funcional e heurística, não de um teste completo de usabilidade, responsividade ou performance.

Os wireframes, a arquitetura-alvo, a avaliação qualitativa, os critérios e o roadmap são propostas. Elementos como planejamento posicional futuro, cálculo de impacto de cenários, métricas de calibração, reconhecimento de movimentos e estados de disponibilidade dependem de verificação de contratos e capacidades do motor.

O objetivo é preservar a riqueza do produto e reduzir a complexidade de uso. Mudanças nos algoritmos estatísticos ou na infraestrutura não estão automaticamente autorizadas pelo redesign.

---

# 14. Instruções para implementação com Claude Code

> Esta seção é uma complementação prática do documento original, destinada a tornar a proposta executável. O inventário real do repositório deve prevalecer sobre nomes de arquivos, caminhos e contratos meramente conceituais descritos nas seções anteriores.

## 14.1. Briefing inicial para o agente

**Missão:** evoluir o Dudes Fantasy App de um conjunto de dashboards para um Fantasy Football Decision Cockpit, implementando a arquitetura de informação, os pivots e os componentes canônicos definidos neste documento.

**Resultado esperado:** simplificar navegação, reduzir duplicidade funcional e cognitiva, preservar capacidade analítica e permitir que o usuário descubra, compare e valide oportunidades com menos interações.

**Restrições:** preservar a stack, os contratos existentes, a publicação estática, a identidade visual e a lógica analítica do motor sempre que possível; não executar movimentos reais na ESPN; não introduzir dados fictícios em produção.

## 14.2. Etapa 0 — Descoberta técnica antes de editar

Produzir um inventário verificável da implementação atual:

- [ ] Identificar a configuração de navegação Quarto e as páginas realmente publicadas.
- [ ] Mapear cada uma das 14 páginas AS-IS e suas capacidades, inclusive gráficos, tabelas, métricas, filtros e ações.
- [ ] Identificar os componentes compartilhados de jogador, comparação, escalação e simulador.
- [ ] Inspecionar contratos, schemas, identificadores e granularidade dos dados Parquet/DuckDB-Wasm.
- [ ] Mapear dados e algoritmos que alimentam recomendações, projeções e simulações.
- [ ] Identificar as regras da liga, elegibilidade de slots, prazos e estados disponíveis nas capturas.
- [ ] Identificar baselines, unidades, horizontes e metodologia de cada métrica.
- [ ] Revisar estado global, URL, `localStorage` e comportamento de retorno.
- [ ] Registrar o processo de build, testes, deploy e limitações do GitHub Pages.
- [ ] Estabelecer matriz de rastreabilidade de capacidades existentes e destino proposto.

Não começar pela reescrita integral da interface. Primeiro localizar a origem das responsabilidades e definir como reaproveitá-las.

### Entregáveis da etapa 0

| Entregável | Conteúdo mínimo |
|---|---|
| Inventário AS-IS | Rotas, componentes, responsabilidades, consultas e contratos. |
| Mapa de migração | Cada capacidade atual, destino TO-BE, ação e teste de regressão. |
| Matriz de viabilidade | O que pode ser feito com dados atuais, o que exige novos marts e o que depende de cálculo novo. |
| Plano incremental | Mudanças por incremento, dependências, arquivos reais e testes. |
| Baseline de experiência | Fluxos atuais, interações e tempos de tarefas quando mensuráveis. |

## 14.3. Backlog por jornadas e story slicing

Cada jornada deve permanecer funcional de ponta a ponta durante sua evolução. Priorizar primeiro uma fatia simples que reutilize a capacidade atual, depois deduplicar e sofisticar.

| ID | Jornada | Slice 1 — Consolidação funcional | Slice 2 — Integração | Slice 3 — Sofisticação |
|---|---|---|---|---|
| J01 | Entender o confronto | Unificar navegação de Painel, Confronto, Placar e Resumo. | Scorecard comum e contexto preservado. | Home adaptativa ao ciclo da rodada e fila priorizada. |
| J02 | Otimizar escalação | Acessar escalação existente em Meu time. | Comparar atual × ótima em uma visão de slots. | Simular alternativas e impacto elegível. |
| J03 | Encontrar substituto | Explorer com filtros de elenco e disponibilidade. | Pivot de slot/ficha para alternativas elegíveis. | Comparação contextual e planejamento de necessidades. |
| J04 | Melhorar o elenco | Mercado com acesso a waiver e troca existentes. | Opportunity List normalizada e variantes deduplicadas. | Objetivos, restrições e conflitos explícitos. |
| J05 | Validar um movimento | Abrir simulador de troca e detalhes existentes. | Abrir recomendação com campos pré-preenchidos. | Simulador universal e cenários combinados, quando viáveis. |
| J06 | Investigar outro time | Consolidar os relatórios da Liga. | Ficha de time e Explorer contextual. | Pivot para avaliar complementaridade e troca. |
| J07 | Verificar confiabilidade | Consolidar acesso aos relatórios de dados. | Status de dados global e explicações contextuais. | Metodologia padronizada e diagnósticos avançados suportados. |

O slice 1 não deve depender da implementação de todas as capacidades do slice 3. A ordem geral de entrega segue o roadmap da seção 11.

## 14.4. Critérios de aceite funcionais por jornada

### J01 — Semana e confronto

- [ ] Quatro áreas principais e acesso auxiliar ao Lab estão disponíveis a partir do shell.
- [ ] Meu confronto, Todos os jogos e Destaques são acessíveis em Semana.
- [ ] Um confronto pode ser aberto em detalhe sem perder a semana e a captura selecionadas.
- [ ] Resultado, projeção e pontuação em andamento são claramente diferenciados.
- [ ] Home não apresenta recomendações históricas como ações correntes.
- [ ] Quando a fila de oportunidades estiver implementada, ausência de ação e ausência de dados são estados distintos.

### J02 — Escalação

- [ ] A escalação real e ótima preservam os resultados calculados pelo motor atual.
- [ ] Slots e elegibilidade derivam das regras da liga.
- [ ] Diferenças relevantes estão visíveis na comparação por slot.
- [ ] O usuário acessa banco, alternativas e comparação sem reconstruir seu contexto.
- [ ] Ganhos dependentes não são somados como se fossem independentes.

### J03 — Player Explorer e comparador

- [ ] Meu elenco, free agents e outros times usam a mesma capacidade de busca/filtro/seleção.
- [ ] Jogadores possuem representação canônica consistente.
- [ ] Ações contextuais respeitam propriedade, slot e disponibilidade conhecidos.
- [ ] Selecionar um substituto preserva posição, time gerenciado e horizonte.
- [ ] Comparador utiliza unidades e horizontes consistentes e trata dados ausentes.
- [ ] O drawer de jogador preserva histórico, projeções e detalhes relevantes disponíveis no AS-IS.

### J04 — Mercado

- [ ] Waivers e trocas podem ser descobertos no mesmo espaço.
- [ ] O filtro por tipo mantém acesso a cada mecanismo isoladamente.
- [ ] Métricas de impacto apresentadas lado a lado são comparáveis ou têm diferenças claramente indicadas.
- [ ] Variantes de aquisição do mesmo jogador são agrupadas sem perda de informação.
- [ ] Restrições e conflitos conhecidos estão visíveis.
- [ ] O clique em uma recomendação abre seu detalhe ou simulador com contexto preenchido.

### J05 — Simulador

- [ ] O simulador atual de troca permanece funcional durante a migração.
- [ ] O cenário pré-configurado e o cenário manual utilizam o mesmo mecanismo de avaliação quando suportado.
- [ ] A versão final distingue escalação, add/drop e trade sem duplicar a estrutura de interação.
- [ ] A avaliação bilateral da troca é preservada.
- [ ] Baseline, origem do cálculo, horizonte, unidades e métricas indisponíveis são identificáveis.
- [ ] Nenhuma ação modifica automaticamente o estado oficial da liga ESPN.

### J06 — Liga

- [ ] Classificação, Power Ranking, evolução, Survival, força por posição e Draft continuam acessíveis quando existentes.
- [ ] Clicar em um time permite investigá-lo sem alterar o time gerenciado.
- [ ] A ficha contextual permite explorar o elenco por meio do Player Explorer.
- [ ] O pivot para avaliação de troca preserva o time parceiro.

### J07 — Analytics Lab e confiança

- [ ] As análises existentes de fontes, modelo e saúde dos dados continuam disponíveis.
- [ ] Os rótulos de indicadores correspondem ao cálculo e à metodologia reais.
- [ ] Data/hora da captura é visível globalmente.
- [ ] Estado desconhecido ou baixa cobertura não é rotulado como saudável sem evidência.
- [ ] A UI diferencia captura histórica selecionada de dado corrente possivelmente desatualizado.

## 14.5. Critérios transversais de qualidade e regressão

| Dimensão | Critério de aceite |
|---|---|
| Rastreabilidade | Toda capacidade existente tem destino, teste e situação de migração registrados. |
| Dados | Nenhuma alteração silenciosa de fórmula, baseline, universo de jogadores ou unidade. |
| Contexto | Navegação, retorno e link direto preservam os parâmetros pertinentes. |
| Responsividade | Conteúdo legível e ações principais acessíveis em desktop e mobile. |
| Acessibilidade | Controles acessíveis por teclado, foco consistente, rótulos claros, estados sem depender apenas de cor. |
| Performance | Não duplicar carregamento/consulta dos mesmos dados sem necessidade; verificar regressões contra baseline. |
| Resiliência | Loading, ausência de resultado, erro de consulta e falta de cobertura possuem estados explícitos. |
| Build | Site Quarto gera sem erro e mantém compatibilidade com publicação GitHub Pages. |
| Navegação legada | URLs antigas continuam acessíveis por redirecionamento ou destino equivalente, preservando parâmetros pertinentes. |
| Segurança | Não publicar credenciais, cookies privados da ESPN, tokens ou outros segredos. |
| Integridade funcional | Dados simulados e oficiais são diferenciados; não executar transações na ESPN. |

## 14.6. Cenários mínimos de validação

Utilizar fixtures ou dados reais autorizados, conforme o ambiente. Dados fictícios são admissíveis apenas em protótipos, testes e fixtures explicitamente identificados.

| Caso | Situação | Resultado esperado |
|---|---|---|
| T01 | Rodada futura com projeções disponíveis. | Painel pré-jogo e recomendações contextualizadas. |
| T02 | Rodada em andamento e jogador bloqueado. | Placar atualizado conforme captura; ação bloqueada não aparece como executável. |
| T03 | Rodada encerrada. | Resultado e retrospectiva; ações de outra rodada não confundidas com as históricas. |
| T04 | Seleção de captura antiga. | Contexto histórico preservado e identificado. |
| T05 | Jogador titular indisponível. | Pivot para substitutos elegíveis sem reaplicar filtros. |
| T06 | Aquisição com três alternativas de dispensa. | Uma oportunidade agrupada, variantes recuperáveis e simuláveis. |
| T07 | Duas recomendações dependem da mesma dispensa. | Conflito sinalizado; benefícios não somados automaticamente. |
| T08 | Troca melhora meu time, mas prejudica parceiro. | Impactos separados, sem inferir probabilidade de aceitação. |
| T09 | Ausência de quantis ou probabilidade de vitória. | Indicador indisponível em vez de número inventado. |
| T10 | Consulta de elenco adversário. | Time gerenciado não se altera. |
| T11 | Acesso por URL legada com parâmetros. | Destino equivalente preserva contexto pertinente. |
| T12 | Mobile e navegação por teclado. | Ações essenciais acessíveis; foco e leitura funcionais. |
| T13 | Liga com regras diferentes ou menos semanas restantes. | Slots e horizontes refletem as regras e cobertura efetivas. |
| T14 | Carregamento ou erro no DuckDB-Wasm. | Estado explícito e recuperação, sem confundir erro com ausência de oportunidade. |

## 14.7. Processo de implementação recomendado

```mermaid
flowchart TD
    A[Ler esta especificação e o repositório] --> B[Inventário AS-IS e contratos]
    B --> C[Mapeamento de viabilidade e testes de baseline]
    C --> D[Plano incremental]
    D --> E[Implementar uma fatia funcional]
    E --> F[Build e testes de regressão]
    F --> G[Validar wireframes e jornadas]
    G --> H{Critérios atendidos?}
    H -- Não --> E
    H -- Sim --> I[Atualizar rastreabilidade e documentação]
    I --> J{Há próximo incremento?}
    J -- Sim --> D
    J -- Não --> K[Revisão final do redesign]
```

A cada incremento, registrar arquivos alterados, capacidades preservadas, decisões técnicas, limitações dos dados e testes executados. Se um recurso exigir cálculo novo ou mudança de contrato, explicitar essa dependência e não mascará-la com mock ou heurística sem identificação.

## 14.8. Prompt inicial copiável

```text
Leia integralmente o arquivo DudesFantasyApp-UX-Product-Redesign.md.

Use-o como especificação de produto, UX e arquitetura de informação para
reorganizar o Dudes Fantasy App. A proposta prioriza redução de duplicidade,
pivots contextuais e jornadas orientadas a decisões, preservando as análises
existentes, a stack R + Quarto + Parquet + DuckDB-Wasm e a publicação estática.

Primeiro, execute a etapa 0 descrita na seção 14.2: inspecione a estrutura
real do repositório, o motor analítico, os contratos e as páginas atuais.
Produza o inventário AS-IS, o mapa de migração, a matriz de viabilidade e o
plano incremental. Identifique quais elementos dos wireframes podem usar
os dados e componentes existentes e quais exigem novas capacidades.

Os wireframes definem a hierarquia informacional, os agrupamentos dos
painéis, os controles e os pivots. Preserve essa intenção, adaptando o
layout à identidade visual e à infraestrutura reais do aplicativo.
Não trate valores ilustrativos como dados de produção.

Em seguida, implemente o roadmap em incrementos pequenos, priorizando
jornadas funcionais de ponta a ponta. Reaproveite componentes atuais antes
de criar novos. Não elimine relatórios ou funcionalidades sem comprovar
seu destino equivalente. Preserve os contratos analíticos e a navegação
legada. Não introduza mudança de stack, cálculo novo, execução automática
na ESPN ou alteração de metodologia sem justificar e registrar a decisão.

Para cada incremento, valide os critérios de aceite e cenários de teste
aplicáveis da seção 14. Apresente o resultado do build, os testes executados,
as mudanças realizadas e as limitações remanescentes. Não declare concluída
uma capacidade que ainda depende de dados ou algoritmos não implementados.
```

---

## Referências de contexto

- Site publicado: https://giulsposito.github.io/DudesFantasyApp/
- Repositório: https://github.com/GiulSposito/DudesFantasyApp
- Documento base: avaliação e proposta de redesign elaboradas na conversa que precedeu esta exportação.

**Fim da especificação.**
